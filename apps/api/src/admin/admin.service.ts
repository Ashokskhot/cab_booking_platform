import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';

import { PrismaService } from '../prisma/prisma.service.js';

@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Approve a travel company.
   * CompanyApproval, User status update and audit log are atomic.
   */
  async approveCompany(
    companyId: string,
    reviewerId: string,
    remarks?: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const company = await tx.company.findUnique({
        where: { id: companyId },
        select: { id: true, userId: true },
      });

      if (!company) {
        throw new NotFoundException('Company not found');
      }

      const result = await tx.user.updateMany({
        where: {
          id: company.userId,
          role: 'TRAVEL_COMPANY',
          status: 'PENDING_APPROVAL',
        },
        data: { status: 'ACTIVE' },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          'Company is not awaiting approval or its status has changed',
        );
      }

      await tx.companyApproval.create({
        data: {
          companyId,
          reviewedByUserId: reviewerId,
          decision: 'APPROVED',
          remarks: remarks?.trim() || null,
        },
      });

      await tx.adminAuditLog.create({
        data: {
          actorUserId: reviewerId,
          targetUserId: company.userId,
          targetEntity: 'COMPANY',
          targetEntityId: companyId,
          action: 'COMPANY_APPROVED',
          details: remarks?.trim() || null,
        },
      });

      return { message: 'Company approved successfully' };
    });
  }

  /**
   * Reject a travel company.
   */
  async rejectCompany(
    companyId: string,
    reviewerId: string,
    remarks: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const company = await tx.company.findUnique({
        where: { id: companyId },
        select: { id: true, userId: true },
      });

      if (!company) {
        throw new NotFoundException('Company not found');
      }

      const result = await tx.user.updateMany({
        where: {
          id: company.userId,
          role: 'TRAVEL_COMPANY',
          status: 'PENDING_APPROVAL',
        },
        data: { status: 'REJECTED' },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          'Company is not awaiting approval or its status has changed',
        );
      }

      await tx.companyApproval.create({
        data: {
          companyId,
          reviewedByUserId: reviewerId,
          decision: 'REJECTED',
          remarks: remarks.trim(),
        },
      });

      await tx.adminAuditLog.create({
        data: {
          actorUserId: reviewerId,
          targetUserId: company.userId,
          targetEntity: 'COMPANY',
          targetEntityId: companyId,
          action: 'COMPANY_REJECTED',
          details: remarks.trim(),
        },
      });

      return { message: 'Company rejected successfully' };
    });
  }

  /**
   * Verify a driver.
   */
  async verifyDriver(
    driverProfileId: string,
    reviewerId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const driver = await tx.driverProfile.findUnique({
        where: { id: driverProfileId },
        select: { id: true, userId: true },
      });

      if (!driver) {
        throw new NotFoundException('Driver profile not found');
      }

      const result = await tx.user.updateMany({
        where: {
          id: driver.userId,
          role: 'DRIVER',
          status: 'PENDING_VERIFICATION',
        },
        data: { status: 'ACTIVE' },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          'Driver is not awaiting verification or its status has changed',
        );
      }

      await tx.driverProfile.update({
        where: { id: driverProfileId },
        data: {
          verifiedAt: new Date(),
          verifiedByUserId: reviewerId,
        },
      });

      await tx.adminAuditLog.create({
        data: {
          actorUserId: reviewerId,
          targetUserId: driver.userId,
          targetEntity: 'DRIVER_PROFILE',
          targetEntityId: driverProfileId,
          action: 'DRIVER_VERIFIED',
          details: null,
        },
      });

      return { message: 'Driver verified successfully' };
    });
  }

  /**
   * Reject a driver.
   * Do not set verifiedAt or verifiedByUserId on rejection.
   */
  async rejectDriver(
    driverProfileId: string,
    reviewerId: string,
    remarks: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      const driver = await tx.driverProfile.findUnique({
        where: { id: driverProfileId },
        select: { id: true, userId: true },
      });

      if (!driver) {
        throw new NotFoundException('Driver profile not found');
      }

      const result = await tx.user.updateMany({
        where: {
          id: driver.userId,
          role: 'DRIVER',
          status: 'PENDING_VERIFICATION',
        },
        data: { status: 'REJECTED' },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          'Driver is not awaiting verification or its status has changed',
        );
      }

      await tx.adminAuditLog.create({
        data: {
          actorUserId: reviewerId,
          targetUserId: driver.userId,
          targetEntity: 'DRIVER_PROFILE',
          targetEntityId: driverProfileId,
          action: 'DRIVER_REJECTED',
          details: remarks.trim(),
        },
      });

      return { message: 'Driver rejected successfully' };
    });
  }

  /**
   * Suspend an active user.
   */
  async suspendUser(
    targetUserId: string,
    actorUserId: string,
    reason: string,
  ) {
    if (targetUserId === actorUserId) {
      throw new ForbiddenException('You cannot suspend your own account');
    }

    return this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id: targetUserId },
        select: { id: true, role: true },
      });

      if (!target) {
        throw new NotFoundException('User not found');
      }

      if (target.role === 'SUPER_ADMIN') {
        throw new ForbiddenException(
          'Super Admin accounts cannot be suspended',
        );
      }

      const result = await tx.user.updateMany({
        where: {
          id: targetUserId,
          status: 'ACTIVE',
          role: { not: 'SUPER_ADMIN' },
        },
        data: { status: 'SUSPENDED' },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          'Only active users can be suspended',
        );
      }

      await tx.adminAuditLog.create({
        data: {
          actorUserId,
          targetUserId,
          targetEntity: 'USER',
          targetEntityId: targetUserId,
          action: 'USER_SUSPENDED',
          details: reason.trim(),
        },
      });

      return { message: 'User suspended successfully' };
    });
  }

  /**
   * Reactivate a suspended user.
   */
  async reactivateUser(
    targetUserId: string,
    actorUserId: string,
    reason: string,
  ) {
    if (targetUserId === actorUserId) {
      throw new ForbiddenException(
        'You cannot reactivate your own account',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const target = await tx.user.findUnique({
        where: { id: targetUserId },
        select: { id: true },
      });

      if (!target) {
        throw new NotFoundException('User not found');
      }

      const result = await tx.user.updateMany({
        where: {
          id: targetUserId,
          status: 'SUSPENDED',
        },
        data: { status: 'ACTIVE' },
      });

      if (result.count !== 1) {
        throw new ConflictException(
          'Only suspended users can be reactivated',
        );
      }

      await tx.adminAuditLog.create({
        data: {
          actorUserId,
          targetUserId,
          targetEntity: 'USER',
          targetEntityId: targetUserId,
          action: 'USER_REACTIVATED',
          details: reason.trim(),
        },
      });

      return { message: 'User reactivated successfully' };
    });
  }

  /**
   * Get paginated admin audit logs.
   */
  async getAuditLog(page = 1, limit = 20) {
    const safePage = Math.max(1, Math.floor(Number(page) || 1));
    const safeLimit = Math.min(
      100,
      Math.max(1, Math.floor(Number(limit) || 20)),
    );

    const skip = (safePage - 1) * safeLimit;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.adminAuditLog.findMany({
        skip,
        take: safeLimit,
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
      }),
      this.prisma.adminAuditLog.count(),
    ]);

    return {
      items,
      meta: {
        page: safePage,
        limit: safeLimit,
        total,
        totalPages: Math.ceil(total / safeLimit),
      },
    };
  }
}
