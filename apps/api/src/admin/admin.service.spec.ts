import {
  beforeEach,
  describe,
  expect,
  it,
  jest,
} from '@jest/globals';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { AdminService } from './admin.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { OnboardingEligibilityService } from '../profiles/onboarding-eligibility.service.js';

describe('AdminService', () => {
  const asyncMock = () =>
    jest.fn<(...args: unknown[]) => Promise<unknown>>();

  const tx = {
    company: {
      findUnique: asyncMock(),
    },
    user: {
      findUnique: asyncMock(),
      updateMany: asyncMock(),
    },
    companyApproval: {
      create: asyncMock(),
    },
    driverProfile: {
      findUnique: asyncMock(),
      update: asyncMock(),
    },
    driverVerificationHistory: {
      create: asyncMock(),
    },
    adminAuditLog: {
      create: asyncMock(),
      findMany: asyncMock(),
      count: asyncMock(),
    },
    $queryRaw: asyncMock(),
  };

  const eligibility = {
    evaluateDriverByProfileId: asyncMock(),
    evaluateVehicleById: asyncMock(),
  };

  const prisma = {
    ...tx,
    $transaction: asyncMock(),
  };

  let service: AdminService;

  const reviewerId = 'reviewer-uuid';
  const companyId = 'company-uuid';
  const driverProfileId = 'driver-profile-uuid';
  const userId = 'target-user-uuid';

  beforeEach(() => {
    jest.resetAllMocks();

    prisma.$transaction.mockImplementation(async (operation) => {
      if (typeof operation === 'function') {
        return operation(tx);
      }

      if (Array.isArray(operation)) {
        return Promise.all(operation);
      }

      throw new Error('Unsupported transaction operation');
    });

    tx.$queryRaw.mockResolvedValue([]);
    eligibility.evaluateDriverByProfileId.mockResolvedValue({
      canApproveDriverOnboarding: true,
      approvalBlockers: [],
    });

    service = new AdminService(
      prisma as unknown as PrismaService,
      eligibility as unknown as OnboardingEligibilityService,
    );
  });

  // --------------------------------------------------
  // Company approval
  // --------------------------------------------------

  describe('approveCompany', () => {
    it('should approve a company and create approval history and audit log', async () => {
      tx.company.findUnique.mockResolvedValue({
        id: companyId,
        userId,
      });

      tx.user.updateMany.mockResolvedValue({ count: 1 });
      tx.companyApproval.create.mockResolvedValue({});
      tx.adminAuditLog.create.mockResolvedValue({});

      await expect(
        service.approveCompany(companyId, reviewerId, 'Verified'),
      ).resolves.toEqual({
        message: 'Company approved successfully',
      });

      expect(tx.user.updateMany).toHaveBeenCalledWith({
        where: {
          id: userId,
          role: 'TRAVEL_COMPANY',
          status: 'PENDING_APPROVAL',
        },
        data: { status: 'ACTIVE' },
      });

      expect(tx.companyApproval.create).toHaveBeenCalledWith({
        data: {
          companyId,
          reviewedByUserId: reviewerId,
          decision: 'APPROVED',
          remarks: 'Verified',
        },
      });

      expect(tx.adminAuditLog.create).toHaveBeenCalledWith({
        data: {
          actorUserId: reviewerId,
          targetUserId: userId,
          targetEntity: 'COMPANY',
          targetEntityId: companyId,
          action: 'COMPANY_APPROVED',
          details: 'Verified',
        },
      });
    });

    it('should approve without remarks', async () => {
      tx.company.findUnique.mockResolvedValue({
        id: companyId,
        userId,
      });
      tx.user.updateMany.mockResolvedValue({ count: 1 });

      await service.approveCompany(companyId, reviewerId);

      expect(tx.companyApproval.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          remarks: null,
        }),
      });
    });

    it('should throw NotFoundException when company does not exist', async () => {
      tx.company.findUnique.mockResolvedValue(null);

      await expect(
        service.approveCompany(companyId, reviewerId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when company is not pending approval', async () => {
      tx.company.findUnique.mockResolvedValue({
        id: companyId,
        userId,
      });
      tx.user.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.approveCompany(companyId, reviewerId),
      ).rejects.toThrow(ConflictException);

      expect(tx.companyApproval.create).not.toHaveBeenCalled();
      expect(tx.adminAuditLog.create).not.toHaveBeenCalled();
    });
  });

  // --------------------------------------------------
  // Company rejection
  // --------------------------------------------------

  describe('rejectCompany', () => {
    it('should reject a company and record the decision', async () => {
      tx.company.findUnique.mockResolvedValue({
        id: companyId,
        userId,
      });
      tx.user.updateMany.mockResolvedValue({ count: 1 });

      await expect(
        service.rejectCompany(companyId, reviewerId, 'Invalid documents'),
      ).resolves.toEqual({
        message: 'Company rejected successfully',
      });

      expect(tx.user.updateMany).toHaveBeenCalledWith({
        where: {
          id: userId,
          role: 'TRAVEL_COMPANY',
          status: 'PENDING_APPROVAL',
        },
        data: { status: 'REJECTED' },
      });

      expect(tx.companyApproval.create).toHaveBeenCalledWith({
        data: {
          companyId,
          reviewedByUserId: reviewerId,
          decision: 'REJECTED',
          remarks: 'Invalid documents',
        },
      });

      expect(tx.adminAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'COMPANY_REJECTED',
          details: 'Invalid documents',
        }),
      });
    });

    it('should throw NotFoundException for an unknown company', async () => {
      tx.company.findUnique.mockResolvedValue(null);

      await expect(
        service.rejectCompany(companyId, reviewerId, 'Reason'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when company status has changed', async () => {
      tx.company.findUnique.mockResolvedValue({
        id: companyId,
        userId,
      });
      tx.user.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.rejectCompany(companyId, reviewerId, 'Reason'),
      ).rejects.toThrow(ConflictException);
    });
  });

  // --------------------------------------------------
  // Driver verification
  // --------------------------------------------------

  describe('verifyDriver', () => {
    it('should verify a submitted and eligible driver and save verification history', async () => {
      tx.driverProfile.findUnique.mockResolvedValue({
        id: driverProfileId,
        userId,
        onboardingStatus: 'PENDING_REVIEW',
        user: { status: 'PENDING_VERIFICATION' },
      });
      tx.user.updateMany.mockResolvedValue({ count: 1 });

      await expect(
        service.verifyDriver(driverProfileId, reviewerId),
      ).resolves.toEqual({
        message: 'Driver verified successfully',
      });

      expect(eligibility.evaluateDriverByProfileId).toHaveBeenCalledWith(
        driverProfileId,
        tx,
      );

      expect(tx.user.updateMany).toHaveBeenCalledWith({
        where: {
          id: userId,
          role: 'DRIVER',
          status: 'PENDING_VERIFICATION',
        },
        data: { status: 'ACTIVE' },
      });

      expect(tx.driverProfile.update).toHaveBeenCalledWith({
        where: { id: driverProfileId },
        data: {
          onboardingStatus: 'APPROVED',
          rejectionReason: null,
          verifiedAt: expect.any(Date),
          verifiedByUserId: reviewerId,
        },
      });

      expect(tx.driverVerificationHistory.create).toHaveBeenCalledWith({
        data: {
          driverProfileId,
          actorUserId: reviewerId,
          decision: 'APPROVED',
          reason: null,
        },
      });

      expect(tx.adminAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'DRIVER_VERIFIED',
          targetUserId: userId,
          targetEntity: 'DRIVER_PROFILE',
          targetEntityId: driverProfileId,
        }),
      });
    });

    it('should throw ConflictException when onboarding has not been submitted for review', async () => {
      tx.driverProfile.findUnique.mockResolvedValue({
        id: driverProfileId,
        userId,
        onboardingStatus: 'PENDING_SUBMISSION',
        user: { status: 'PENDING_VERIFICATION' },
      });

      await expect(
        service.verifyDriver(driverProfileId, reviewerId),
      ).rejects.toThrow(ConflictException);
      expect(tx.user.updateMany).not.toHaveBeenCalled();
    });

    it('should throw ConflictException when onboarding eligibility checks fail', async () => {
      tx.driverProfile.findUnique.mockResolvedValue({
        id: driverProfileId,
        userId,
        onboardingStatus: 'PENDING_REVIEW',
        user: { status: 'PENDING_VERIFICATION' },
      });
      eligibility.evaluateDriverByProfileId.mockResolvedValue({
        canApproveDriverOnboarding: false,
        approvalBlockers: ['Driving licence is pending admin approval'],
      });

      await expect(
        service.verifyDriver(driverProfileId, reviewerId),
      ).rejects.toThrow('Driving licence is pending admin approval');
      expect(tx.user.updateMany).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException for an unknown driver profile', async () => {
      tx.driverProfile.findUnique.mockResolvedValue(null);

      await expect(
        service.verifyDriver(driverProfileId, reviewerId),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when driver is not pending verification', async () => {
      tx.driverProfile.findUnique.mockResolvedValue({
        id: driverProfileId,
        userId,
        onboardingStatus: 'PENDING_REVIEW',
        user: { status: 'ACTIVE' },
      });

      await expect(
        service.verifyDriver(driverProfileId, reviewerId),
      ).rejects.toThrow(ConflictException);

      expect(tx.driverProfile.update).not.toHaveBeenCalled();
      expect(tx.adminAuditLog.create).not.toHaveBeenCalled();
    });
  });

  // --------------------------------------------------
  // Driver rejection
  // --------------------------------------------------

  describe('rejectDriver', () => {
    it('should reject a driver, store rejectionReason, and create verification history and audit log', async () => {
      tx.driverProfile.findUnique.mockResolvedValue({
        id: driverProfileId,
        userId,
        onboardingStatus: 'PENDING_REVIEW',
        user: { status: 'PENDING_VERIFICATION' },
      });
      tx.user.updateMany.mockResolvedValue({ count: 1 });

      await expect(
        service.rejectDriver(driverProfileId, reviewerId, 'Invalid license'),
      ).resolves.toEqual({
        message: 'Driver rejected successfully',
      });

      expect(tx.user.updateMany).toHaveBeenCalledWith({
        where: {
          id: userId,
          role: 'DRIVER',
          status: 'PENDING_VERIFICATION',
        },
        data: { status: 'REJECTED' },
      });

      expect(tx.driverProfile.update).toHaveBeenCalledWith({
        where: { id: driverProfileId },
        data: {
          onboardingStatus: 'REJECTED',
          rejectionReason: 'Invalid license',
          verifiedAt: null,
          verifiedByUserId: null,
        },
      });

      expect(tx.driverVerificationHistory.create).toHaveBeenCalledWith({
        data: {
          driverProfileId,
          actorUserId: reviewerId,
          decision: 'REJECTED',
          reason: 'Invalid license',
        },
      });

      expect(tx.adminAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'DRIVER_REJECTED',
          details: 'Invalid license',
        }),
      });
    });

    it('should reject without mutating state when onboarding is not PENDING_REVIEW', async () => {
      for (const onboardingStatus of [
        'PENDING_SUBMISSION',
        'REJECTED',
        'APPROVED',
      ] as const) {
        jest.clearAllMocks();
        tx.$queryRaw.mockResolvedValue([]);
        tx.driverProfile.findUnique.mockResolvedValue({
          id: driverProfileId,
          userId,
          onboardingStatus,
          user: { status: 'PENDING_VERIFICATION' },
        });

        await expect(
          service.rejectDriver(driverProfileId, reviewerId, 'Reason'),
        ).rejects.toThrow(ConflictException);

        expect(tx.user.updateMany).not.toHaveBeenCalled();
        expect(tx.driverProfile.update).not.toHaveBeenCalled();
        expect(tx.driverVerificationHistory.create).not.toHaveBeenCalled();
        expect(tx.adminAuditLog.create).not.toHaveBeenCalled();
      }
    });

    it('should throw ConflictException when driver status has changed', async () => {
      tx.driverProfile.findUnique.mockResolvedValue({
        id: driverProfileId,
        userId,
        onboardingStatus: 'PENDING_REVIEW',
        user: { status: 'PENDING_VERIFICATION' },
      });
      tx.user.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.rejectDriver(driverProfileId, reviewerId, 'Reason'),
      ).rejects.toThrow(ConflictException);

      expect(tx.driverProfile.update).not.toHaveBeenCalled();
      expect(tx.driverVerificationHistory.create).not.toHaveBeenCalled();
      expect(tx.adminAuditLog.create).not.toHaveBeenCalled();
    });
  });

  // --------------------------------------------------
  // User suspension
  // --------------------------------------------------

  describe('suspendUser', () => {
    it('should suspend an active user and create an audit log', async () => {
      tx.user.findUnique.mockResolvedValue({
        id: userId,
        role: 'DRIVER',
      });
      tx.user.updateMany.mockResolvedValue({ count: 1 });

      await expect(
        service.suspendUser(userId, reviewerId, 'Policy violation'),
      ).resolves.toEqual({
        message: 'User suspended successfully',
      });

      expect(tx.user.updateMany).toHaveBeenCalledWith({
        where: {
          id: userId,
          status: 'ACTIVE',
          role: { not: 'SUPER_ADMIN' },
        },
        data: { status: 'SUSPENDED' },
      });

      expect(tx.adminAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          actorUserId: reviewerId,
          targetUserId: userId,
          action: 'USER_SUSPENDED',
          details: 'Policy violation',
        }),
      });
    });

    it('should prevent self-suspension', async () => {
      await expect(
        service.suspendUser(reviewerId, reviewerId, 'Reason'),
      ).rejects.toThrow(ForbiddenException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('should prevent suspension of a Super Admin', async () => {
      tx.user.findUnique.mockResolvedValue({
        id: userId,
        role: 'SUPER_ADMIN',
      });

      await expect(
        service.suspendUser(userId, reviewerId, 'Reason'),
      ).rejects.toThrow(ForbiddenException);

      expect(tx.user.updateMany).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException for an unknown user', async () => {
      tx.user.findUnique.mockResolvedValue(null);

      await expect(
        service.suspendUser(userId, reviewerId, 'Reason'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when user is not active', async () => {
      tx.user.findUnique.mockResolvedValue({
        id: userId,
        role: 'DRIVER',
      });
      tx.user.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.suspendUser(userId, reviewerId, 'Reason'),
      ).rejects.toThrow(ConflictException);
    });
  });

  // --------------------------------------------------
  // User reactivation
  // --------------------------------------------------

  describe('reactivateUser', () => {
    it('should reactivate a suspended user and create an audit log', async () => {
      tx.user.findUnique.mockResolvedValue({
        id: userId,
      });
      tx.user.updateMany.mockResolvedValue({ count: 1 });

      await expect(
        service.reactivateUser(userId, reviewerId, 'Issue resolved'),
      ).resolves.toEqual({
        message: 'User reactivated successfully',
      });

      expect(tx.user.updateMany).toHaveBeenCalledWith({
        where: {
          id: userId,
          status: 'SUSPENDED',
        },
        data: { status: 'ACTIVE' },
      });

      expect(tx.adminAuditLog.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          action: 'USER_REACTIVATED',
          details: 'Issue resolved',
        }),
      });
    });

    it('should prevent self-reactivation', async () => {
      await expect(
        service.reactivateUser(reviewerId, reviewerId, 'Reason'),
      ).rejects.toThrow(ForbiddenException);

      expect(prisma.$transaction).not.toHaveBeenCalled();
    });

    it('should throw NotFoundException for an unknown user', async () => {
      tx.user.findUnique.mockResolvedValue(null);

      await expect(
        service.reactivateUser(userId, reviewerId, 'Reason'),
      ).rejects.toThrow(NotFoundException);
    });

    it('should throw ConflictException when user is not suspended', async () => {
      tx.user.findUnique.mockResolvedValue({
        id: userId,
      });
      tx.user.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        service.reactivateUser(userId, reviewerId, 'Reason'),
      ).rejects.toThrow(ConflictException);
    });
  });

  // --------------------------------------------------
  // Audit log pagination
  // --------------------------------------------------

  describe('getAuditLog', () => {
    it('should return paginated audit logs', async () => {
      const items = [{ id: 'audit-1' }];

      prisma.adminAuditLog.findMany.mockResolvedValue(items);
      prisma.adminAuditLog.count.mockResolvedValue(45);

      await expect(service.getAuditLog(2, 20)).resolves.toEqual({
        items,
        meta: {
          page: 2,
          limit: 20,
          total: 45,
          totalPages: 3,
        },
      });

      expect(prisma.adminAuditLog.findMany).toHaveBeenCalledWith({
        where: {},
        skip: 20,
        take: 20,
        orderBy: { createdAt: 'desc' },
        include: {
          actor: {
            select: {
              id: true,
              email: true,
            },
          },
          target: {
            select: {
              id: true,
              email: true,
              role: true,
            },
          },
        },
      });
    });

    it('should use default pagination values', async () => {
      prisma.adminAuditLog.findMany.mockResolvedValue([]);
      prisma.adminAuditLog.count.mockResolvedValue(0);

      const result = await service.getAuditLog();

      expect(prisma.adminAuditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 20,
        }),
      );

      expect(result.meta).toEqual({
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      });
    });

    it('should enforce the maximum page size of 100', async () => {
      prisma.adminAuditLog.findMany.mockResolvedValue([]);
      prisma.adminAuditLog.count.mockResolvedValue(0);

      await service.getAuditLog(1, 500);

      expect(prisma.adminAuditLog.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          skip: 0,
          take: 100,
        }),
      );
    });

    it('should normalize invalid pagination values', async () => {
      prisma.adminAuditLog.findMany.mockResolvedValue([]);
      prisma.adminAuditLog.count.mockResolvedValue(0);

      const result = await service.getAuditLog(-5, 0);

      expect(result.meta).toEqual({
        page: 1,
        limit: 20,
        total: 0,
        totalPages: 0,
      });
    });
  });

  // --------------------------------------------------
  // Transaction failure
  // --------------------------------------------------

  describe('transaction failure', () => {
    it('should propagate audit log failure during company approval', async () => {
      tx.company.findUnique.mockResolvedValue({
        id: companyId,
        userId,
      });
      tx.user.updateMany.mockResolvedValue({ count: 1 });
      tx.companyApproval.create.mockResolvedValue({});
      tx.adminAuditLog.create.mockRejectedValue(
        new Error('Audit database error'),
      );

      await expect(
        service.approveCompany(companyId, reviewerId),
      ).rejects.toThrow('Audit database error');

      expect(prisma.$transaction).toHaveBeenCalled();
    });
  });
});
