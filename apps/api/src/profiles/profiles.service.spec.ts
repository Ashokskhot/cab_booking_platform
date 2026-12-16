import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { OnboardingEligibilityService } from './onboarding-eligibility.service.js';
import { ProfileService } from './profile.service.js';

describe('ProfileService', () => {
  const asyncMock = () => jest.fn<(...args: unknown[]) => Promise<unknown>>();
  const tx = {
    $queryRaw: asyncMock(),
    driverProfile: { findUnique: asyncMock(), update: asyncMock() },
    user: { update: asyncMock() },
    driverVerificationHistory: { create: asyncMock() },
  };
  const prisma = {
    company: { findUnique: asyncMock(), update: asyncMock() },
    driverProfile: { findUnique: asyncMock(), update: asyncMock() },
    $transaction: asyncMock(),
  };
  const eligibility = {
    evaluateDriverByProfileId: asyncMock(),
    evaluateVehicleById: asyncMock(),
  };
  let service: ProfileService;

  beforeEach(() => {
    jest.resetAllMocks();
    tx.$queryRaw.mockResolvedValue([]);
    prisma.$transaction.mockImplementation(async (operation: unknown) => {
      if (typeof operation === 'function') return operation(tx);
      throw new Error('Unsupported transaction');
    });
    service = new ProfileService(
      prisma as unknown as PrismaService,
      eligibility as unknown as OnboardingEligibilityService,
    );
  });

  it('normalizes and updates an owner company profile', async () => {
    prisma.company.findUnique.mockResolvedValue({ id: 'company-1' });
    prisma.company.update.mockResolvedValue({
      id: 'company-1',
      name: 'Acme Transport',
      displayName: 'Acme',
      registrationNumber: 'REG-001',
      phone: '9876543210',
      address: 'Main Street',
      contactPerson: 'Ops Lead',
      contactEmail: 'OPS@EXAMPLE.COM',
      businessDescription: null,
      city: 'Pune',
      state: null,
      country: 'India',
      postalCode: null,
      taxRegistrationNumber: ' TAX-001 ',
      createdAt: new Date('2026-01-01'),
      updatedAt: new Date('2026-01-02'),
    });

    const result = await service.updateCompanyProfile('user-1', {
      legalName: '  Acme Transport  ',
      displayName: ' Acme ',
      registrationNumber: ' reg-001 ',
      contactEmail: ' OPS@EXAMPLE.COM ',
      phone: ' 9876543210 ',
      city: ' Pune ',
      country: ' India ',
      taxRegistrationNumber: ' tax-001 ',
    });

    expect(prisma.company.findUnique).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      select: { id: true },
    });
    expect(prisma.company.update).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      data: expect.objectContaining({
        name: 'Acme Transport',
        displayName: 'Acme',
        registrationNumber: 'REG-001',
        contactEmail: 'ops@example.com',
        phone: '9876543210',
        city: 'Pune',
        country: 'India',
        taxRegistrationNumber: 'TAX-001',
      }),
    });
    expect(result.registrationNumber).toBe('REG-001');
  });

  it('normalizes and updates an owner driver profile', async () => {
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_SUBMISSION',
    });
    tx.driverProfile.update.mockResolvedValue({
      id: 'driver-1',
      name: 'Alex Driver',
      phone: '9876543210',
      profilePhotoRef: 'photo-1',
      address: null,
      city: 'Pune',
      state: null,
      country: 'India',
      postalCode: null,
      drivingExperienceYears: 8,
      languages: ['English', 'Hindi'],
      emergencyContactName: null,
      emergencyContactPhone: null,
      onboardingStatus: 'PENDING_SUBMISSION',
      onboardingSubmittedAt: null,
      rejectionReason: null,
      verifiedAt: null,
      createdAt: new Date('2026-01-01'),
      updatedAt: new Date('2026-01-02'),
    });

    await service.updateDriverProfile('user-1', {
      fullName: ' Alex Driver ',
      phone: ' 9876543210 ',
      profilePhotoRef: 'photo-1',
      city: ' Pune ',
      country: ' India ',
      drivingExperienceYears: 8,
      languages: [' English ', 'Hindi', ''],
    });

    expect(tx.driverProfile.update).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      data: expect.objectContaining({
        name: 'Alex Driver',
        phone: '9876543210',
        city: 'Pune',
        country: 'India',
        drivingExperienceYears: 8,
        languages: ['English', 'Hindi'],
      }),
    });
  });

  it('throws NotFoundException for a missing company profile', async () => {
    prisma.company.findUnique.mockResolvedValue(null);
    await expect(
      service.updateCompanyProfile('missing-user', { city: 'Pune' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws NotFoundException for a missing driver profile', async () => {
    tx.driverProfile.findUnique.mockResolvedValue(null);
    await expect(
      service.updateDriverProfile('missing-user', { city: 'Pune' }),
    ).rejects.toThrow(NotFoundException);
  });

  it('does not return another users company when queried by a different user', async () => {
    prisma.company.findUnique.mockResolvedValue(null);
    await expect(service.getCompanyProfile('another-user')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('does not return another users driver profile when queried by a different user', async () => {
    prisma.driverProfile.findUnique.mockResolvedValue(null);
    await expect(service.getDriverProfile('another-user')).rejects.toThrow(
      NotFoundException,
    );
  });

  it('converts duplicate identifiers into ConflictException', async () => {
    prisma.company.findUnique.mockResolvedValue({ id: 'company-1' });
    prisma.company.update.mockRejectedValue(
      new Prisma.PrismaClientKnownRequestError('duplicate', {
        code: 'P2002',
        clientVersion: '7',
        meta: {},
      }),
    );

    await expect(
      service.updateCompanyProfile('user-1', {
        registrationNumber: 'REG-USED',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('maps blank optional values to null', async () => {
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'REJECTED',
    });
    tx.driverProfile.update.mockResolvedValue({
      id: 'driver-1',
      name: 'Alex',
      phone: '9876543210',
      profilePhotoRef: null,
      address: null,
      city: null,
      state: null,
      country: null,
      postalCode: null,
      drivingExperienceYears: null,
      languages: [],
      emergencyContactName: null,
      emergencyContactPhone: null,
      onboardingStatus: 'REJECTED',
      onboardingSubmittedAt: null,
      rejectionReason: 'Fix address',
      verifiedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await service.updateDriverProfile('user-1', {
      address: ' ',
      emergencyContactName: ' ',
      languages: [],
    });

    expect(tx.driverProfile.update).toHaveBeenCalledWith({
      where: { userId: 'user-1' },
      data: expect.objectContaining({
        address: null,
        emergencyContactName: null,
        languages: [],
      }),
    });
  });

  it('blocks driver profile updates when onboarding is PENDING_REVIEW and leaves data untouched', async () => {
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_REVIEW',
    });

    await expect(
      service.updateDriverProfile('user-1', { city: 'Mumbai' }),
    ).rejects.toThrow(ConflictException);

    expect(tx.driverProfile.update).not.toHaveBeenCalled();
  });

  it('allows driver profile updates when onboarding is APPROVED', async () => {
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'APPROVED',
    });
    tx.driverProfile.update.mockResolvedValue({
      id: 'driver-1',
      name: 'Alex',
      phone: '9876543210',
      profilePhotoRef: null,
      address: 'New Address',
      city: 'Pune',
      state: null,
      country: null,
      postalCode: null,
      drivingExperienceYears: null,
      languages: [],
      emergencyContactName: null,
      emergencyContactPhone: null,
      onboardingStatus: 'APPROVED',
      onboardingSubmittedAt: new Date(),
      rejectionReason: null,
      verifiedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const updated = await service.updateDriverProfile('user-1', {
      address: 'New Address',
    });

    expect(updated.address).toBe('New Address');
    expect(tx.driverProfile.update).toHaveBeenCalledTimes(1);
  });

  it('submits onboarding from REJECTED as RESUBMITTED and resets user status to PENDING_VERIFICATION', async () => {
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      userId: 'user-1',
      onboardingStatus: 'REJECTED',
      user: { status: 'REJECTED' },
    });
    eligibility.evaluateDriverByProfileId.mockResolvedValue({
      canSubmitOnboarding: true,
      submissionBlockers: [],
    });
    prisma.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      onboardingStatus: 'PENDING_REVIEW',
      onboardingSubmittedAt: new Date(),
      rejectionReason: null,
      verifiedAt: null,
      user: { status: 'PENDING_VERIFICATION' },
      verificationHistory: [
        {
          id: 'hist-2',
          decision: 'RESUBMITTED',
          reason: null,
          createdAt: new Date(),
          actor: { id: 'user-1', role: 'DRIVER' },
        },
      ],
    });

    const result = await service.submitDriverOnboarding('user-1');

    expect(tx.driverProfile.update).toHaveBeenCalledWith({
      where: { id: 'driver-1' },
      data: expect.objectContaining({
        onboardingStatus: 'PENDING_REVIEW',
        rejectionReason: null,
      }),
    });
    expect(tx.user.update).toHaveBeenCalledWith({
      where: { id: 'user-1' },
      data: { status: 'PENDING_VERIFICATION' },
    });
    expect(tx.driverVerificationHistory.create).toHaveBeenCalledWith({
      data: {
        driverProfileId: 'driver-1',
        actorUserId: 'user-1',
        decision: 'RESUBMITTED',
        reason: null,
      },
    });
    expect(result.onboardingStatus).toBe('PENDING_REVIEW');
  });

  it('rejects onboarding submission when prerequisites are incomplete', async () => {
    tx.driverProfile.findUnique.mockResolvedValue({
      id: 'driver-1',
      userId: 'user-1',
      onboardingStatus: 'PENDING_SUBMISSION',
      user: { status: 'PENDING_VERIFICATION' },
    });
    eligibility.evaluateDriverByProfileId.mockResolvedValue({
      canSubmitOnboarding: false,
      submissionBlockers: ['Upload required document: Driving licence'],
    });

    await expect(service.submitDriverOnboarding('user-1')).rejects.toThrow(
      'Upload required document: Driving licence',
    );
    expect(tx.driverProfile.update).not.toHaveBeenCalled();
  });
});
