import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { NotFoundException } from '@nestjs/common';
import {
  ComplianceDocumentType,
  DriverOnboardingStatus,
  UserStatus,
  VehicleType,
  VehicleVerificationStatus,
} from '../generated/prisma/enums.js';
import type { PrismaService } from '../prisma/prisma.service.js';
import { OnboardingEligibilityService } from './onboarding-eligibility.service.js';

describe('OnboardingEligibilityService', () => {
  const asyncMock = () => jest.fn<(...args: unknown[]) => Promise<unknown>>();
  const prisma = {
    driverProfile: { findUnique: asyncMock() },
    vehicle: { findUnique: asyncMock() },
  };
  let service: OnboardingEligibilityService;

  const futureDate = new Date(Date.now() + 86_400_000 * 90);
  const pastDate = new Date(Date.now() - 86_400_000);

  function completeProfile(overrides: Record<string, unknown> = {}) {
    return {
      id: 'driver-1',
      userId: 'user-1',
      name: 'Alex Driver',
      phone: '+919876543210',
      address: '100 Main Road',
      city: 'Pune',
      state: 'Maharashtra',
      country: 'India',
      postalCode: '411001',
      drivingExperienceYears: 0,
      emergencyContactName: 'Sam Contact',
      emergencyContactPhone: '+919876543211',
      onboardingStatus: DriverOnboardingStatus.PENDING_REVIEW,
      user: { status: UserStatus.PENDING_VERIFICATION },
      documents: [
        {
          id: 'doc-dl',
          documentType: ComplianceDocumentType.DRIVING_LICENCE,
          status: 'APPROVED',
          expiresAt: futureDate,
          rejectionReason: null,
        },
        {
          id: 'doc-id',
          documentType: ComplianceDocumentType.IDENTITY_PROOF,
          status: 'APPROVED',
          expiresAt: null,
          rejectionReason: null,
        },
      ],
      vehicles: [
        {
          id: 'veh-1',
          registrationNumber: 'MH12AB1234',
          vehicleType: VehicleType.SEDAN,
          verificationStatus: VehicleVerificationStatus.APPROVED,
          rejectionReason: null,
          documents: [
            {
              id: 'doc-rc',
              documentType: ComplianceDocumentType.VEHICLE_REGISTRATION,
              status: 'APPROVED',
              expiresAt: null,
              rejectionReason: null,
            },
            {
              id: 'doc-ins',
              documentType: ComplianceDocumentType.VEHICLE_INSURANCE,
              status: 'APPROVED',
              expiresAt: futureDate,
              rejectionReason: null,
            },
            {
              id: 'doc-puc',
              documentType: ComplianceDocumentType.VEHICLE_PUC,
              status: 'APPROVED',
              expiresAt: futureDate,
              rejectionReason: null,
            },
            {
              id: 'doc-fit',
              documentType: ComplianceDocumentType.VEHICLE_FITNESS,
              status: 'APPROVED',
              expiresAt: futureDate,
              rejectionReason: null,
            },
            {
              id: 'doc-per',
              documentType: ComplianceDocumentType.VEHICLE_PERMIT,
              status: 'APPROVED',
              expiresAt: futureDate,
              rejectionReason: null,
            },
          ],
        },
      ],
      ...overrides,
    };
  }

  beforeEach(() => {
    jest.resetAllMocks();
    service = new OnboardingEligibilityService(
      prisma as unknown as PrismaService,
    );
  });

  it('throws NotFoundException when driver profile does not exist', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue(null);
    await expect(service.evaluateDriverByProfileId('missing')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('marks a complete, approved profile (including 0 years experience) as ready for driver approval', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue(completeProfile());

    const report = await service.evaluateDriverByProfileId('driver-1');

    expect(report.profileComplete).toBe(true);
    expect(report.missingProfileFields).toEqual([]);
    expect(report.canSubmitOnboarding).toBe(true);
    expect(report.canApproveVehicle).toBe(true);
    expect(report.canApproveDriverOnboarding).toBe(true);
    expect(report.approvalBlockers).toEqual([]);
    // Still not dispatch eligible until account is ACTIVE and onboarding is APPROVED
    expect(report.dispatchEligible).toBe(false);
  });

  it('marks an ACTIVE + APPROVED driver with valid docs and vehicle as dispatchEligible', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue(
      completeProfile({
        onboardingStatus: DriverOnboardingStatus.APPROVED,
        user: { status: UserStatus.ACTIVE },
      }),
    );

    const report = await service.evaluateDriverByProfileId('driver-1');

    expect(report.dispatchEligible).toBe(true);
    expect(report.dispatchBlockers).toEqual([]);
  });

  it('drops dispatchEligible to false if an approved driver has a pending replacement vehicle or expired mandatory doc', async () => {
    const base = completeProfile({
      onboardingStatus: DriverOnboardingStatus.APPROVED,
      user: { status: UserStatus.ACTIVE },
    });
    base.vehicles[0].verificationStatus = VehicleVerificationStatus.PENDING;
    base.documents[0].expiresAt = pastDate;
    prisma.driverProfile.findUnique.mockResolvedValue(base);

    const report = await service.evaluateDriverByProfileId('driver-1');

    expect(report.dispatchEligible).toBe(false);
    expect(report.dispatchBlockers).toEqual(
      expect.arrayContaining([
        'Driving licence has expired',
        'Current vehicle (MH12AB1234) must be approved',
      ]),
    );
  });

  it('blocks submission and approval when mandatory profile fields or documents are missing or rejected', async () => {
    const base = completeProfile({
      address: null,
      drivingExperienceYears: null,
      emergencyContactName: '   ',
      documents: [
        {
          id: 'doc-dl',
          documentType: ComplianceDocumentType.DRIVING_LICENCE,
          status: 'REJECTED',
          expiresAt: futureDate,
          rejectionReason: 'Blurry photo',
        },
      ],
      vehicles: [],
    });
    prisma.driverProfile.findUnique.mockResolvedValue(base);

    const report = await service.evaluateDriverByProfileId('driver-1');

    expect(report.profileComplete).toBe(false);
    expect(report.missingProfileFields).toEqual([
      'address',
      'drivingExperienceYears',
      'emergencyContactName',
    ]);
    expect(report.canSubmitOnboarding).toBe(false);
    expect(report.canApproveDriverOnboarding).toBe(false);
    expect(report.submissionBlockers).toEqual(
      expect.arrayContaining([
        'Resubmit rejected document: Driving licence',
        'Upload required document: Identity proof',
        'Register a current vehicle',
      ]),
    );
  });

  it('evaluates vehicle approval eligibility strictly against all 5 mandatory vehicle documents', async () => {
    prisma.vehicle.findUnique.mockResolvedValue({
      id: 'veh-1',
      registrationNumber: 'MH12AB1234',
      vehicleType: VehicleType.SEDAN,
      status: 'CURRENT',
      verificationStatus: 'PENDING',
      rejectionReason: null,
      driver: { country: 'India' },
      documents: [
        {
          id: 'doc-rc',
          documentType: ComplianceDocumentType.VEHICLE_REGISTRATION,
          status: 'APPROVED',
          expiresAt: null,
          rejectionReason: null,
        },
        {
          id: 'doc-ins',
          documentType: ComplianceDocumentType.VEHICLE_INSURANCE,
          status: 'PENDING',
          expiresAt: futureDate,
          rejectionReason: null,
        },
      ],
    });

    const vehicleReport = await service.evaluateVehicleById('veh-1');

    expect(vehicleReport.canApproveVehicle).toBe(false);
    expect(vehicleReport.vehicleApprovalBlockers).toEqual(
      expect.arrayContaining([
        'Vehicle insurance is pending admin approval',
        'Pollution Under Control (PUC) has not been uploaded',
        'Vehicle fitness certificate has not been uploaded',
        'Commercial vehicle permit has not been uploaded',
      ]),
    );
  });
});
