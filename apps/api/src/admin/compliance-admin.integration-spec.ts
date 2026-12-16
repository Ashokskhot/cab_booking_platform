import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { hash } from 'argon2';
import { AppModule } from '../app.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor.js';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter.js';
import { DOCUMENT_STORAGE } from '../compliance/document-storage.js';

const password = 'Integration-Test-Password-123!';
const prefix = '/api/v1';

describe('Super Admin compliance integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let baseUrl: string;
  let adminToken: string;
  let adminId: string;
  const stored = new Map<string, Buffer>();

  async function request(path: string, token: string, options: { method?: string; body?: Record<string, unknown> } = {}) {
    const response = await fetch(`${baseUrl}${prefix}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
    return { status: response.status, body: await response.json() as { data?: Record<string, unknown>; error?: { code?: string } } };
  }

  async function createUser(
    role: 'SUPER_ADMIN' | 'TRAVEL_COMPANY' | 'DRIVER',
    status: 'ACTIVE' | 'PENDING_APPROVAL' | 'PENDING_VERIFICATION' | 'SUSPENDED' = 'ACTIVE',
  ) {
    return prisma.user.create({
      data: {
        email: `${role.toLowerCase()}-${crypto.randomUUID()}@integration.test`,
        passwordHash: await hash(password),
        role,
        status,
      },
    });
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
    await prisma.companyApproval.deleteMany();
    await prisma.complianceDocumentReview.deleteMany();
    await prisma.vehicleReviewHistory.deleteMany();
    await prisma.complianceDocument.deleteMany();
    await prisma.vehicle.deleteMany();
    await prisma.refreshToken.deleteMany();
    await prisma.company.deleteMany();
    await prisma.driverVerificationHistory.deleteMany();
    await prisma.driverProfile.deleteMany();
    await prisma.user.deleteMany();

    const admin = await createUser('SUPER_ADMIN');
    adminId = admin.id;
    adminToken = await login(admin.email);
  });

  afterAll(async () => app?.close());

  it('rejects vehicle review for a non-super-admin', async () => {
    const driver = await createUser('DRIVER');
    const profile = await prisma.driverProfile.create({
      data: { userId: driver.id, name: 'Driver', phone: '9876543210' },
    });
    const vehicle = await prisma.vehicle.create({
      data: {
        driverProfileId: profile.id,
        registrationNumber: 'ADMIN-1',
        vehicleType: 'SEDAN',
        manufacturer: 'Toyota',
        model: 'Camry',
        manufacturingYear: 2022,
        seatingCapacity: 4,
        fuelType: 'PETROL',
        color: 'White',
      },
    });
    const result = await request(`/admin/vehicles/${vehicle.id}/approve`, await login(driver.email), {
      method: 'POST',
    });
    expect(result.status).toBe(403);
  });

  it('rejects a vehicle with a reason and persists review history', async () => {
    const driver = await createUser('DRIVER');
    const profile = await prisma.driverProfile.create({
      data: { userId: driver.id, name: 'Driver', phone: '9876543210' },
    });
    const vehicle = await prisma.vehicle.create({
      data: {
        driverProfileId: profile.id,
        registrationNumber: 'ADMIN-2',
        vehicleType: 'SEDAN',
        manufacturer: 'Toyota',
        model: 'Camry',
        manufacturingYear: 2022,
        seatingCapacity: 4,
        fuelType: 'PETROL',
        color: 'White',
      },
    });
    const rejected = await request(`/admin/vehicles/${vehicle.id}/reject`, adminToken, {
      method: 'POST',
      body: { reason: 'Registration document is unclear' },
    });
    expect(rejected.status).toBe(201);
    expect(rejected.body.data).toMatchObject({
      verificationStatus: 'REJECTED',
      rejectionReason: 'Registration document is unclear',
    });
    await expect(prisma.vehicleReviewHistory.count({ where: { vehicleId: vehicle.id, reviewerUserId: adminId } })).resolves.toBe(1);

    const driverVehicle = await request('/drivers/me/vehicle', await login(driver.email));
    expect(driverVehicle.status).toBe(200);
    expect(driverVehicle.body.data).toMatchObject({
      verificationStatus: 'REJECTED',
      rejectionReason: 'Registration document is unclear',
      reviewHistory: [
        expect.objectContaining({
          decision: 'REJECTED',
          reason: 'Registration document is unclear',
        }),
      ],
    });
  });

  it('rejects expired document approval and persists rejection reason', async () => {
    const driver = await createUser('DRIVER');
    const profile = await prisma.driverProfile.create({
      data: { userId: driver.id, name: 'Driver', phone: '9876543210' },
    });
    const document = await prisma.complianceDocument.create({
      data: {
        driverProfileId: profile.id,
        documentType: 'DRIVING_LICENCE',
        status: 'PENDING',
        storageKey: crypto.randomUUID(),
        mimeType: 'application/pdf',
        sizeBytes: 10,
        expiresAt: new Date('2020-01-01'),
      },
    });
    const approved = await request(`/admin/documents/${document.id}/approve`, adminToken, { method: 'POST' });
    expect(approved.status).toBe(409);

    const rejected = await request(`/admin/documents/${document.id}/reject`, adminToken, {
      method: 'POST',
      body: { reason: 'License already expired' },
    });
    expect(rejected.status).toBe(201);
    expect(rejected.body.data).toMatchObject({ status: 'REJECTED', rejectionReason: 'License already expired' });
    await expect(prisma.complianceDocumentReview.count({ where: { documentId: document.id, reviewerUserId: adminId } })).resolves.toBe(1);
  });

  it('rejects vehicle approval when mandatory vehicle documents are missing or unapproved', async () => {
    const driver = await createUser('DRIVER');
    const profile = await prisma.driverProfile.create({
      data: { userId: driver.id, name: 'Driver', phone: '9876543210' },
    });
    const vehicle = await prisma.vehicle.create({
      data: {
        driverProfileId: profile.id,
        registrationNumber: 'ADMIN-GATE-1',
        vehicleType: 'SEDAN',
        manufacturer: 'Toyota',
        model: 'Camry',
        manufacturingYear: 2022,
        seatingCapacity: 4,
        fuelType: 'PETROL',
        color: 'White',
      },
    });
    const blocked = await request(`/admin/vehicles/${vehicle.id}/approve`, adminToken, {
      method: 'POST',
    });
    expect(blocked.status).toBe(409);
  });

  it('rejects missing vehicle and missing document reviews', async () => {
    const missingVehicle = await request(`/admin/vehicles/${crypto.randomUUID()}/approve`, adminToken, { method: 'POST' });
    expect(missingVehicle.status).toBe(404);
    const missingDocument = await request(`/admin/documents/${crypto.randomUUID()}/approve`, adminToken, { method: 'POST' });
    expect(missingDocument.status).toBe(404);
  });

  it('serves private document content with mime-appropriate filename extension', async () => {
    const driver = await createUser('DRIVER');
    const profile = await prisma.driverProfile.create({
      data: { userId: driver.id, name: 'Driver', phone: '9876543210' },
    });
    const storageKey = crypto.randomUUID();
    stored.set(storageKey, Buffer.from('%PDF-1.7\nsample'));
    const doc = await prisma.complianceDocument.create({
      data: {
        driverProfileId: profile.id,
        documentType: 'IDENTITY_PROOF',
        status: 'PENDING',
        storageKey,
        mimeType: 'application/pdf',
        sizeBytes: 15,
      },
    });

    const contentRes = await fetch(`${baseUrl}${prefix}/admin/documents/${doc.id}/content`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(contentRes.status).toBe(200);
    expect(contentRes.headers.get('content-disposition')).toBe(
      `attachment; filename="compliance-document-${doc.id}.pdf"`,
    );
  });
});
