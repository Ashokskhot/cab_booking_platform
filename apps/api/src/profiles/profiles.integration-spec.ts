import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { hash } from 'argon2';
import { AppModule } from '../app.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor.js';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter.js';

const password = 'Integration-Test-Password-123!';
const prefix = '/api/v1';

describe('Operational profile integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let baseUrl: string;

  async function request(path: string, token: string, body: Record<string, unknown>) {
    const response = await fetch(`${baseUrl}${prefix}${path}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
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
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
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
  });

  afterAll(async () => {
    await app?.close();
  });

  it('allows a travel company to update only its own profile', async () => {
    const user = await createUser('TRAVEL_COMPANY');
    await prisma.company.create({
      data: { userId: user.id, name: 'Initial Company', phone: '9876543210', address: 'Initial Address' },
    });
    const other = await createUser('TRAVEL_COMPANY');
    await prisma.company.create({
      data: { userId: other.id, name: 'Other Company', phone: '9876543211', address: 'Other Address' },
    });
    const token = await login(user.email);

    const result = await request('/companies/me/profile', token, {
      displayName: 'Updated Company',
      city: 'Pune',
      taxRegistrationNumber: 'tax-001',
    });
    expect(result.status).toBe(200);
    expect(result.body.data).toMatchObject({ displayName: 'Updated Company', city: 'Pune', taxRegistrationNumber: 'TAX-001' });

    const unchanged = await prisma.company.findUniqueOrThrow({ where: { userId: other.id } });
    expect(unchanged.displayName).toBeNull();
    expect(unchanged.city).toBeNull();
  });

  it('allows a driver to update only its own profile', async () => {
    const user = await createUser('DRIVER');
    const driver = await prisma.driverProfile.create({
      data: { userId: user.id, name: 'Initial Driver', phone: '9876543210' },
    });
    const other = await createUser('DRIVER');
    await prisma.driverProfile.create({
      data: { userId: other.id, name: 'Other Driver', phone: '9876543211' },
    });
    const token = await login(user.email);

    const response = await request('/drivers/me/profile', token, {
      city: 'Pune',
      languages: ['English', 'Hindi'],
      drivingExperienceYears: 8,
    });
    expect(response.status).toBe(200);

    const changed = await prisma.driverProfile.findUniqueOrThrow({ where: { id: driver.id } });
    expect(changed.city).toBe('Pune');
    expect(changed.languages).toEqual(['English', 'Hindi']);
    const unchanged = await prisma.driverProfile.findFirstOrThrow({ where: { userId: other.id } });
    expect(unchanged.city).toBeNull();
  });

  it('rejects wrong-role profile updates', async () => {
    const companyUser = await createUser('TRAVEL_COMPANY');
    await prisma.company.create({
      data: { userId: companyUser.id, name: 'Company', phone: '9876543210', address: 'Address' },
    });
    const companyToken = await login(companyUser.email);
    const result = await request('/drivers/me/profile', companyToken, { city: 'Pune' });
    expect(result.status).toBe(403);
  });
});
