import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { hash } from 'argon2';
import { AppModule } from '../app.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor.js';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter.js';
import { DOCUMENT_STORAGE } from './document-storage.js';

const password = 'Integration-Test-Password-123!';
const prefix = '/api/v1';

describe('Compliance document integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let baseUrl: string;
  const stored = new Map<string, Buffer>();

  async function requestUpload(path: string, token: string, documentType: string, buffer: Buffer, mimeType = 'application/pdf') {
    const form = new FormData();
    form.append('documentType', documentType);
    form.append('file', new Blob([buffer], { type: mimeType }), 'document');
    const response = await fetch(`${baseUrl}${prefix}${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    return { status: response.status, body: await response.json() as { data?: Record<string, unknown> } };
  }

  async function createDriver() {
    const user = await prisma.user.create({
      data: {
        email: `driver-${crypto.randomUUID()}@integration.test`,
        passwordHash: await hash(password),
        role: 'DRIVER',
        status: 'ACTIVE',
      },
    });
    const profile = await prisma.driverProfile.create({
      data: { userId: user.id, name: 'Driver', phone: '9876543210' },
    });
    return { user, profile };
  }

  async function login(email: string) {
    const response = await fetch(`${baseUrl}${prefix}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const body = await response.json() as { data?: { accessToken?: string } };
    return body.data!.accessToken!;
  }

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is missing');
    if (new URL(process.env.DATABASE_URL).pathname.slice(1) !== 'cab_booking_test') {
      throw new Error('Integration tests blocked: expected cab_booking_test');
    }
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(DOCUMENT_STORAGE)
      .useValue({
        save: async (key: string, contents: Buffer) => { stored.set(key, Buffer.from(contents)); },
        read: async (key: string) => {
          const content = stored.get(key);
          if (!content) throw new Error('Missing test document');
          return Buffer.from(content);
        },
        remove: async (key: string) => { stored.delete(key); },
      })
      .compile();
    app = moduleRef.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new AllExceptionsFilter());
    app.setGlobalPrefix('api/v1');
    await app.listen(0, '127.0.0.1');
    const address = app.getHttpServer().address();
    if (!address || typeof address === 'string') throw new Error('No test server address');
    baseUrl = `http://127.0.0.1:${address.port}`;
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    stored.clear();
    await prisma.adminAuditLog.deleteMany();
    await prisma.complianceDocumentReview.deleteMany();
    await prisma.complianceDocument.deleteMany();
    await prisma.vehicleReviewHistory.deleteMany();
    await prisma.vehicle.deleteMany();
    await prisma.refreshToken.deleteMany();
    await prisma.company.deleteMany();
    await prisma.driverVerificationHistory.deleteMany();
    await prisma.driverProfile.deleteMany();
    await prisma.user.deleteMany();
  });

  afterAll(async () => app?.close());

  it('uploads and replaces a valid driver document without exposing storage keys', async () => {
    const { user } = await createDriver();
    const token = await login(user.email);
    const pdf = Buffer.from('%PDF-1.7\nintegration document');
    const first = await requestUpload('/drivers/me/documents', token, 'IDENTITY_PROOF', pdf);
    expect(first.status).toBe(201);
    expect(first.body.data).not.toHaveProperty('storageKey');
    const firstId = first.body.data!.id as string;

    const second = await requestUpload('/drivers/me/documents', token, 'IDENTITY_PROOF', pdf);
    expect(second.status).toBe(201);
    expect(second.body.data).toMatchObject({ replacesDocumentId: firstId });
    expect(await prisma.complianceDocument.findUniqueOrThrow({ where: { id: firstId }, select: { status: true } }))
      .toEqual({ status: 'REPLACED' });
  });

  it('rejects MIME and signature mismatches and oversized uploads', async () => {
    const { user } = await createDriver();
    const token = await login(user.email);
    const mismatched = await requestUpload(
      '/drivers/me/documents',
      token,
      'IDENTITY_PROOF',
      Buffer.from('plain text'),
      'text/plain',
    );
    expect(mismatched.status).toBe(400);

    const signatureMismatch = await requestUpload(
      '/drivers/me/documents',
      token,
      'IDENTITY_PROOF',
      Buffer.from('not a pdf'),
      'application/pdf',
    );
    expect(signatureMismatch.status).toBe(400);

    const oversized = await requestUpload(
      '/drivers/me/documents',
      token,
      'IDENTITY_PROOF',
      Buffer.alloc(10 * 1024 * 1024 + 1),
      'application/pdf',
    );
    expect([400, 413]).toContain(oversized.status);
  });

  it('prevents one driver from retrieving another drivers private document', async () => {
    const owner = await createDriver();
    const other = await createDriver();
    const ownerToken = await login(owner.user.email);
    const upload = await requestUpload(
      '/drivers/me/documents',
      ownerToken,
      'IDENTITY_PROOF',
      Buffer.from('%PDF-1.7\nprivate'),
    );
    const documentId = upload.body.data!.id as string;
    const otherToken = await login(other.user.email);
    const response = await fetch(`${baseUrl}${prefix}/drivers/me/documents/${documentId}/content`, {
      headers: { Authorization: `Bearer ${otherToken}` },
    });
    expect(response.status).toBe(404);
  });

  it('blocks unauthorized and vehicle-role document access', async () => {
    const owner = await createDriver();
    const upload = await requestUpload(
      '/drivers/me/documents',
      await login(owner.user.email),
      'IDENTITY_PROOF',
      Buffer.from('%PDF-1.7\nprivate'),
    );
    expect(upload.status).toBe(201);
    const documentId = upload.body.data!.id as string;

    const anonymous = await fetch(`${baseUrl}${prefix}/drivers/me/documents/${documentId}/content`);
    expect(anonymous.status).toBe(401);

    const companyUser = await prisma.user.create({
      data: {
        email: `company-${crypto.randomUUID()}@integration.test`,
        passwordHash: await hash(password),
        role: 'TRAVEL_COMPANY',
        status: 'ACTIVE',
      },
    });
    await prisma.company.create({
      data: { userId: companyUser.id, name: 'Company', phone: '9876543210', address: 'Address' },
    });
    const companyLogin = await fetch(`${baseUrl}${prefix}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: companyUser.email, password }),
    });
    const companyBody = await companyLogin.json() as { data?: { accessToken?: string } };
    const companyResponse = await fetch(`${baseUrl}${prefix}/drivers/me/documents/${documentId}/content`, {
      headers: { Authorization: `Bearer ${companyBody.data!.accessToken}` },
    });
    expect(companyResponse.status).toBe(403);
  });
});
