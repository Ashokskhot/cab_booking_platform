import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service.js';
import { ComplianceService } from '../compliance/compliance.service.js';
import type { OnboardingEligibilityService } from '../profiles/onboarding-eligibility.service.js';
import { ComplianceAdminService } from './compliance-admin.service.js';

describe('ComplianceAdminService', () => {
  const asyncMock = () => jest.fn<(...args: unknown[]) => Promise<unknown>>();
  const tx = {
    vehicle: {
      findUnique: asyncMock(),
      updateMany: asyncMock(),
    },
    complianceDocument: {
      findUnique: asyncMock(),
      updateMany: asyncMock(),
    },
    vehicleReviewHistory: { create: asyncMock() },
    complianceDocumentReview: { create: asyncMock() },
    adminAuditLog: { create: asyncMock() },
    $queryRaw: asyncMock(),
  };
  const prisma = {
    vehicle: {
      findUnique: asyncMock(),
      findMany: asyncMock(),
      count: asyncMock(),
    },
    complianceDocument: {
      findUnique: asyncMock(),
      findMany: asyncMock(),
      count: asyncMock(),
    },
    company: { findUnique: asyncMock() },
    $transaction: asyncMock(),
  };
  const compliance = {
    readAdminDocument: jest.fn<
      (...args: unknown[]) => Promise<{ contents: Buffer; mimeType: string }>
    >(),
  };
  const eligibility = {
    evaluateVehicleById: asyncMock(),
    evaluateDriverByProfileId: asyncMock(),
  };
  let service: ComplianceAdminService;

  beforeEach(() => {
    jest.resetAllMocks();
    tx.$queryRaw.mockResolvedValue([]);
    eligibility.evaluateVehicleById.mockResolvedValue({
      canApproveVehicle: true,
      vehicleApprovalBlockers: [],
    });
    eligibility.evaluateDriverByProfileId.mockResolvedValue({
      canApproveDriverOnboarding: true,
      approvalBlockers: [],
    });
    prisma.$transaction.mockImplementation(async (operation: unknown) => {
      if (typeof operation === 'function') return operation(tx);
      if (Array.isArray(operation)) return Promise.all(operation);
      throw new Error('Unsupported transaction');
    });
    service = new ComplianceAdminService(
      prisma as unknown as PrismaService,
      compliance as unknown as ComplianceService,
      eligibility as unknown as OnboardingEligibilityService,
    );
  });

  it('approves a pending vehicle and persists reviewer, history and audit', async () => {
    tx.vehicle.findUnique.mockResolvedValue({
      id: 'vehicle-1',
      driverProfileId: 'driver-1',
      driver: { userId: 'driver-user-1' },
    });
    tx.vehicle.updateMany.mockResolvedValue({ count: 1 });
    tx.vehicleReviewHistory.create.mockResolvedValue({});
    tx.adminAuditLog.create.mockResolvedValue({});
    prisma.vehicle.findUnique.mockResolvedValue({
      id: 'vehicle-1',
      driverProfileId: 'driver-1',
      registrationNumber: 'AB12CD34',
      vehicleType: 'SEDAN',
      manufacturer: 'Toyota',
      model: 'Camry',
      manufacturingYear: 2022,
      seatingCapacity: 4,
      fuelType: 'PETROL',
      color: 'White',
      status: 'CURRENT',
      verificationStatus: 'APPROVED',
      verifiedAt: new Date(),
      rejectionReason: null,
      replacesVehicleId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      driver: { id: 'driver-1', name: 'Alex', user: { id: 'driver-user-1', email: 'driver@example.com', status: 'ACTIVE' } },
      documents: [],
      reviewHistory: [],
    });

    await expect(
      service.approveVehicle('vehicle-1', 'admin-1'),
    ).resolves.toMatchObject({
      id: 'vehicle-1',
      verificationStatus: 'APPROVED',
    });
    expect(tx.vehicle.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          id: 'vehicle-1',
          status: 'CURRENT',
          verificationStatus: 'PENDING',
        }),
        data: expect.objectContaining({
          verificationStatus: 'APPROVED',
          verifiedByUserId: 'admin-1',
        }),
      }),
    );
    expect(tx.vehicleReviewHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          vehicleId: 'vehicle-1',
          reviewerUserId: 'admin-1',
          decision: 'APPROVED',
        }),
      }),
    );
    expect(tx.adminAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          actorUserId: 'admin-1',
          targetUserId: 'driver-user-1',
          action: 'VEHICLE_APPROVED',
        }),
      }),
    );
  });

  it('rejects a vehicle with a reason and reviewer history', async () => {
    tx.vehicle.findUnique.mockResolvedValue({
      id: 'vehicle-1',
      driver: { userId: 'driver-user-1' },
    });
    tx.vehicle.updateMany.mockResolvedValue({ count: 1 });
    tx.vehicleReviewHistory.create.mockResolvedValue({});
    tx.adminAuditLog.create.mockResolvedValue({});
    prisma.vehicle.findUnique.mockResolvedValue({
      id: 'vehicle-1',
      driverProfileId: 'driver-1',
      registrationNumber: 'AB12CD34',
      status: 'CURRENT',
      verificationStatus: 'REJECTED',
      verifiedAt: null,
      rejectionReason: 'Invalid registration',
      replacesVehicleId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      documents: [],
      reviewHistory: [],
      driver: { id: 'driver-1', name: 'Alex', user: { id: 'driver-user-1', email: 'driver@example.com', status: 'ACTIVE' } },
    });

    await expect(
      service.rejectVehicle('vehicle-1', 'admin-1', ' Invalid registration '),
    ).resolves.toMatchObject({ verificationStatus: 'REJECTED' });
    expect(tx.vehicleReviewHistory.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          decision: 'REJECTED',
          reason: 'Invalid registration',
        }),
      }),
    );
  });

  it('requires a non-empty vehicle rejection reason', async () => {
    await expect(
      service.rejectVehicle('vehicle-1', 'admin-1', '   '),
    ).rejects.toThrow(BadRequestException);
  });

  it('returns NotFoundException for a missing vehicle', async () => {
    tx.vehicle.findUnique.mockResolvedValue(null);
    await expect(
      service.approveVehicle('missing', 'admin-1'),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects invalid vehicle state transitions', async () => {
    tx.vehicle.findUnique.mockResolvedValue({
      id: 'vehicle-1',
      driverProfileId: 'driver-1',
      driver: { userId: 'driver-user-1' },
    });
    tx.vehicle.updateMany.mockResolvedValue({ count: 0 });
    await expect(
      service.approveVehicle('vehicle-1', 'admin-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('blocks vehicle approval when mandatory vehicle documents are missing or unapproved', async () => {
    tx.vehicle.findUnique.mockResolvedValue({
      id: 'vehicle-1',
      driverProfileId: 'driver-1',
      driver: { userId: 'driver-user-1' },
    });
    eligibility.evaluateVehicleById.mockResolvedValue({
      canApproveVehicle: false,
      vehicleApprovalBlockers: ['Vehicle insurance has not been uploaded'],
    });

    await expect(
      service.approveVehicle('vehicle-1', 'admin-1'),
    ).rejects.toThrow('Vehicle insurance has not been uploaded');
    expect(tx.vehicle.updateMany).not.toHaveBeenCalled();
  });

  it('approves a pending document and persists reviewer and audit', async () => {
    tx.complianceDocument.findUnique.mockResolvedValue({
      id: 'document-1',
      status: 'PENDING',
      vehicleId: null,
      expiresAt: null,
      driverProfile: { userId: 'driver-user-1' },
      vehicle: null,
    });
    tx.complianceDocument.updateMany.mockResolvedValue({ count: 1 });
    tx.complianceDocumentReview.create.mockResolvedValue({});
    tx.adminAuditLog.create.mockResolvedValue({});
    prisma.complianceDocument.findUnique.mockResolvedValue({
      id: 'document-1',
      driverProfileId: 'driver-1',
      vehicleId: null,
      documentType: 'IDENTITY_PROOF',
      status: 'APPROVED',
      mimeType: 'application/pdf',
      sizeBytes: 10,
      expiresAt: null,
      submittedAt: new Date(),
      reviewedAt: new Date(),
      rejectionReason: null,
      replacesDocumentId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      driverProfile: { id: 'driver-1', name: 'Alex', user: { id: 'driver-user-1', email: 'driver@example.com', status: 'ACTIVE' } },
      vehicle: null,
      reviews: [],
    });

    await expect(
      service.approveDocument('document-1', 'admin-1'),
    ).resolves.toMatchObject({ status: 'APPROVED' });
    expect(tx.complianceDocumentReview.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          documentId: 'document-1',
          reviewerUserId: 'admin-1',
          decision: 'APPROVED',
        }),
      }),
    );
    expect(tx.adminAuditLog.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          targetUserId: 'driver-user-1',
          action: 'DRIVER_DOCUMENT_APPROVED',
        }),
      }),
    );
  });

  it('rejects a document with a reason', async () => {
    tx.complianceDocument.findUnique.mockResolvedValue({
      id: 'document-1',
      status: 'PENDING',
      vehicleId: null,
      expiresAt: null,
      driverProfile: { userId: 'driver-user-1' },
      vehicle: null,
    });
    tx.complianceDocument.updateMany.mockResolvedValue({ count: 1 });
    tx.complianceDocumentReview.create.mockResolvedValue({});
    tx.adminAuditLog.create.mockResolvedValue({});
    prisma.complianceDocument.findUnique.mockResolvedValue({
      id: 'document-1',
      driverProfileId: 'driver-1',
      vehicleId: null,
      documentType: 'IDENTITY_PROOF',
      status: 'REJECTED',
      mimeType: 'application/pdf',
      sizeBytes: 10,
      expiresAt: null,
      submittedAt: new Date(),
      reviewedAt: new Date(),
      rejectionReason: 'Unreadable',
      replacesDocumentId: null,
      createdAt: new Date(),
      updatedAt: new Date(),
      driverProfile: { id: 'driver-1', name: 'Alex', user: { id: 'driver-user-1', email: 'driver@example.com', status: 'ACTIVE' } },
      vehicle: null,
      reviews: [],
    });

    await expect(
      service.rejectDocument('document-1', 'admin-1', ' Unreadable '),
    ).resolves.toMatchObject({ rejectionReason: 'Unreadable' });
  });

  it('rejects approval of an expired document', async () => {
    tx.complianceDocument.findUnique.mockResolvedValue({
      id: 'document-1',
      status: 'PENDING',
      vehicleId: null,
      expiresAt: new Date('2020-01-01'),
      driverProfile: { userId: 'driver-user-1' },
      vehicle: null,
    });
    await expect(
      service.approveDocument('document-1', 'admin-1'),
    ).rejects.toThrow(ConflictException);
  });

  it('returns NotFoundException for a missing document', async () => {
    tx.complianceDocument.findUnique.mockResolvedValue(null);
    await expect(
      service.approveDocument('missing', 'admin-1'),
    ).rejects.toThrow(NotFoundException);
  });

  it('rolls back review and audit work when audit persistence fails', async () => {
    tx.complianceDocument.findUnique.mockResolvedValue({
      id: 'document-1',
      status: 'PENDING',
      vehicleId: null,
      expiresAt: null,
      driverProfile: { userId: 'driver-user-1' },
      vehicle: null,
    });
    tx.complianceDocument.updateMany.mockResolvedValue({ count: 1 });
    tx.complianceDocumentReview.create.mockResolvedValue({});
    tx.adminAuditLog.create.mockRejectedValue(new Error('audit failure'));

    await expect(
      service.approveDocument('document-1', 'admin-1'),
    ).rejects.toThrow('audit failure');
  });
});
