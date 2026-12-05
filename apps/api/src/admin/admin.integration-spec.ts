import 'reflect-metadata';

import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from '@jest/globals';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { ValidationPipe } from '@nestjs/common';
import { hash } from 'argon2';

import { AppModule } from '../app.module.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor.js';
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter.js';
import { RequestIdMiddleware } from '../common/middleware/request-id.middleware.js';

const TEST_PASSWORD = 'Integration-Test-Password-123!';
const API_PREFIX = '/api/v1';

type ApiResult = {
  status: number;
  body: {
    success?: boolean;
    message?: string;
    data?: {
      accessToken?: string;
      user?: { id: string; role: string };
      items?: Array<Record<string, unknown>>;
      meta?: {
        page: number;
        limit: number;
        total: number;
        totalPages: number;
      };
    };
    error?: {
      code?: string;
      details?: unknown;
    };
    meta?: unknown;
  };
};

describe('Admin API integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let baseUrl: string;

  async function request(
    path: string,
    options: {
      method?: string;
      token?: string;
      body?: Record<string, unknown>;
    } = {},
  ): Promise<ApiResult> {
    const headers: Record<string, string> = {};

    if (options.body !== undefined) {
      headers['Content-Type'] = 'application/json';
    }

    if (options.token) {
      headers.Authorization = `Bearer ${options.token}`;
    }

    const response = await fetch(`${baseUrl}${API_PREFIX}${path}`, {
      method: options.method ?? 'GET',
      headers,
      body:
        options.body === undefined
          ? undefined
          : JSON.stringify(options.body),
    });

    return {
      status: response.status,
      body: (await response.json()) as ApiResult['body'],
    };
  }

  async function createUser(
    role: 'SUPER_ADMIN' | 'TRAVEL_COMPANY' | 'DRIVER',
    status: 'ACTIVE' | 'PENDING_APPROVAL' | 'PENDING_VERIFICATION' | 'SUSPENDED' = 'ACTIVE',
  ) {
    const email = `${role.toLowerCase()}-${crypto.randomUUID()}@integration.test`;

    return prisma.user.create({
      data: {
        email,
        passwordHash: await hash(TEST_PASSWORD),
        role,
        status,
      },
    });
  }

  async function createCompany(status: 'PENDING_APPROVAL' | 'ACTIVE' = 'PENDING_APPROVAL') {
    const user = await createUser('TRAVEL_COMPANY', status);

    const company = await prisma.company.create({
      data: {
        userId: user.id,
        name: 'Integration Test Company',
        phone: '9876543210',
        address: 'Test Address',
      },
    });

    return { user, company };
  }

  async function createDriver(
    status: 'PENDING_VERIFICATION' | 'ACTIVE' = 'PENDING_VERIFICATION',
  ) {
    const user = await createUser('DRIVER', status);

    const driverProfile = await prisma.driverProfile.create({
      data: {
        userId: user.id,
        name: 'Integration Test Driver',
        phone: '9876543210',
      },
    });

    return { user, driverProfile };
  }

  async function login(email: string): Promise<string> {
    const result = await request('/auth/login', {
      method: 'POST',
      body: {
        email,
        password: TEST_PASSWORD,
      },
    });

    expect(result.status).toBe(201);
    expect(result.body.data?.accessToken).toBeDefined();

    return result.body.data!.accessToken!;
  }

  let adminToken: string;
  let adminUserId: string;

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL is missing');
    }

    const databaseName = new URL(process.env.DATABASE_URL).pathname.slice(1);

    if (databaseName !== 'cab_booking_test') {
      throw new Error(
        `Integration tests blocked. Expected cab_booking_test, received ${databaseName}`,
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
        transformOptions: {
          enableImplicitConversion: true,
        },
      }),
    );

    app.useGlobalInterceptors(new ResponseInterceptor());
    app.useGlobalFilters(new AllExceptionsFilter());
    app.use(RequestIdMiddleware);
    app.setGlobalPrefix('api/v1');

    await app.listen(0, '127.0.0.1');

    const address = app.getHttpServer().address();

    if (!address || typeof address === 'string') {
      throw new Error('Could not determine integration test server port');
    }

    baseUrl = `http://127.0.0.1:${address.port}`;
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    // Delete audit records before users because audit relations use Restrict.
    await prisma.adminAuditLog.deleteMany();
    await prisma.companyApproval.deleteMany();
    await prisma.refreshToken.deleteMany();
    await prisma.company.deleteMany();
    await prisma.driverProfile.deleteMany();
    await prisma.user.deleteMany();

    const admin = await createUser('SUPER_ADMIN');
    adminUserId = admin.id;
    adminToken = await login(admin.email);
  });

  afterAll(async () => {
    await app?.close();
  });

  describe('Authorization', () => {
    it('rejects requests without an access token', async () => {
      const result = await request('/admin/audit-log');

      expect(result.status).toBe(401);
      expect(result.body.success).toBe(false);
    });

    it('rejects authenticated non-SUPER_ADMIN users', async () => {
      const companyUser = await createUser('TRAVEL_COMPANY');
      const token = await login(companyUser.email);

      const result = await request('/admin/audit-log', { token });

      expect(result.status).toBe(403);
      expect(result.body.error?.code).toBe('FORBIDDEN');
    });
  });

  describe('Company approval and rejection', () => {
    it('approves a company and persists approval history and audit log', async () => {
      const { user, company } = await createCompany();

      const result = await request(
        `/admin/companies/${company.id}/approve`,
        {
          method: 'POST',
          token: adminToken,
          body: { remarks: 'Documents checked' },
        },
      );

      expect(result.status).toBe(201);
      expect(result.body.success).toBe(true);

      const updatedUser = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });

      expect(updatedUser.status).toBe('ACTIVE');

      const approval = await prisma.companyApproval.findFirstOrThrow({
        where: { companyId: company.id },
      });

      expect(approval.decision).toBe('APPROVED');
      expect(approval.reviewedByUserId).toBe(adminUserId);

      const audit = await prisma.adminAuditLog.findFirstOrThrow({
        where: { targetUserId: user.id },
      });

      expect(audit.action).toBe('COMPANY_APPROVED');
      expect(audit.actorUserId).toBe(adminUserId);
    });

    it('rejects a company and persists rejection history', async () => {
      const { user, company } = await createCompany();

      const result = await request(
        `/admin/companies/${company.id}/reject`,
        {
          method: 'POST',
          token: adminToken,
          body: { remarks: 'Incomplete documents' },
        },
      );

      expect(result.status).toBe(201);

      const updatedUser = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });

      expect(updatedUser.status).toBe('REJECTED');

      const approval = await prisma.companyApproval.findFirstOrThrow({
        where: { companyId: company.id },
      });

      expect(approval.decision).toBe('REJECTED');

      await expect(
        prisma.adminAuditLog.count({
          where: { action: 'COMPANY_REJECTED', targetUserId: user.id },
        }),
      ).resolves.toBe(1);
    });
  });

  describe('Driver verification and rejection', () => {
    it('verifies a driver and records verification details', async () => {
      const { user, driverProfile } = await createDriver();

      const result = await request(
        `/admin/drivers/${driverProfile.id}/verify`,
        {
          method: 'POST',
          token: adminToken,
        },
      );

      expect(result.status).toBe(201);

      const updatedUser = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });

      const updatedProfile = await prisma.driverProfile.findUniqueOrThrow({
        where: { id: driverProfile.id },
      });

      expect(updatedUser.status).toBe('ACTIVE');
      expect(updatedProfile.verifiedAt).toBeInstanceOf(Date);
      expect(updatedProfile.verifiedByUserId).toBe(adminUserId);

      await expect(
        prisma.adminAuditLog.count({
          where: { action: 'DRIVER_VERIFIED', targetUserId: user.id },
        }),
      ).resolves.toBe(1);
    });

    it('rejects a driver without setting verification details', async () => {
      const { user, driverProfile } = await createDriver();

      const result = await request(
        `/admin/drivers/${driverProfile.id}/reject`,
        {
          method: 'POST',
          token: adminToken,
          body: { remarks: 'Verification failed' },
        },
      );

      expect(result.status).toBe(201);

      const updatedUser = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });

      const updatedProfile = await prisma.driverProfile.findUniqueOrThrow({
        where: { id: driverProfile.id },
      });

      expect(updatedUser.status).toBe('REJECTED');
      expect(updatedProfile.verifiedAt).toBeNull();
      expect(updatedProfile.verifiedByUserId).toBeNull();

      await expect(
        prisma.adminAuditLog.count({
          where: { action: 'DRIVER_REJECTED', targetUserId: user.id },
        }),
      ).resolves.toBe(1);
    });
  });

  describe('User suspension and reactivation', () => {
    it('suspends an active user and records an audit log', async () => {
      const user = await createUser('DRIVER');

      const result = await request(`/admin/users/${user.id}/suspend`, {
        method: 'POST',
        token: adminToken,
        body: { reason: 'Policy violation' },
      });

      expect(result.status).toBe(201);

      const updated = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });

      expect(updated.status).toBe('SUSPENDED');

      await expect(
        prisma.adminAuditLog.count({
          where: { action: 'USER_SUSPENDED', targetUserId: user.id },
        }),
      ).resolves.toBe(1);
    });

    it('reactivates a suspended user and records an audit log', async () => {
      const user = await createUser('DRIVER', 'SUSPENDED');

      const result = await request(`/admin/users/${user.id}/reactivate`, {
        method: 'POST',
        token: adminToken,
        body: { reason: 'Issue resolved' },
      });

      expect(result.status).toBe(201);

      const updated = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });

      expect(updated.status).toBe('ACTIVE');

      await expect(
        prisma.adminAuditLog.count({
          where: { action: 'USER_REACTIVATED', targetUserId: user.id },
        }),
      ).resolves.toBe(1);
    });

    it('prevents a Super Admin from suspending themselves', async () => {
      const result = await request(
        `/admin/users/${adminUserId}/suspend`,
        {
          method: 'POST',
          token: adminToken,
          body: { reason: 'Self suspension test' },
        },
      );

      expect(result.status).toBe(403);
      expect(result.body.error?.code).toBe('FORBIDDEN');
    });

    it('prevents suspension of another SUPER_ADMIN', async () => {
      const anotherAdmin = await createUser('SUPER_ADMIN');

      const result = await request(
        `/admin/users/${anotherAdmin.id}/suspend`,
        {
          method: 'POST',
          token: adminToken,
          body: { reason: 'Admin suspension test' },
        },
      );

      expect(result.status).toBe(403);
    });
  });

  describe('Validation and conflicts', () => {
    it('rejects invalid UUID route parameters', async () => {
      const result = await request('/admin/companies/not-a-uuid/approve', {
        method: 'POST',
        token: adminToken,
        body: {},
      });

      expect(result.status).toBe(400);
    });

    it('returns conflict when attempting an invalid status transition', async () => {
      const { company } = await createCompany('ACTIVE');

      const result = await request(
        `/admin/companies/${company.id}/approve`,
        {
          method: 'POST',
          token: adminToken,
          body: {},
        },
      );

      expect(result.status).toBe(409);
      expect(result.body.error?.code).toBe('CONFLICT');
    });
  });

  describe('Audit log', () => {
    it('returns paginated audit records through the response envelope', async () => {
      const { company } = await createCompany();

      await request(`/admin/companies/${company.id}/approve`, {
        method: 'POST',
        token: adminToken,
        body: { remarks: 'Pagination test' },
      });

      const result = await request('/admin/audit-log?page=1&limit=10', {
        token: adminToken,
      });

      expect(result.status).toBe(200);
      expect(result.body.success).toBe(true);
      expect(result.body.data?.items).toHaveLength(1);
      expect(result.body.data?.meta).toMatchObject({
        page: 1,
        limit: 10,
        total: 1,
        totalPages: 1,
      });
    });
  });
});