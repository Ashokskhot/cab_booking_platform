import 'reflect-metadata';
import { createHash, randomUUID } from 'node:crypto';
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
import { AllExceptionsFilter } from '../common/filters/all-exceptions.filter.js';
import { ResponseInterceptor } from '../common/interceptors/response.interceptor.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ADMIN_WEB_REFRESH_COOKIE } from './web-session.js';

const API_PREFIX = '/api/v1';
const WEB_ORIGIN = 'http://localhost:5173';
const TEST_PASSWORD = 'Web-Auth-Integration-Password-123!';

type JsonResult = {
  status: number;
  headers: Headers;
  body: {
    success?: boolean;
    data?: {
      accessToken?: string;
      expiresIn?: string;
      refreshToken?: string;
      user?: { id: string; email: string; role: string; status: string };
    };
    error?: { code?: string };
  };
};

describe('Browser authentication integration', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let baseUrl: string;

  async function request(
    path: string,
    options: {
      method?: string;
      body?: Record<string, unknown>;
      cookie?: string;
      origin?: string;
      csrf?: boolean;
      accessToken?: string;
    } = {},
  ): Promise<JsonResult> {
    const headers: Record<string, string> = {};
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    if (options.origin !== undefined) headers.Origin = options.origin;
    if (options.csrf !== false) headers['X-Requested-With'] = 'XMLHttpRequest';
    if (options.cookie) headers.Cookie = options.cookie;
    if (options.accessToken) {
      headers.Authorization = `Bearer ${options.accessToken}`;
    }

    const response = await fetch(`${baseUrl}${API_PREFIX}${path}`, {
      method: options.method ?? 'POST',
      headers,
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });

    return {
      status: response.status,
      headers: response.headers,
      body: (await response.json()) as JsonResult['body'],
    };
  }

  async function createUser(
    role: 'SUPER_ADMIN' | 'TRAVEL_COMPANY' | 'DRIVER',
    status: 'ACTIVE' | 'PENDING_APPROVAL' | 'PENDING_VERIFICATION' | 'SUSPENDED' = 'ACTIVE',
  ) {
    return prisma.user.create({
      data: {
        email: `${role.toLowerCase()}-${randomUUID()}@integration.test`,
        passwordHash: await hash(TEST_PASSWORD),
        role,
        status,
      },
    });
  }

  async function cookieFrom(headers: Headers): Promise<string> {
    const setCookie = headers.getSetCookie().find((value) =>
      value.startsWith(`${ADMIN_WEB_REFRESH_COOKIE}=`),
    );
    if (!setCookie) throw new Error('Refresh cookie was not set');
    return setCookie.split(';')[0]!;
  }

  async function clearTestData() {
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
  }

  beforeAll(async () => {
    if (!process.env.DATABASE_URL) {
      throw new Error('DATABASE_URL is missing');
    }
    if (new URL(process.env.DATABASE_URL).pathname.slice(1) !== 'cab_booking_test') {
      throw new Error('Browser auth integration tests require cab_booking_test');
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
      throw new Error('Could not determine integration test server port');
    }
    baseUrl = `http://127.0.0.1:${address.port}`;
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await clearTestData();
  });

  afterAll(async () => {
    if (prisma) await clearTestData();
    await app?.close();
  });

  it('creates an active Super Admin web session without returning refresh token JSON', async () => {
    const user = await createUser('SUPER_ADMIN');
    const response = await request('/auth/web/login', {
      body: { email: user.email, password: TEST_PASSWORD },
      origin: WEB_ORIGIN,
    });

    expect(response.status).toBe(201);
    expect(response.body.data).toMatchObject({
      user: { id: user.id, role: 'SUPER_ADMIN', status: 'ACTIVE' },
      expiresIn: '10m',
    });
    expect(response.body.data?.accessToken).toBeDefined();
    expect(response.body.data).not.toHaveProperty('refreshToken');

    const setCookie = response.headers.getSetCookie().find((value) =>
      value.startsWith(`${ADMIN_WEB_REFRESH_COOKIE}=`),
    );
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('SameSite=Lax');
    expect(setCookie).toContain('Path=/api/v1/auth/web');
    expect(setCookie).toContain('Expires=');

    const token = decodeURIComponent(
      setCookie!.split(';')[0]!.split('=').slice(1).join('='),
    );
    const tokenHash = createHash('sha256').update(token).digest('hex');

    const tokenRecord = await prisma.refreshToken.findUniqueOrThrow({
      where: { tokenHash },
    });

    const cookieExpiresMatch = setCookie!.match(/Expires=([^;]+)/i);

    expect(cookieExpiresMatch).not.toBeNull();

    const cookieExpiresAt = new Date(cookieExpiresMatch![1]!).getTime();
    const databaseExpiresAt = tokenRecord.expiresAt.getTime();

    // Cookie dates have second-level precision.
    expect(Math.abs(cookieExpiresAt - databaseExpiresAt)).toBeLessThanOrEqual(
      1000,
    );
  });

  it('rejects invalid credentials, non-admins, and inactive Super Admins', async () => {
    const activeAdmin = await createUser('SUPER_ADMIN');
    const company = await createUser('TRAVEL_COMPANY');
    const inactiveAdmin = await createUser('SUPER_ADMIN', 'SUSPENDED');

    const invalidPassword = await request('/auth/web/login', {
      body: { email: activeAdmin.email, password: 'wrong-password' },
      origin: WEB_ORIGIN,
    });
    const nonAdmin = await request('/auth/web/login', {
      body: { email: company.email, password: TEST_PASSWORD },
      origin: WEB_ORIGIN,
    });
    const inactive = await request('/auth/web/login', {
      body: { email: inactiveAdmin.email, password: TEST_PASSWORD },
      origin: WEB_ORIGIN,
    });

    expect(invalidPassword.status).toBe(401);
    expect(nonAdmin.status).toBe(401);
    expect(inactive.status).toBe(401);
    expect(await prisma.refreshToken.count()).toBe(0);
  });

  it('rejects missing and untrusted origins and missing CSRF header', async () => {
    const user = await createUser('SUPER_ADMIN');
    const noOrigin = await request('/auth/web/login', {
      body: { email: user.email, password: TEST_PASSWORD },
    });
    const badOrigin = await request('/auth/web/login', {
      body: { email: user.email, password: TEST_PASSWORD },
      origin: 'https://attacker.example',
    });
    const noCsrfHeader = await request('/auth/web/login', {
      body: { email: user.email, password: TEST_PASSWORD },
      origin: WEB_ORIGIN,
      csrf: false,
    });

    expect(noOrigin.status).toBe(403);
    expect(badOrigin.status).toBe(403);
    expect(noCsrfHeader.status).toBe(403);
    expect(await prisma.refreshToken.count()).toBe(0);
  });

  it('rotates a browser refresh cookie and authenticates with the returned access token', async () => {
    const user = await createUser('SUPER_ADMIN');
    const login = await request('/auth/web/login', {
      body: { email: user.email, password: TEST_PASSWORD },
      origin: WEB_ORIGIN,
    });
    const originalCookie = await cookieFrom(login.headers);
    const originalValue = decodeURIComponent(originalCookie.split('=').slice(1).join('='));

    const refreshed = await request('/auth/web/refresh', {
      cookie: originalCookie,
      origin: WEB_ORIGIN,
    });
    const rotatedCookie = await cookieFrom(refreshed.headers);
    const rotatedValue = decodeURIComponent(rotatedCookie.split('=').slice(1).join('='));
    expect(refreshed.status).toBe(201);
    expect(refreshed.body.data?.accessToken).toBeDefined();
    expect(refreshed.body.data).not.toHaveProperty('refreshToken');
    expect(rotatedValue).not.toBe(originalValue);

    const currentUser = await request('/auth/me', {
      method: 'GET',
      accessToken: refreshed.body.data!.accessToken,
    });
    expect(currentUser.status).toBe(200);
    expect(currentUser.body.data?.user ?? currentUser.body.data).toMatchObject({
      id: user.id,
      role: 'SUPER_ADMIN',
    });
  });

  it('rejects expired, revoked and reused refresh cookies', async () => {
    const user = await createUser('SUPER_ADMIN');
    const expiredToken = `expired-${randomUUID()}`;
    await prisma.refreshToken.create({
      data: {
        userId: user.id,
        familyId: randomUUID(),
        tokenHash: createHash('sha256').update(expiredToken).digest('hex'),
        expiresAt: new Date(Date.now() - 1000),
      },
    });
    const expired = await request('/auth/web/refresh', {
      cookie: `${ADMIN_WEB_REFRESH_COOKIE}=${expiredToken}`,
      origin: WEB_ORIGIN,
    });
    expect(expired.status).toBe(401);

    const login = await request('/auth/web/login', {
      body: { email: user.email, password: TEST_PASSWORD },
      origin: WEB_ORIGIN,
    });
    const oldCookie = await cookieFrom(login.headers);
    const firstRefresh = await request('/auth/web/refresh', {
      cookie: oldCookie,
      origin: WEB_ORIGIN,
    });
    expect(firstRefresh.status).toBe(201);
    const reused = await request('/auth/web/refresh', {
      cookie: oldCookie,
      origin: WEB_ORIGIN,
    });
    expect(reused.status).toBe(401);

    const replacementCookie = await cookieFrom(firstRefresh.headers);
    const replacement = await request('/auth/web/refresh', {
      cookie: replacementCookie,
      origin: WEB_ORIGIN,
    });
    expect(replacement.status).toBe(401);
  });

  it('logout revokes only the supplied browser session and clears cookie attributes', async () => {
    const user = await createUser('SUPER_ADMIN');
    const mobileSession = await request('/auth/login', {
      body: { email: user.email, password: TEST_PASSWORD },
    });
    const webSession = await request('/auth/web/login', {
      body: { email: user.email, password: TEST_PASSWORD },
      origin: WEB_ORIGIN,
    });
    const browserCookie = await cookieFrom(webSession.headers);
    const browserToken = decodeURIComponent(browserCookie.split('=').slice(1).join('='));
    const browserHash = createHash('sha256').update(browserToken).digest('hex');
    const mobileToken = mobileSession.body.data!.refreshToken!;
    const mobileHash = createHash('sha256').update(mobileToken).digest('hex');

    const logout = await request('/auth/web/logout', {
      cookie: browserCookie,
      origin: WEB_ORIGIN,
    });
    expect(logout.status).toBe(201);
    const clearedCookie = logout.headers.getSetCookie().find((value) =>
      value.startsWith(`${ADMIN_WEB_REFRESH_COOKIE}=`),
    );
    expect(clearedCookie).toContain('HttpOnly');
    expect(clearedCookie).toContain('SameSite=Lax');
    expect(clearedCookie).toContain('Path=/api/v1/auth/web');
    expect(clearedCookie).toContain('Expires=Thu, 01 Jan 1970');

    expect((await prisma.refreshToken.findUniqueOrThrow({ where: { tokenHash: browserHash } })).revokedAt).toBeInstanceOf(Date);
    expect((await prisma.refreshToken.findUniqueOrThrow({ where: { tokenHash: mobileHash } })).revokedAt).toBeNull();
  });
});
