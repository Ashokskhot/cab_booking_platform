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

describe('Vehicle management integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let baseUrl: string;

  async function request(path: string, token: string, options: { method?: string; body?: Record<string, unknown> } = {}) {
    const response = await fetch(`${baseUrl}${prefix}${path}`, {
      method: options.method ?? 'GET',
      headers: {
        Authorization: `Bearer ${token}`,
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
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

  afterAll(async () => app?.close());

  const vehiclePayload = {
    registrationNumber: 'TEST-100',
    vehicleType: 'SEDAN',
    manufacturer: 'Toyota',
    model: 'Camry',
    manufacturingYear: 2022,
    seatingCapacity: 4,
    fuelType: 'PETROL',
    color: 'White',
  };

  it('registers one current vehicle and prevents a second', async () => {
    const { user } = await createDriver();
    const token = await login(user.email);
    const first = await request('/drivers/me/vehicle', token, { method: 'POST', body: vehiclePayload });
    const second = await request('/drivers/me/vehicle', token, {
      method: 'POST',
      body: { ...vehiclePayload, registrationNumber: 'TEST-101' },
    });
    expect(first.status).toBe(201);
    expect(second.status).toBe(409);
  });

  it('replaces the current vehicle and preserves it in history', async () => {
    const { user, profile } = await createDriver();
    const token = await login(user.email);
    await request('/drivers/me/vehicle', token, { method: 'POST', body: vehiclePayload });
    const replacement = await request('/drivers/me/vehicle/replace', token, {
      method: 'POST',
      body: { ...vehiclePayload, registrationNumber: 'TEST-200' },
    });
    expect(replacement.status).toBe(201);

    const history = await request('/drivers/me/vehicles/history', token);
    expect(history.status).toBe(200);
    expect(Array.isArray(history.body.data)).toBe(true);
    expect(history.body.data).toHaveLength(1);

    const old = await prisma.vehicle.findFirstOrThrow({
      where: { driverProfileId: profile.id, registrationNumber: 'TEST-100' },
    });
    expect(old.status).toBe('REPLACED');
  });

  it('does not expose another drivers current vehicle', async () => {
    const first = await createDriver();
    const second = await createDriver();
    const firstToken = await login(first.user.email);
    await request('/drivers/me/vehicle', firstToken, { method: 'POST', body: vehiclePayload });
    const secondToken = await login(second.user.email);

    const result = await request('/drivers/me/vehicle', secondToken);
    expect(result.status).toBe(404);

    const otherVehicle = await prisma.vehicle.findFirstOrThrow({
      where: { driverProfileId: first.profile.id },
    });
    expect(otherVehicle.registrationNumber).toBe('TEST-100');
  });

  it('rejects duplicate vehicle registration numbers', async () => {
    const first = await createDriver();
    const second = await createDriver();
    await request('/drivers/me/vehicle', await login(first.user.email), {
      method: 'POST',
      body: vehiclePayload,
    });
    const result = await request('/drivers/me/vehicle', await login(second.user.email), {
      method: 'POST',
      body: vehiclePayload,
    });
    expect(result.status).toBe(409);
  });
});
