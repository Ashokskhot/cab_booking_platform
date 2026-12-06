import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';

import { createHash, randomUUID } from 'node:crypto';
import { UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';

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

  it('revokes active sessions when an old refresh token is reused', async () => {
    const { user, email } = await createActiveDriver();

    const login = await authService.login({ email, password });

    const refreshed = await authService.refreshTokens({
      refreshToken: login.refreshToken,
    });

    await expect(
      authService.refreshTokens({
        refreshToken: login.refreshToken,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    const activeTokens = await prisma.refreshToken.count({
      where: {
        userId: user.id,
        revokedAt: null,
      },
    });

    expect(activeTokens).toBe(0);

    // The replacement token should also be unusable after reuse detection.
    await expect(
      authService.refreshTokens({
        refreshToken: refreshed.refreshToken,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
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

  it('allows only one concurrent refresh and detects token reuse', async () => {
    const { user, email } = await createActiveDriver();

    const login = await authService.login({ email, password });

    const results = await Promise.allSettled([
      authService.refreshTokens({
        refreshToken: login.refreshToken,
      }),
      authService.refreshTokens({
        refreshToken: login.refreshToken,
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

    const activeTokens = await prisma.refreshToken.count({
      where: {
        userId: user.id,
        revokedAt: null,
      },
    });

    // Reuse detection should revoke the replacement token too.
    expect(activeTokens).toBe(0);
  });
});
