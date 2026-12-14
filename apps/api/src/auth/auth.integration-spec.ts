import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';

import { createHash, randomUUID } from 'node:crypto';
import {
  UnauthorizedException,
  ValidationPipe,
  type INestApplication,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';

import { AppModule } from '../app.module.js';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter.js';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AuthService } from './auth.service.js';

describe('AuthService Integration Tests', () => {
  let prisma: PrismaService;
  let authService: AuthService;

  const password = 'StrongPassword123!';

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL is required');
    }

    const databaseName = new URL(process.env.DATABASE_URL)
      .pathname
      .replace(/^\//, '');

    if (databaseName !== 'cab_booking_test') {
      throw new Error(
        `Unsafe integration test database: ${databaseName}`,
      );
    }

    const configService = new ConfigService({
      databaseUrl: process.env.DATABASE_URL,
      JWT_ACCESS_SECRET: process.env.JWT_ACCESS_SECRET,
      JWT_ACCESS_EXPIRES_IN:
        process.env.JWT_ACCESS_EXPIRES_IN ?? '15m',
    });

    prisma = new PrismaService(configService);
    await prisma.$connect();

    const jwtService = new JwtService({
      secret: process.env.JWT_ACCESS_SECRET,
    });

    authService = new AuthService(
      prisma,
      configService,
      jwtService,
    );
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
    if (prisma) {
      await prisma.$disconnect();
    }
  });

  async function createActiveDriver() {
    const email = `driver-${randomUUID()}@example.test`;

    await authService.registerDriver({
      name: 'Integration Driver',
      email,
      password,
      phone: '9999999999',
    });

    const user = await prisma.user.update({
      where: { email },
      data: { status: 'ACTIVE' },
    });

    return { user, email };
  }

  it('registers a company and persists its pending approval status', async () => {
    const email = `company-${randomUUID()}@example.test`;

    const result = await authService.registerCompany({
      companyName: 'Integration Travel Company',
      registrationNumber: `REG-${randomUUID()}`,
      email,
      password,
      phone: '9999999999',
      address: 'Test Address',
    });

    expect(result.message).toContain('Registration successful');

    const user = await prisma.user.findUnique({
      where: { email },
      include: { company: true },
    });

    expect(user).not.toBeNull();
    expect(user?.role).toBe('TRAVEL_COMPANY');
    expect(user?.status).toBe('PENDING_APPROVAL');
    expect(user?.company?.name).toBe('Integration Travel Company');
  });

  it('registers a driver and persists pending verification status', async () => {
    const email = `driver-${randomUUID()}@example.test`;

    await authService.registerDriver({
      name: 'Test Driver',
      email,
      password,
      phone: '9999999999',
    });

    const user = await prisma.user.findUnique({
      where: { email },
      include: { driverProfile: true },
    });

    expect(user).not.toBeNull();
    expect(user?.role).toBe('DRIVER');
    expect(user?.status).toBe('PENDING_VERIFICATION');
    expect(user?.driverProfile?.name).toBe('Test Driver');
  });

  it('logs in an active driver and stores a hashed refresh token', async () => {
    const { user, email } = await createActiveDriver();

    const result = await authService.login({
      email,
      password,
    });

    expect(result.accessToken).toBeDefined();
    expect(result.refreshToken).toBeDefined();
    expect(result.user.id).toBe(user.id);

    const tokenHash = createHash('sha256')
      .update(result.refreshToken)
      .digest('hex');

    const tokenRecord = await prisma.refreshToken.findUnique({
      where: { tokenHash },
    });

    expect(tokenRecord).not.toBeNull();
    expect(tokenRecord?.userId).toBe(user.id);
    expect(tokenRecord?.revokedAt).toBeNull();
  });

  it('rotates refresh tokens and revokes the old token', async () => {
    const { user, email } = await createActiveDriver();

    const login = await authService.login({ email, password });

    const oldHash = createHash('sha256')
      .update(login.refreshToken)
      .digest('hex');

    const refreshed = await authService.refreshTokens({
      refreshToken: login.refreshToken,
    });

    expect(refreshed.refreshToken).not.toBe(login.refreshToken);
    expect(refreshed.accessToken).toBeDefined();

    const oldRecord = await prisma.refreshToken.findUnique({
      where: { tokenHash: oldHash },
    });

    expect(oldRecord?.revokedAt).toBeInstanceOf(Date);

    const newHash = createHash('sha256')
      .update(refreshed.refreshToken)
      .digest('hex');

    const newRecord = await prisma.refreshToken.findUnique({
      where: { tokenHash: newHash },
    });

    expect(newRecord).not.toBeNull();
    expect(newRecord?.userId).toBe(user.id);
    expect(newRecord?.revokedAt).toBeNull();
  });

  it('revokes only the affected session family when an old refresh token is reused', async () => {
    const { email } = await createActiveDriver();

    // First login creates session family A.
    const loginA = await authService.login({ email, password });

    // Second login creates independent session family B.
    const loginB = await authService.login({ email, password });

    const hashA = createHash('sha256')
      .update(loginA.refreshToken)
      .digest('hex');

    const tokenRecordA = await prisma.refreshToken.findUniqueOrThrow({
      where: { tokenHash: hashA },
    });

    const hashB = createHash('sha256')
      .update(loginB.refreshToken)
      .digest('hex');

    const tokenRecordB = await prisma.refreshToken.findUniqueOrThrow({
      where: { tokenHash: hashB },
    });

    expect(tokenRecordA.familyId).not.toBe(tokenRecordB.familyId);

    await authService.refreshTokens({
      refreshToken: loginA.refreshToken,
    });

    // Reusing the old token compromises family A.
    await expect(
      authService.refreshTokens({
        refreshToken: loginA.refreshToken,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    // Family A must have no active tokens.
    const activeFamilyA = await prisma.refreshToken.count({
      where: {
        familyId: tokenRecordA.familyId,
        revokedAt: null,
      },
    });

    expect(activeFamilyA).toBe(0);

    // Family B must remain active.
    const activeFamilyB = await prisma.refreshToken.count({
      where: {
        familyId: tokenRecordB.familyId,
        revokedAt: null,
      },
    });

    expect(activeFamilyB).toBe(1);
  });

  it('revokes all active refresh tokens on logout', async () => {
    const { user, email } = await createActiveDriver();

    await authService.login({ email, password });

    await authService.logout(user.id);

    const activeTokens = await prisma.refreshToken.count({
      where: {
        userId: user.id,
        revokedAt: null,
      },
    });

    expect(activeTokens).toBe(0);
  });

  it('allows only one concurrent refresh and revokes only its session family', async () => {
    const { email } = await createActiveDriver();

    const loginA = await authService.login({ email, password });
    const loginB = await authService.login({ email, password });

    const hashA = createHash('sha256')
      .update(loginA.refreshToken)
      .digest('hex');

    const tokenRecordA = await prisma.refreshToken.findUniqueOrThrow({
      where: { tokenHash: hashA },
    });

    const hashB = createHash('sha256')
      .update(loginB.refreshToken)
      .digest('hex');

    const tokenRecordB = await prisma.refreshToken.findUniqueOrThrow({
      where: { tokenHash: hashB },
    });

    const results = await Promise.allSettled([
      authService.refreshTokens({
        refreshToken: loginA.refreshToken,
      }),
      authService.refreshTokens({
        refreshToken: loginA.refreshToken,
      }),
    ]);

    const successful = results.filter(
      (result) => result.status === 'fulfilled',
    );

    const rejected = results.filter(
      (result) => result.status === 'rejected',
    );

    expect(successful).toHaveLength(1);
    expect(rejected).toHaveLength(1);

    const activeFamilyA = await prisma.refreshToken.count({
      where: {
        familyId: tokenRecordA.familyId,
        revokedAt: null,
      },
    });

    expect(activeFamilyA).toBe(0);

    const activeFamilyB = await prisma.refreshToken.count({
      where: {
        familyId: tokenRecordB.familyId,
        revokedAt: null,
      },
    });

    expect(activeFamilyB).toBe(1);
  });
});

describe('AuthController POST /api/v1/auth/logout HTTP Integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let baseUrl: string;
  const password = 'Http-Logout-Password-123!';

  async function requestJson(
    path: string,
    options: {
      method?: string;
      body?: Record<string, unknown>;
      accessToken?: string;
    } = {},
  ) {
    const headers: Record<string, string> = {};
    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }
    if (options.accessToken) {
      headers.Authorization = `Bearer ${options.accessToken}`;
    }

    const response = await fetch(`${baseUrl}/api/v1${path}`, {
      method: options.method ?? 'POST',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });

    return {
      status: response.status,
      body: (await response.json()) as {
        success?: boolean;
        data?: {
          accessToken?: string;
          refreshToken?: string;
          message?: string;
          user?: { id: string; email: string; role: string; status: string };
        };
      },
    };
  }

  async function registerAndLoginDriver(
    status: 'ACTIVE' | 'PENDING_VERIFICATION' | 'REJECTED' = 'ACTIVE',
  ) {
    const email = `driver-${randomUUID()}@logout-http.test`;
    const register = await requestJson('/auth/register/driver', {
      body: {
        name: 'Logout Test Driver',
        email,
        password,
        phone: '9999999999',
      },
    });
    expect(register.status).toBe(201);

    const user = await prisma.user.findUniqueOrThrow({ where: { email } });
    if (status !== 'PENDING_VERIFICATION') {
      await prisma.user.update({
        where: { id: user.id },
        data: { status },
      });
    }

    const login = await requestJson('/auth/login', {
      body: { email, password },
    });
    expect(login.status).toBe(201);

    return {
      userId: user.id,
      email,
      accessToken: login.body.data!.accessToken!,
      refreshToken: login.body.data!.refreshToken!,
    };
  }

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL is required');
    }

    const databaseName = new URL(process.env.DATABASE_URL)
      .pathname
      .replace(/^\//, '');
    if (databaseName !== 'cab_booking_test') {
      throw new Error(
        `Unsafe integration test database: ${databaseName}`,
      );
    }

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
        transformOptions: { enableImplicitConversion: true },
      }),
    );
    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new AllExceptionsFilter());
    app.setGlobalPrefix('api/v1');

    await app.listen(0, '127.0.0.1');
    const address = app.getHttpServer().address();
    if (!address || typeof address === 'string') {
      throw new Error('Could not determine HTTP server address');
    }
    baseUrl = `http://127.0.0.1:${address.port}`;
    prisma = moduleRef.get(PrismaService);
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
    if (app) {
      await app.close();
    }
  });

  it('revokes only the authenticated user sessions and preserves other users active sessions', async () => {
    const driverA = await registerAndLoginDriver('ACTIVE');
    const driverB = await registerAndLoginDriver('ACTIVE');

    const logoutA = await requestJson('/auth/logout', {
      accessToken: driverA.accessToken,
    });
    expect(logoutA.status).toBe(201);
    expect(logoutA.body.success).toBe(true);
    expect(logoutA.body.data).toEqual({ message: 'Logged out successfully' });

    const driverAActiveCount = await prisma.refreshToken.count({
      where: { userId: driverA.userId, revokedAt: null },
    });
    const driverBActiveCount = await prisma.refreshToken.count({
      where: { userId: driverB.userId, revokedAt: null },
    });

    expect(driverAActiveCount).toBe(0);
    expect(driverBActiveCount).toBe(1);

    const refreshA = await requestJson('/auth/refresh', {
      body: { refreshToken: driverA.refreshToken },
    });
    expect(refreshA.status).toBe(401);

    const refreshB = await requestJson('/auth/refresh', {
      body: { refreshToken: driverB.refreshToken },
    });
    expect(refreshB.status).toBe(201);
  });

  it('revokes all active device sessions for the same driver on a single logout call', async () => {
    const device1 = await registerAndLoginDriver('ACTIVE');
    const device2Login = await requestJson('/auth/login', {
      body: { email: device1.email, password },
    });
    expect(device2Login.status).toBe(201);

    const activeBefore = await prisma.refreshToken.count({
      where: { userId: device1.userId, revokedAt: null },
    });
    expect(activeBefore).toBe(2);

    const logout = await requestJson('/auth/logout', {
      accessToken: device1.accessToken,
    });
    expect(logout.status).toBe(201);

    const activeAfter = await prisma.refreshToken.count({
      where: { userId: device1.userId, revokedAt: null },
    });
    expect(activeAfter).toBe(0);

    const device2Refresh = await requestJson('/auth/refresh', {
      body: { refreshToken: device2Login.body.data!.refreshToken! },
    });
    expect(device2Refresh.status).toBe(401);
  });

  it('rejects unauthenticated logout calls without modifying existing refresh tokens', async () => {
    const driver = await registerAndLoginDriver('ACTIVE');

    const unauthenticatedLogout = await requestJson('/auth/logout');
    expect(unauthenticatedLogout.status).toBe(401);

    const invalidBearerLogout = await requestJson('/auth/logout', {
      accessToken: 'invalid.jwt.token',
    });
    expect(invalidBearerLogout.status).toBe(401);

    const activeAfter = await prisma.refreshToken.count({
      where: { userId: driver.userId, revokedAt: null },
    });
    expect(activeAfter).toBe(1);
  });

  it('allows PENDING_VERIFICATION drivers to log out and revokes their sessions', async () => {
    const pendingDriver = await registerAndLoginDriver('PENDING_VERIFICATION');

    const logout = await requestJson('/auth/logout', {
      accessToken: pendingDriver.accessToken,
    });
    expect(logout.status).toBe(201);

    const activeAfter = await prisma.refreshToken.count({
      where: { userId: pendingDriver.userId, revokedAt: null },
    });
    expect(activeAfter).toBe(0);
  });

  it('allows REJECTED drivers to log out and revokes their sessions', async () => {
    const rejectedDriver = await registerAndLoginDriver('REJECTED');

    const logout = await requestJson('/auth/logout', {
      accessToken: rejectedDriver.accessToken,
    });
    expect(logout.status).toBe(201);

    const activeAfter = await prisma.refreshToken.count({
      where: { userId: rejectedDriver.userId, revokedAt: null },
    });
    expect(activeAfter).toBe(0);
  });
});
