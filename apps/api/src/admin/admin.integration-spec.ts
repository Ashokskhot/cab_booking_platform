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
import { DOCUMENT_STORAGE } from '../compliance/document-storage.js';

const TEST_PASSWORD = 'Integration-Test-Password-123!';
const API_PREFIX = '/api/v1';

type ApiResult = {
  status: number;
  body: {
    success?: boolean;
    message?: string;
    data?: {
      id?: string;
      city?: string | null;
      languages?: string[];
      status?: string;
      verificationStatus?: string;
      accessToken?: string;
      user?: { id: string; role: string };
      items?: Array<Record<string, unknown>>;
    };
    meta?: {
      pagination?: {
        page: number,
        limit: number,
        total: number,
        totalPages: number,
      },
    };
    error?: {
      code?: string;
      details?: unknown;
    };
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

  async function requestUpload(
    path: string,
    token: string,
    documentType: string,
    contents: Buffer,
    mimeType = 'application/pdf',
    expiresAt?: string,
  ): Promise<ApiResult> {
    const form = new FormData();
    form.append('documentType', documentType);
    if (expiresAt) form.append('expiresAt', expiresAt);
    form.append(
      'file',
      new Blob([contents], { type: mimeType }),
      'document-upload',
    );

    const response = await fetch(`${baseUrl}${API_PREFIX}${path}`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });

    return {
      status: response.status,
      body: (await response.json()) as ApiResult['body'],
    };
  }

  async function requestContent(path: string, token: string) {
    return fetch(`${baseUrl}${API_PREFIX}${path}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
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

  async function createVehicle(driverProfileId: string, registrationNumber: string) {
    return prisma.vehicle.create({
      data: {
        driverProfileId,
        registrationNumber,
        vehicleType: 'SEDAN',
        manufacturer: 'Test manufacturer',
        model: 'Test model',
        manufacturingYear: 2022,
        seatingCapacity: 4,
        fuelType: 'PETROL',
        color: 'White',
      },
    });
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
  const storedDocuments = new Map<string, Buffer>();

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
    })
      .overrideProvider(DOCUMENT_STORAGE)
      .useValue({
        save: async (key: string, contents: Buffer) => {
          storedDocuments.set(key, Buffer.from(contents));
        },
        read: async (key: string) => {
          const contents = storedDocuments.get(key);
          if (!contents) throw new Error('Test document content not found');
          return Buffer.from(contents);
        },
        remove: async (key: string) => {
          storedDocuments.delete(key);
        },
      })
      .compile();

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
    storedDocuments.clear();
    // Delete audit records before users because audit relations use Restrict.
    await clearTestData();

    const admin = await createUser('SUPER_ADMIN');
    adminUserId = admin.id;
    adminToken = await login(admin.email);
  });

  afterAll(async () => {
    if (prisma) await clearTestData();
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

  describe('Driver onboarding, rejection, resubmission, and verification', () => {
    it('enforces onboarding auth, bottom-up gating, rejection history, resubmission, and post-approval dispatch eligibility', async () => {
      const email = `onboard-driver-${crypto.randomUUID()}@integration.test`;
      const reg = await request('/auth/register/driver', {
        method: 'POST',
        body: {
          name: 'Onboard Driver',
          email,
          password: TEST_PASSWORD,
          phone: '9876543210',
        },
      });
      expect(reg.status).toBe(201);

      const profileRecord = await prisma.driverProfile.findFirstOrThrow({
        where: { user: { email } },
      });

      // Pending driver can log in for onboarding.
      const pendingToken = await login(email);

      // Pending driver cannot access non-onboarding endpoints.
      const forbidden = await request('/companies/me/profile', {
        token: pendingToken,
      });
      expect(forbidden.status).toBe(403);

      // Admin cannot approve an incomplete/unsubmitted driver.
      const prematureApprove = await request(
        `/admin/drivers/${profileRecord.id}/verify`,
        { method: 'POST', token: adminToken },
      );
      expect(prematureApprove.status).toBe(409);

      // Driver completes mandatory profile fields (0 experience years allowed).
      const profileUpdate = await request('/drivers/me/profile', {
        method: 'PATCH',
        token: pendingToken,
        body: {
          address: '100 Main Road',
          city: 'Pune',
          state: 'Maharashtra',
          country: 'India',
          postalCode: '411001',
          drivingExperienceYears: 0,
          emergencyContactName: 'Emergency Contact',
          emergencyContactPhone: '9876543211',
        },
      });
      expect(profileUpdate.status).toBe(200);

      // Driver registers a vehicle.
      const vehicleReg = await request('/drivers/me/vehicle', {
        method: 'POST',
        token: pendingToken,
        body: {
          registrationNumber: 'MH12ONB01',
          vehicleType: 'SEDAN',
          manufacturer: 'Toyota',
          model: 'Etios',
          manufacturingYear: 2022,
          seatingCapacity: 4,
          fuelType: 'DIESEL',
          color: 'White',
        },
      });
      expect(vehicleReg.status).toBe(201);
      const vehicleId = vehicleReg.body.data?.id as string;

      // Upload mandatory driver & vehicle documents.
      const pdf = Buffer.from('%PDF-1.7\nonboarding document');
      const dlUpload = await requestUpload('/drivers/me/documents', pendingToken, 'DRIVING_LICENCE', pdf, 'application/pdf', '2029-12-31');
      const idUpload = await requestUpload('/drivers/me/documents', pendingToken, 'IDENTITY_PROOF', pdf);
      const rcUpload = await requestUpload('/drivers/me/vehicle/documents', pendingToken, 'VEHICLE_REGISTRATION', pdf);
      const insUpload = await requestUpload('/drivers/me/vehicle/documents', pendingToken, 'VEHICLE_INSURANCE', pdf, 'application/pdf', '2029-12-31');
      const pucUpload = await requestUpload('/drivers/me/vehicle/documents', pendingToken, 'VEHICLE_PUC', pdf, 'application/pdf', '2029-12-31');
      const fitUpload = await requestUpload('/drivers/me/vehicle/documents', pendingToken, 'VEHICLE_FITNESS', pdf, 'application/pdf', '2029-12-31');
      const perUpload = await requestUpload('/drivers/me/vehicle/documents', pendingToken, 'VEHICLE_PERMIT', pdf, 'application/pdf', '2029-12-31');

      const docIds = [dlUpload, idUpload, rcUpload, insUpload, pucUpload, fitUpload, perUpload].map((res) => {
        expect(res.status).toBe(201);
        return res.body.data?.id as string;
      });

      // Driver submits onboarding for admin review.
      const submit = await request('/drivers/me/onboarding/submit', {
        method: 'POST',
        token: pendingToken,
      });
      expect(submit.status).toBe(201);
      expect(submit.body.data).toMatchObject({
        onboardingStatus: 'PENDING_REVIEW',
      });

      // Admin rejects driver onboarding with remarks.
      const rejected = await request(
        `/admin/drivers/${profileRecord.id}/reject`,
        {
          method: 'POST',
          token: adminToken,
          body: { remarks: 'Address details need street number' },
        },
      );
      expect(rejected.status).toBe(201);

      // Rejected driver can still log in, inspect rejection reason, fix, and resubmit.
      const rejectedToken = await login(email);
      const rejectedOnboarding = await request('/drivers/me/onboarding', {
        token: rejectedToken,
      });
      expect(rejectedOnboarding.status).toBe(200);
      expect(rejectedOnboarding.body.data).toMatchObject({
        accountStatus: 'REJECTED',
        onboardingStatus: 'REJECTED',
        rejectionReason: 'Address details need street number',
      });

      await request('/drivers/me/profile', {
        method: 'PATCH',
        token: rejectedToken,
        body: { address: 'Plot 100, Main Road' },
      });

      const resubmitted = await request('/drivers/me/onboarding/submit', {
        method: 'POST',
        token: rejectedToken,
      });
      expect(resubmitted.status).toBe(201);
      expect(resubmitted.body.data).toMatchObject({
        accountStatus: 'PENDING_VERIFICATION',
        onboardingStatus: 'PENDING_REVIEW',
      });

      // Bottom-up gating: vehicle approval blocked before docs approved.
      const blockedVehicleApprove = await request(`/admin/vehicles/${vehicleId}/approve`, {
        method: 'POST',
        token: adminToken,
      });
      expect(blockedVehicleApprove.status).toBe(409);

      // Bottom-up gating: driver approval blocked before vehicle & docs approved.
      const blockedDriverApprove = await request(`/admin/drivers/${profileRecord.id}/verify`, {
        method: 'POST',
        token: adminToken,
      });
      expect(blockedDriverApprove.status).toBe(409);

      // Approve all mandatory documents first.
      for (const docId of docIds) {
        const approveDoc = await request(`/admin/documents/${docId}/approve`, {
          method: 'POST',
          token: adminToken,
        });
        expect(approveDoc.status).toBe(201);
      }

      // Approve vehicle next.
      const vehicleApproved = await request(`/admin/vehicles/${vehicleId}/approve`, {
        method: 'POST',
        token: adminToken,
      });
      expect(vehicleApproved.status).toBe(201);

      // Now approve driver onboarding.
      const driverApproved = await request(`/admin/drivers/${profileRecord.id}/verify`, {
        method: 'POST',
        token: adminToken,
      });
      expect(driverApproved.status).toBe(201);

      const updatedUser = await prisma.user.findUniqueOrThrow({
        where: { id: profileRecord.userId },
      });
      const updatedProfile = await prisma.driverProfile.findUniqueOrThrow({
        where: { id: profileRecord.id },
      });

      expect(updatedUser.status).toBe('ACTIVE');
      expect(updatedProfile.onboardingStatus).toBe('APPROVED');
      expect(updatedProfile.verifiedAt).toBeInstanceOf(Date);
      expect(updatedProfile.verifiedByUserId).toBe(adminUserId);

      // Historical rejection record is preserved alongside SUBMITTED, RESUBMITTED, APPROVED.
      const history = await prisma.driverVerificationHistory.findMany({
        where: { driverProfileId: profileRecord.id },
        orderBy: { createdAt: 'asc' },
      });
      expect(history.map((item) => item.decision)).toEqual([
        'SUBMITTED',
        'REJECTED',
        'RESUBMITTED',
        'APPROVED',
      ]);
      expect(history[1]?.reason).toBe('Address details need street number');

      // Active approved driver is dispatchEligible.
      const activeToken = await login(email);
      const approvedOnboarding = await request('/drivers/me/onboarding', {
        token: activeToken,
      });
      expect(approvedOnboarding.status).toBe(200);
      expect(approvedOnboarding.body.data).toMatchObject({
        onboardingStatus: 'APPROVED',
        eligibility: { dispatchEligible: true },
      });

      // Replacing vehicle keeps user ACTIVE & onboardingStatus APPROVED, but sets dispatchEligible to false.
      const replaced = await request('/drivers/me/vehicle/replace', {
        method: 'POST',
        token: activeToken,
        body: {
          registrationNumber: 'MH12ONB02',
          vehicleType: 'SUV',
          manufacturer: 'Toyota',
          model: 'Innova',
          manufacturingYear: 2023,
          seatingCapacity: 6,
          fuelType: 'DIESEL',
          color: 'Silver',
        },
      });
      expect(replaced.status).toBe(201);

      const afterReplace = await request('/drivers/me/onboarding', {
        token: activeToken,
      });
      expect(afterReplace.body.data).toMatchObject({
        accountStatus: 'ACTIVE',
        onboardingStatus: 'APPROVED',
        eligibility: { dispatchEligible: false },
      });
    });

    it('rejects a submitted driver without setting verification details and blocks premature rejection', async () => {
      const { user, driverProfile } = await createDriver();

      const prematureReject = await request(
        `/admin/drivers/${driverProfile.id}/reject`,
        {
          method: 'POST',
          token: adminToken,
          body: { remarks: 'Too early' },
        },
      );
      expect(prematureReject.status).toBe(409);

      const untouchedUser = await prisma.user.findUniqueOrThrow({
        where: { id: user.id },
      });
      const untouchedProfile = await prisma.driverProfile.findUniqueOrThrow({
        where: { id: driverProfile.id },
      });
      expect(untouchedUser.status).toBe('PENDING_VERIFICATION');
      expect(untouchedProfile.onboardingStatus).toBe('PENDING_SUBMISSION');
      expect(untouchedProfile.rejectionReason).toBeNull();
      await expect(
        prisma.driverVerificationHistory.count({
          where: { driverProfileId: driverProfile.id },
        }),
      ).resolves.toBe(0);
      await expect(
        prisma.adminAuditLog.count({
          where: { targetUserId: user.id },
        }),
      ).resolves.toBe(0);

      await prisma.driverProfile.update({
        where: { id: driverProfile.id },
        data: { onboardingStatus: 'PENDING_REVIEW' },
      });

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
      expect(updatedProfile.onboardingStatus).toBe('REJECTED');
      expect(updatedProfile.rejectionReason).toBe('Verification failed');
      expect(updatedProfile.verifiedAt).toBeNull();
      expect(updatedProfile.verifiedByUserId).toBeNull();

      await expect(
        prisma.driverVerificationHistory.count({
          where: { driverProfileId: driverProfile.id, decision: 'REJECTED' },
        }),
      ).resolves.toBe(1);
      await expect(
        prisma.adminAuditLog.count({
          where: { action: 'DRIVER_REJECTED', targetUserId: user.id },
        }),
      ).resolves.toBe(1);
    });

    it('locks all onboarding mutations during PENDING_REVIEW while preserving read-only access and post-approval updates', async () => {
      const email = `lock-driver-${crypto.randomUUID()}@integration.test`;
      await request('/auth/register/driver', {
        method: 'POST',
        body: {
          name: 'Locked Driver',
          email,
          password: TEST_PASSWORD,
          phone: '9876543210',
        },
      });
      const token = await login(email);
      const profile = await prisma.driverProfile.findFirstOrThrow({
        where: { user: { email } },
      });

      await request('/drivers/me/profile', {
        method: 'PATCH',
        token,
        body: {
          address: '100 Main Road',
          city: 'Pune',
          state: 'Maharashtra',
          country: 'India',
          postalCode: '411001',
          drivingExperienceYears: 2,
          emergencyContactName: 'Emergency Contact',
          emergencyContactPhone: '9876543211',
        },
      });
      const vehicleRes = await request('/drivers/me/vehicle', {
        method: 'POST',
        token,
        body: {
          registrationNumber: 'MH12LOCK1',
          vehicleType: 'SEDAN',
          manufacturer: 'Toyota',
          model: 'Etios',
          manufacturingYear: 2022,
          seatingCapacity: 4,
          fuelType: 'DIESEL',
          color: 'White',
        },
      });
      expect(vehicleRes.status).toBe(201);
      const vehicleId = vehicleRes.body.data?.id as string;

      const pdf = Buffer.from('%PDF-1.7\nlock test doc');
      const docUploads = await Promise.all([
        requestUpload('/drivers/me/documents', token, 'DRIVING_LICENCE', pdf, 'application/pdf', '2029-12-31'),
        requestUpload('/drivers/me/documents', token, 'IDENTITY_PROOF', pdf),
        requestUpload('/drivers/me/vehicle/documents', token, 'VEHICLE_REGISTRATION', pdf),
        requestUpload('/drivers/me/vehicle/documents', token, 'VEHICLE_INSURANCE', pdf, 'application/pdf', '2029-12-31'),
        requestUpload('/drivers/me/vehicle/documents', token, 'VEHICLE_PUC', pdf, 'application/pdf', '2029-12-31'),
        requestUpload('/drivers/me/vehicle/documents', token, 'VEHICLE_FITNESS', pdf, 'application/pdf', '2029-12-31'),
        requestUpload('/drivers/me/vehicle/documents', token, 'VEHICLE_PERMIT', pdf, 'application/pdf', '2029-12-31'),
      ]);
      const docIds = docUploads.map((res) => {
        expect(res.status).toBe(201);
        return res.body.data?.id as string;
      });
      const initialDocCount = docIds.length;

      const submit = await request('/drivers/me/onboarding/submit', {
        method: 'POST',
        token,
      });
      expect(submit.status).toBe(201);

      // All 6 mutation endpoints are blocked during PENDING_REVIEW.
      const blockedProfile = await request('/drivers/me/profile', {
        method: 'PATCH',
        token,
        body: { city: 'Mumbai' },
      });
      const blockedVehicleCreate = await request('/drivers/me/vehicle', {
        method: 'POST',
        token,
        body: {
          registrationNumber: 'MH12LOCK2',
          vehicleType: 'SUV',
          manufacturer: 'Tata',
          model: 'Safari',
          manufacturingYear: 2023,
          seatingCapacity: 6,
          fuelType: 'DIESEL',
          color: 'Black',
        },
      });
      const blockedVehicleUpdate = await request('/drivers/me/vehicle', {
        method: 'PATCH',
        token,
        body: { color: 'Red' },
      });
      const blockedVehicleReplace = await request('/drivers/me/vehicle/replace', {
        method: 'POST',
        token,
        body: {
          registrationNumber: 'MH12LOCK2',
          vehicleType: 'SUV',
          manufacturer: 'Tata',
          model: 'Safari',
          manufacturingYear: 2023,
          seatingCapacity: 6,
          fuelType: 'DIESEL',
          color: 'Black',
        },
      });
      const blockedDriverDoc = await requestUpload(
        '/drivers/me/documents',
        token,
        'IDENTITY_PROOF',
        pdf,
      );
      const blockedVehicleDoc = await requestUpload(
        '/drivers/me/vehicle/documents',
        token,
        'VEHICLE_REGISTRATION',
        pdf,
      );

      for (const res of [
        blockedProfile,
        blockedVehicleCreate,
        blockedVehicleUpdate,
        blockedVehicleReplace,
        blockedDriverDoc,
        blockedVehicleDoc,
      ]) {
        expect(res.status).toBe(409);
      }

      // Read-only endpoints still succeed and database/storage state is unchanged.
      expect((await request('/drivers/me/profile', { token })).status).toBe(200);
      expect((await request('/drivers/me/onboarding', { token })).status).toBe(200);
      expect((await request('/drivers/me/vehicle', { token })).status).toBe(200);
      expect((await request('/drivers/me/vehicles/history', { token })).status).toBe(200);
      expect((await request('/drivers/me/documents', { token })).status).toBe(200);
      expect((await request('/drivers/me/vehicle/documents', { token })).status).toBe(200);

      const unchangedProfile = await prisma.driverProfile.findUniqueOrThrow({
        where: { id: profile.id },
      });
      const unchangedVehicle = await prisma.vehicle.findUniqueOrThrow({
        where: { id: vehicleId },
      });
      expect(unchangedProfile.city).toBe('Pune');
      expect(unchangedVehicle.color).toBe('White');
      expect(unchangedVehicle.registrationNumber).toBe('MH12LOCK1');
      await expect(prisma.complianceDocument.count()).resolves.toBe(initialDocCount);
      expect(storedDocuments.size).toBe(initialDocCount);

      // Admin approves bottom-up; post-approval profile update and vehicle/document replacement still work.
      for (const docId of docIds) {
        expect((await request(`/admin/documents/${docId}/approve`, { method: 'POST', token: adminToken })).status).toBe(201);
      }
      expect((await request(`/admin/vehicles/${vehicleId}/approve`, { method: 'POST', token: adminToken })).status).toBe(201);
      expect((await request(`/admin/drivers/${profile.id}/verify`, { method: 'POST', token: adminToken })).status).toBe(201);

      const activeToken = await login(email);
      const approvedProfileEdit = await request('/drivers/me/profile', {
        method: 'PATCH',
        token: activeToken,
        body: { city: 'Nagpur' },
      });
      expect(approvedProfileEdit.status).toBe(200);
      const approvedDocUpload = await requestUpload(
        '/drivers/me/documents',
        activeToken,
        'IDENTITY_PROOF',
        pdf,
      );
      expect(approvedDocUpload.status).toBe(201);
    });

    it('serializes concurrent submission against profile, vehicle, and document mutations without state or storage leaks', async () => {
      const email = `race-driver-${crypto.randomUUID()}@integration.test`;
      await request('/auth/register/driver', {
        method: 'POST',
        body: {
          name: 'Race Driver',
          email,
          password: TEST_PASSWORD,
          phone: '9876543210',
        },
      });
      const token = await login(email);
      const profile = await prisma.driverProfile.findFirstOrThrow({
        where: { user: { email } },
      });

      await request('/drivers/me/profile', {
        method: 'PATCH',
        token,
        body: {
          address: 'Initial Address',
          city: 'Pune',
          state: 'Maharashtra',
          country: 'India',
          postalCode: '411001',
          drivingExperienceYears: 1,
          emergencyContactName: 'Emergency Contact',
          emergencyContactPhone: '9876543211',
        },
      });
      await request('/drivers/me/vehicle', {
        method: 'POST',
        token,
        body: {
          registrationNumber: 'MH12RACE1',
          vehicleType: 'SEDAN',
          manufacturer: 'Toyota',
          model: 'Etios',
          manufacturingYear: 2022,
          seatingCapacity: 4,
          fuelType: 'DIESEL',
          color: 'White',
        },
      });

      const pdf = Buffer.from('%PDF-1.7\nrace test doc');
      await Promise.all([
        requestUpload('/drivers/me/documents', token, 'DRIVING_LICENCE', pdf, 'application/pdf', '2029-12-31'),
        requestUpload('/drivers/me/documents', token, 'IDENTITY_PROOF', pdf),
        requestUpload('/drivers/me/vehicle/documents', token, 'VEHICLE_REGISTRATION', pdf),
        requestUpload('/drivers/me/vehicle/documents', token, 'VEHICLE_INSURANCE', pdf, 'application/pdf', '2029-12-31'),
        requestUpload('/drivers/me/vehicle/documents', token, 'VEHICLE_PUC', pdf, 'application/pdf', '2029-12-31'),
        requestUpload('/drivers/me/vehicle/documents', token, 'VEHICLE_FITNESS', pdf, 'application/pdf', '2029-12-31'),
        requestUpload('/drivers/me/vehicle/documents', token, 'VEHICLE_PERMIT', pdf, 'application/pdf', '2029-12-31'),
      ]);

      // Race submission simultaneously against profile patch, vehicle patch, and driver/vehicle doc uploads.
      const [submitRes, profileRace, vehicleRace, driverDocRace, vehicleDocRace] =
        await Promise.all([
          request('/drivers/me/onboarding/submit', { method: 'POST', token }),
          request('/drivers/me/profile', {
            method: 'PATCH',
            token,
            body: { city: 'Delhi' },
          }),
          request('/drivers/me/vehicle', {
            method: 'PATCH',
            token,
            body: { color: 'Silver' },
          }),
          requestUpload('/drivers/me/documents', token, 'ADDRESS_PROOF', pdf),
          requestUpload('/drivers/me/vehicle/documents', token, 'VEHICLE_REGISTRATION', pdf),
        ]);

      expect(submitRes.status).toBe(201);

      const finalProfile = await prisma.driverProfile.findUniqueOrThrow({
        where: { id: profile.id },
      });
      const finalVehicle = await prisma.vehicle.findFirstOrThrow({
        where: { driverProfileId: profile.id, status: 'CURRENT' },
      });
      const committedDocCount = await prisma.complianceDocument.count();

      expect(finalProfile.onboardingStatus).toBe('PENDING_REVIEW');

      // Profile, vehicle, and document outcomes match exact HTTP results with zero orphaned storage objects.
      if (profileRace.status === 200) {
        expect(finalProfile.city).toBe('Delhi');
      } else {
        expect(profileRace.status).toBe(409);
        expect(finalProfile.city).toBe('Pune');
      }

      if (vehicleRace.status === 200) {
        expect(finalVehicle.color).toBe('Silver');
      } else {
        expect(vehicleRace.status).toBe(409);
        expect(finalVehicle.color).toBe('White');
      }

      const extraCommittedDocs =
        (driverDocRace.status === 201 ? 1 : 0) +
        (vehicleDocRace.status === 201 ? 1 : 0);
      if (driverDocRace.status !== 201) expect(driverDocRace.status).toBe(409);
      if (vehicleDocRace.status !== 201) expect(vehicleDocRace.status).toBe(409);

      expect(committedDocCount).toBe(7 + extraCommittedDocs);
      expect(storedDocuments.size).toBe(committedDocCount);

      // Post-submission mutations are strictly 409.
      expect(
        (await request('/drivers/me/profile', { method: 'PATCH', token, body: { city: 'Goa' } })).status,
      ).toBe(409);
    });
  });

  describe('Operational profiles, vehicles, and compliance', () => {
    it('lets a company manage its profile and lets Super Admin inspect it', async () => {
      const { company, user } = await createCompany('ACTIVE');
      const token = await login(user.email);

      const update = await request('/companies/me/profile', {
        method: 'PATCH',
        token,
        body: {
          displayName: 'Northstar Travel',
          city: 'Pune',
          taxRegistrationNumber: 'tax-001',
        },
      });
      expect(update.status).toBe(200);
      expect(update.body.data).toMatchObject({
        id: company.id,
        displayName: 'Northstar Travel',
        city: 'Pune',
        taxRegistrationNumber: 'TAX-001',
      });

      const adminView = await request(
        `/admin/companies/${company.id}/profile`,
        { token: adminToken },
      );
      expect(adminView.status).toBe(200);
      expect(adminView.body.data).toMatchObject({
        id: company.id,
        legalName: company.name,
        user: { email: user.email, status: 'ACTIVE' },
      });
    });

    it('updates only the authenticated driver profile and enforces a single current vehicle', async () => {
      const { user, driverProfile } = await createDriver('ACTIVE');
      const other = await createDriver('ACTIVE');
      const token = await login(user.email);

      const profileUpdate = await request('/drivers/me/profile', {
        method: 'PATCH',
        token,
        body: { city: 'Pune', languages: [' English ', 'Hindi'] },
      });

      expect(profileUpdate.status).toBe(200);
      expect(profileUpdate.body.data).toMatchObject({
        id: driverProfile.id,
        city: 'Pune',
        languages: ['English', 'Hindi'],
      });
      expect(
        await prisma.driverProfile.findUniqueOrThrow({
          where: { id: other.driverProfile.id },
          select: { city: true },
        }),
      ).toEqual({ city: null });

      const vehiclePayload = {
        registrationNumber: 'TEST-1234',
        vehicleType: 'SEDAN',
        manufacturer: 'Test manufacturer',
        model: 'Test model',
        manufacturingYear: 2022,
        seatingCapacity: 4,
        fuelType: 'PETROL',
        color: 'White',
      };
      const registrations = await Promise.all([
        request('/drivers/me/vehicle', {
          method: 'POST',
          token,
          body: vehiclePayload,
        }),
        request('/drivers/me/vehicle', {
          method: 'POST',
          token,
          body: { ...vehiclePayload, registrationNumber: 'TEST-5678' },
        }),
      ]);

      expect(registrations.map(({ status }) => status).sort()).toEqual([201, 409]);
      expect(
        await prisma.vehicle.count({
          where: { driverProfileId: driverProfile.id, status: 'CURRENT' },
        }),
      ).toBe(1);

      const originalVehicle = await prisma.vehicle.findFirstOrThrow({
        where: { driverProfileId: driverProfile.id, status: 'CURRENT' },
      });
      const replacement = await request('/drivers/me/vehicle/replace', {
        method: 'POST',
        token,
        body: { ...vehiclePayload, registrationNumber: 'TEST-REPLACEMENT' },
      });
      expect(replacement.status).toBe(201);
      expect(
        await prisma.vehicle.findUniqueOrThrow({
          where: { id: originalVehicle.id },
          select: { status: true },
        }),
      ).toEqual({ status: 'REPLACED' });
      expect(
        await prisma.vehicle.count({
          where: { driverProfileId: driverProfile.id, status: 'CURRENT' },
        }),
      ).toBe(1);
    });

    it('lets Super Admin review a vehicle and persists its review and audit history', async () => {
      const { user, driverProfile } = await createDriver('ACTIVE');
      const vehicle = await createVehicle(driverProfile.id, 'ADMIN-1234');
      const future = new Date(Date.now() + 86_400_000 * 180);
      await prisma.complianceDocument.createMany({
        data: [
          {
            vehicleId: vehicle.id,
            documentType: 'VEHICLE_REGISTRATION',
            status: 'APPROVED',
            storageKey: crypto.randomUUID(),
            mimeType: 'application/pdf',
            sizeBytes: 100,
          },
          {
            vehicleId: vehicle.id,
            documentType: 'VEHICLE_INSURANCE',
            status: 'APPROVED',
            storageKey: crypto.randomUUID(),
            mimeType: 'application/pdf',
            sizeBytes: 100,
            expiresAt: future,
          },
          {
            vehicleId: vehicle.id,
            documentType: 'VEHICLE_PUC',
            status: 'APPROVED',
            storageKey: crypto.randomUUID(),
            mimeType: 'application/pdf',
            sizeBytes: 100,
            expiresAt: future,
          },
          {
            vehicleId: vehicle.id,
            documentType: 'VEHICLE_FITNESS',
            status: 'APPROVED',
            storageKey: crypto.randomUUID(),
            mimeType: 'application/pdf',
            sizeBytes: 100,
            expiresAt: future,
          },
          {
            vehicleId: vehicle.id,
            documentType: 'VEHICLE_PERMIT',
            status: 'APPROVED',
            storageKey: crypto.randomUUID(),
            mimeType: 'application/pdf',
            sizeBytes: 100,
            expiresAt: future,
          },
        ],
      });
      const result = await request(`/admin/vehicles/${vehicle.id}/approve`, {
        method: 'POST',
        token: adminToken,
      });

      expect(result.status).toBe(201);
      expect(result.body.data).toMatchObject({
        id: vehicle.id,
        verificationStatus: 'APPROVED',
      });
      await expect(
        prisma.vehicleReviewHistory.count({
          where: { vehicleId: vehicle.id, reviewerUserId: adminUserId },
        }),
      ).resolves.toBe(1);
      await expect(
        prisma.adminAuditLog.count({
          where: {
            action: 'VEHICLE_APPROVED',
            targetUserId: user.id,
          },
        }),
      ).resolves.toBe(1);
    });

    it('validates uploaded document content, protects ownership, and audits admin review', async () => {
      const { user: owner } = await createDriver('ACTIVE');
      const { user: other } = await createDriver('ACTIVE');
      const ownerToken = await login(owner.email);
      const otherToken = await login(other.email);
      const pdf = Buffer.from('%PDF-1.7\ncompliance test content');

      const invalid = await requestUpload(
        '/drivers/me/documents',
        ownerToken,
        'IDENTITY_PROOF',
        Buffer.from('not a PDF'),
      );
      expect(invalid.status).toBe(400);

      const uploaded = await requestUpload(
        '/drivers/me/documents',
        ownerToken,
        'IDENTITY_PROOF',
        pdf,
      );
      expect(uploaded.status).toBe(201);
      const documentId = uploaded.body.data?.id as string;
      expect(uploaded.body.data).not.toHaveProperty('storageKey');

      const denied = await requestContent(
        `/drivers/me/documents/${documentId}/content`,
        otherToken,
      );
      expect(denied.status).toBe(404);

      const approved = await request(
        `/admin/documents/${documentId}/approve`,
        { method: 'POST', token: adminToken },
      );
      expect(approved.status).toBe(201);
      expect(approved.body.data).toMatchObject({
        id: documentId,
        status: 'APPROVED',
      });

      const content = await requestContent(
        `/admin/documents/${documentId}/content`,
        adminToken,
      );
      expect(content.status).toBe(200);
      expect(Buffer.from(await content.arrayBuffer())).toEqual(pdf);
      await expect(
        prisma.complianceDocumentReview.count({
          where: { documentId, reviewerUserId: adminUserId },
        }),
      ).resolves.toBe(1);
      await expect(
        prisma.adminAuditLog.count({
          where: {
            action: 'DRIVER_DOCUMENT_APPROVED',
            targetUserId: owner.id,
          },
        }),
      ).resolves.toBe(1);
    });

    it('records document replacement and rejects expired documents with review history', async () => {
      const { user } = await createDriver('ACTIVE');
      const token = await login(user.email);
      const pdf = Buffer.from('%PDF-1.7\ncompliance test content');
      const first = await requestUpload(
        '/drivers/me/documents',
        token,
        'IDENTITY_PROOF',
        pdf,
      );
      const firstId = first.body.data?.id as string;
      const second = await requestUpload(
        '/drivers/me/documents',
        token,
        'IDENTITY_PROOF',
        pdf,
      );
      const secondId = second.body.data?.id as string;

      expect(second.status).toBe(201);
      expect(second.body.data).toMatchObject({
        id: secondId,
        replacesDocumentId: firstId,
      });
      expect(
        await prisma.complianceDocument.findUniqueOrThrow({
          where: { id: firstId },
          select: { status: true },
        }),
      ).toEqual({ status: 'REPLACED' });

      const expired = await requestUpload(
        '/drivers/me/documents',
        token,
        'DRIVING_LICENCE',
        pdf,
        'application/pdf',
        '2020-01-01',
      );
      const expiredId = expired.body.data?.id as string;
      const approval = await request(
        `/admin/documents/${expiredId}/approve`,
        { method: 'POST', token: adminToken },
      );
      expect(approval.status).toBe(409);

      const rejection = await request(
        `/admin/documents/${expiredId}/reject`,
        {
          method: 'POST',
          token: adminToken,
          body: { reason: 'Expired license document' },
        },
      );
      expect(rejection.status).toBe(201);
      expect(rejection.body.data).toMatchObject({
        id: expiredId,
        status: 'REJECTED',
        rejectionReason: 'Expired license document',
      });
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
      expect(result.body.meta).toMatchObject({
        pagination: {
          page: 1,
          limit: 10,
          total: 1,
          totalPages: 1,
        },
      });
    });
  });
});