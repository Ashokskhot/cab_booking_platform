import 'reflect-metadata';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from '@jest/globals';
import { Test } from '@nestjs/testing';
import { ValidationPipe, type INestApplication } from '@nestjs/common';
import { hash } from 'argon2';
import { AppModule } from '../app.module.js';
import { ComplianceAdminService } from '../admin/compliance-admin.service.js';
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

  it('allows replacing only individually REJECTED documents during PENDING_REVIEW while preserving history, status, and profile/vehicle locks', async () => {
    const admin = await prisma.user.create({
      data: {
        email: `admin-${crypto.randomUUID()}@integration.test`,
        passwordHash: await hash(password),
        role: 'SUPER_ADMIN',
        status: 'ACTIVE',
      },
    });
    const driver = await createDriver();
    const otherDriver = await createDriver();

    await prisma.driverProfile.update({
      where: { id: driver.profile.id },
      data: { onboardingStatus: 'PENDING_REVIEW' },
    });
    const vehicle = await prisma.vehicle.create({
      data: {
        driverProfileId: driver.profile.id,
        registrationNumber: 'MH12ZZ9999',
        vehicleType: 'SEDAN',
        manufacturer: 'Toyota',
        model: 'Etios',
        manufacturingYear: 2023,
        seatingCapacity: 4,
        fuelType: 'DIESEL',
        color: 'White',
        status: 'CURRENT',
        verificationStatus: 'PENDING',
      },
    });

    const token = await login(driver.user.email);
    const otherToken = await login(otherDriver.user.email);
    const pdf = Buffer.from('%PDF-1.7\nintegration document');

    const approvedDoc = await prisma.complianceDocument.create({
      data: {
        driverProfileId: driver.profile.id,
        vehicleId: null,
        documentType: 'IDENTITY_PROOF',
        status: 'PENDING',
        storageKey: crypto.randomUUID(),
        mimeType: 'application/pdf',
        sizeBytes: pdf.length,
      },
    });
    const rejectedDriverDoc = await prisma.complianceDocument.create({
      data: {
        driverProfileId: driver.profile.id,
        vehicleId: null,
        documentType: 'DRIVING_LICENCE',
        status: 'PENDING',
        storageKey: crypto.randomUUID(),
        mimeType: 'application/pdf',
        sizeBytes: pdf.length,
        expiresAt: new Date('2030-01-01T00:00:00.000Z'),
      },
    });
    const pendingVehicleDoc = await prisma.complianceDocument.create({
      data: {
        driverProfileId: null,
        vehicleId: vehicle.id,
        documentType: 'VEHICLE_REGISTRATION',
        status: 'PENDING',
        storageKey: crypto.randomUUID(),
        mimeType: 'application/pdf',
        sizeBytes: pdf.length,
      },
    });
    const rejectedVehicleDoc = await prisma.complianceDocument.create({
      data: {
        driverProfileId: null,
        vehicleId: vehicle.id,
        documentType: 'VEHICLE_INSURANCE',
        status: 'PENDING',
        storageKey: crypto.randomUUID(),
        mimeType: 'application/pdf',
        sizeBytes: pdf.length,
        expiresAt: new Date('2030-01-01T00:00:00.000Z'),
      },
    });

    const complianceAdmin = app.get(ComplianceAdminService);
    await complianceAdmin.approveDocument(approvedDoc.id, admin.id);
    await complianceAdmin.rejectDocument(rejectedDriverDoc.id, admin.id, 'Licence photo unreadable');
    await complianceAdmin.rejectDocument(rejectedVehicleDoc.id, admin.id, 'Insurance policy cropped');

    // Approved and pending documents cannot be replaced during PENDING_REVIEW.
    const approvedReplaceAttempt = await requestUpload('/drivers/me/documents', token, 'IDENTITY_PROOF', pdf);
    expect(approvedReplaceAttempt.status).toBe(409);

    const pendingVehicleReplaceAttempt = await requestUpload(
      '/drivers/me/vehicle/documents',
      token,
      'VEHICLE_REGISTRATION',
      pdf,
    );
    expect(pendingVehicleReplaceAttempt.status).toBe(409);

    // Driver cannot trigger replacement of driver's rejected document as another driver.
    await prisma.driverProfile.update({
      where: { id: otherDriver.profile.id },
      data: { onboardingStatus: 'PENDING_REVIEW' },
    });
    const crossDriverForm = new FormData();
    crossDriverForm.append('documentType', 'DRIVING_LICENCE');
    crossDriverForm.append('expiresAt', '2030-06-30');
    crossDriverForm.append('file', new Blob([pdf], { type: 'application/pdf' }), 'other.pdf');
    const crossDriverRes = await fetch(`${baseUrl}${prefix}/drivers/me/documents`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${otherToken}` },
      body: crossDriverForm,
    });
    expect(crossDriverRes.status).toBe(409);
    expect(
      await prisma.complianceDocument.findUniqueOrThrow({
        where: { id: rejectedDriverDoc.id },
        select: { status: true },
      }),
    ).toEqual({ status: 'REJECTED' });

    // Driver CAN replace their own REJECTED driver document (with expiry preserved) during PENDING_REVIEW.
    const form = new FormData();
    form.append('documentType', 'DRIVING_LICENCE');
    form.append('expiresAt', '2030-06-30');
    form.append('file', new Blob([pdf], { type: 'application/pdf' }), 'dl-fixed.pdf');
    const driverReplaceRes = await fetch(`${baseUrl}${prefix}/drivers/me/documents`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    const driverReplaceBody = await driverReplaceRes.json() as { data?: Record<string, unknown> };
    expect(driverReplaceRes.status).toBe(201);
    expect(driverReplaceBody.data).toMatchObject({
      documentType: 'DRIVING_LICENCE',
      status: 'PENDING',
      replacesDocumentId: rejectedDriverDoc.id,
    });

    // Driver CAN replace their own REJECTED vehicle document during PENDING_REVIEW.
    const vehicleForm = new FormData();
    vehicleForm.append('documentType', 'VEHICLE_INSURANCE');
    vehicleForm.append('expiresAt', '2030-06-30');
    vehicleForm.append('file', new Blob([pdf], { type: 'application/pdf' }), 'ins-fixed.pdf');
    const vehicleReplaceRes = await fetch(`${baseUrl}${prefix}/drivers/me/vehicle/documents`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: vehicleForm,
    });
    expect(vehicleReplaceRes.status).toBe(201);

    // Second upload for the now-PENDING replacement is blocked (back to read-only PENDING).
    const repeatRes = await fetch(`${baseUrl}${prefix}/drivers/me/documents`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
      body: form,
    });
    expect(repeatRes.status).toBe(409);

    // Historical rejected document, review history, and PENDING_REVIEW status remain intact.
    const preservedRejected = await prisma.complianceDocument.findUniqueOrThrow({
      where: { id: rejectedDriverDoc.id },
      include: { reviews: true },
    });
    expect(preservedRejected.status).toBe('REPLACED');
    expect(preservedRejected.rejectionReason).toBe('Licence photo unreadable');
    expect(preservedRejected.reviews).toHaveLength(1);
    expect(preservedRejected.reviews[0]?.reason).toBe('Licence photo unreadable');

    const refreshedProfile = await prisma.driverProfile.findUniqueOrThrow({
      where: { id: driver.profile.id },
      select: { onboardingStatus: true },
    });
    expect(refreshedProfile.onboardingStatus).toBe('PENDING_REVIEW');

    const untouchedPendingVehicleDoc = await prisma.complianceDocument.findUniqueOrThrow({
      where: { id: pendingVehicleDoc.id },
      select: { status: true },
    });
    expect(untouchedPendingVehicleDoc.status).toBe('PENDING');

    // Profile and vehicle mutations remain locked during PENDING_REVIEW.
    const profilePatchRes = await fetch(`${baseUrl}${prefix}/drivers/me/profile`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ city: 'Mumbai' }),
    });
    expect(profilePatchRes.status).toBe(409);

    const vehiclePatchRes = await fetch(`${baseUrl}${prefix}/drivers/me/vehicle`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ color: 'Black' }),
    });
    expect(vehiclePatchRes.status).toBe(409);

    const vehicleReplaceMutRes = await fetch(`${baseUrl}${prefix}/drivers/me/vehicle/replace`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        registrationNumber: 'MH12XX0001',
        vehicleType: 'SEDAN',
        manufacturer: 'Honda',
        model: 'City',
        manufacturingYear: 2024,
        seatingCapacity: 4,
        fuelType: 'PETROL',
        color: 'Silver',
      }),
    });
    expect(vehicleReplaceMutRes.status).toBe(409);
  });

  it('completes end-to-end individual document replacement with admin reject/re-replace/approve through vehicle approval, driver approval, and dispatch eligibility', async () => {
    const admin = await prisma.user.create({
      data: {
        email: `admin-${crypto.randomUUID()}@integration.test`,
        passwordHash: await hash(password),
        role: 'SUPER_ADMIN',
        status: 'ACTIVE',
      },
    });
    const driverEmail = `e2e-driver-${crypto.randomUUID()}@integration.test`;
    const regRes = await fetch(`${baseUrl}${prefix}/auth/register/driver`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'E2E Driver',
        email: driverEmail,
        password,
        phone: '9876543210',
      }),
    });
    expect(regRes.status).toBe(201);

    const driverToken = await login(driverEmail);
    const adminToken = await login(admin.email);
    const pdf = Buffer.from('%PDF-1.7\nintegration e2e document');

    const profileRes = await fetch(`${baseUrl}${prefix}/drivers/me/profile`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${driverToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        address: '42 Station Road',
        city: 'Pune',
        state: 'Maharashtra',
        country: 'India',
        postalCode: '411001',
        drivingExperienceYears: 3,
        emergencyContactName: 'Emergency Contact',
        emergencyContactPhone: '9876543211',
      }),
    });
    expect(profileRes.status).toBe(200);
    const profileBody = (await profileRes.json()) as { data: { id: string } };
    const driverProfileId = profileBody.data.id;

    const vehicleRes = await fetch(`${baseUrl}${prefix}/drivers/me/vehicle`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${driverToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        registrationNumber: 'MH12E2E01',
        vehicleType: 'SEDAN',
        manufacturer: 'Toyota',
        model: 'Etios',
        manufacturingYear: 2023,
        seatingCapacity: 4,
        fuelType: 'PETROL',
        color: 'White',
      }),
    });
    expect(vehicleRes.status).toBe(201);
    const vehicleBody = (await vehicleRes.json()) as { data: { id: string } };
    const vehicleId = vehicleBody.data.id;

    const uploadWithExpiry = async (
      path: string,
      documentType: string,
      expiresAt?: string,
    ) => {
      const form = new FormData();
      form.append('documentType', documentType);
      if (expiresAt) {
        form.append('expiresAt', expiresAt);
      }
      form.append('file', new Blob([pdf], { type: 'application/pdf' }), `${documentType.toLowerCase()}.pdf`);
      const response = await fetch(`${baseUrl}${prefix}${path}`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${driverToken}` },
        body: form,
      });
      return {
        status: response.status,
        body: (await response.json()) as { data: { id: string; status: string; replacesDocumentId?: string | null } },
      };
    };

    const dl1 = await uploadWithExpiry('/drivers/me/documents', 'DRIVING_LICENCE', '2030-12-31');
    const id1 = await uploadWithExpiry('/drivers/me/documents', 'IDENTITY_PROOF');
    const rc1 = await uploadWithExpiry('/drivers/me/vehicle/documents', 'VEHICLE_REGISTRATION');
    const ins1 = await uploadWithExpiry('/drivers/me/vehicle/documents', 'VEHICLE_INSURANCE', '2030-12-31');
    const puc1 = await uploadWithExpiry('/drivers/me/vehicle/documents', 'VEHICLE_PUC', '2030-12-31');
    const fit1 = await uploadWithExpiry('/drivers/me/vehicle/documents', 'VEHICLE_FITNESS', '2030-12-31');
    const per1 = await uploadWithExpiry('/drivers/me/vehicle/documents', 'VEHICLE_PERMIT', '2030-12-31');

    for (const upload of [dl1, id1, rc1, ins1, puc1, fit1, per1]) {
      expect(upload.status).toBe(201);
    }

    const submitRes = await fetch(`${baseUrl}${prefix}/drivers/me/onboarding/submit`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${driverToken}` },
    });
    expect(submitRes.status).toBe(201);

    // Admin approves initial valid docs and rejects 1 personal (DRIVING_LICENCE) and 1 vehicle (VEHICLE_INSURANCE) doc.
    for (const doc of [id1, rc1, puc1, fit1, per1]) {
      const approveRes = await fetch(`${baseUrl}${prefix}/admin/documents/${doc.body.data.id}/approve`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      expect(approveRes.status).toBe(201);
    }

    const rejectDl = await fetch(`${baseUrl}${prefix}/admin/documents/${dl1.body.data.id}/reject`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Front edge cut off' }),
    });
    expect(rejectDl.status).toBe(201);

    const rejectIns = await fetch(`${baseUrl}${prefix}/admin/documents/${ins1.body.data.id}/reject`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Policy number blurry' }),
    });
    expect(rejectIns.status).toBe(201);

    // Overall onboarding remains PENDING_REVIEW while driver replaces rejected documents.
    const dl2 = await uploadWithExpiry('/drivers/me/documents', 'DRIVING_LICENCE', '2031-06-30');
    const ins2 = await uploadWithExpiry('/drivers/me/vehicle/documents', 'VEHICLE_INSURANCE', '2031-06-30');
    expect(dl2.status).toBe(201);
    expect(dl2.body.data.replacesDocumentId).toBe(dl1.body.data.id);
    expect(ins2.status).toBe(201);
    expect(ins2.body.data.replacesDocumentId).toBe(ins1.body.data.id);

    // Admin rejects the insurance replacement and driver replaces it a second time.
    const rejectIns2 = await fetch(`${baseUrl}${prefix}/admin/documents/${ins2.body.data.id}/reject`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Wrong year page uploaded' }),
    });
    expect(rejectIns2.status).toBe(201);

    const ins3 = await uploadWithExpiry('/drivers/me/vehicle/documents', 'VEHICLE_INSURANCE', '2031-12-31');
    expect(ins3.status).toBe(201);
    expect(ins3.body.data.replacesDocumentId).toBe(ins2.body.data.id);

    // Vehicle approval must still be blocked until replacement documents are approved.
    const prematureVehicleApprove = await fetch(`${baseUrl}${prefix}/admin/vehicles/${vehicleId}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(prematureVehicleApprove.status).toBe(409);

    // Admin approves both latest replacements.
    const approveDl2 = await fetch(`${baseUrl}${prefix}/admin/documents/${dl2.body.data.id}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    const approveIns3 = await fetch(`${baseUrl}${prefix}/admin/documents/${ins3.body.data.id}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(approveDl2.status).toBe(201);
    expect(approveIns3.status).toBe(201);

    // Admin approves vehicle, then approves driver onboarding.
    const vehicleApprove = await fetch(`${baseUrl}${prefix}/admin/vehicles/${vehicleId}/approve`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(vehicleApprove.status).toBe(201);

    const driverApprove = await fetch(`${baseUrl}${prefix}/admin/drivers/${driverProfileId}/verify`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(driverApprove.status).toBe(201);

    // Verify replacement lineage & review history in admin endpoint + final dispatch eligibility.
    const adminIns3Res = await fetch(`${baseUrl}${prefix}/admin/documents/${ins3.body.data.id}`, {
      headers: { Authorization: `Bearer ${adminToken}` },
    });
    expect(adminIns3Res.status).toBe(200);
    const adminIns3Body = (await adminIns3Res.json()) as {
      data: {
        status: string;
        replacesDocumentId: string;
        replaces?: { id: string; status: string; rejectionReason: string };
      };
    };
    expect(adminIns3Body.data).toMatchObject({
      status: 'APPROVED',
      replacesDocumentId: ins2.body.data.id,
      replaces: {
        id: ins2.body.data.id,
        status: 'REPLACED',
        rejectionReason: 'Wrong year page uploaded',
      },
    });

    const activeToken = await login(driverEmail);
    const onboardingRes = await fetch(`${baseUrl}${prefix}/drivers/me/onboarding`, {
      headers: { Authorization: `Bearer ${activeToken}` },
    });
    expect(onboardingRes.status).toBe(200);
    expect(await onboardingRes.json()).toMatchObject({
      data: {
        accountStatus: 'ACTIVE',
        onboardingStatus: 'APPROVED',
        eligibility: {
          dispatchEligible: true,
          dispatchBlockers: [],
        },
      },
    });
  });
});
