import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import {
  AdminAuditAction,
  AdminAuditTargetEntity,
  DriverVerificationDecision,
  UserStatus,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { OnboardingEligibilityService } from '../profiles/onboarding-eligibility.service.js';
import type { AdminCompaniesQueryDto } from './dto/admin-companies-query.dto.js';
import type { AdminUsersQueryDto } from './dto/admin-users-query.dto.js';

const ADMIN_USER_SELECT = {
  id: true,
  email: true,
  role: true,
  status: true,
  createdAt: true,
  company: {
    select: {
      id: true,
      name: true,
      displayName: true,
    },
  },
  driverProfile: {
    select: {
      id: true,
      name: true,
    },
  },
} satisfies Prisma.UserSelect;

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eligibility: OnboardingEligibilityService,
  ) {}

  async listCompanies(query: AdminCompaniesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const statusForApproval: Record<
      NonNullable<AdminCompaniesQueryDto['approvalStatus']>,
      UserStatus[]
    > = {
      PENDING: [UserStatus.PENDING_APPROVAL],
      APPROVED: [UserStatus.ACTIVE, UserStatus.SUSPENDED],
      REJECTED: [UserStatus.REJECTED],
    };
    const filters: Prisma.CompanyWhereInput[] = [];
    if (query.accountStatus) {
      filters.push({ user: { is: { status: query.accountStatus } } });
    }
    if (query.approvalStatus) {
      filters.push({
        user: { is: { status: { in: statusForApproval[query.approvalStatus] } } },
      });
    }
    if (search) {
      filters.push({
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { displayName: { contains: search, mode: 'insensitive' } },
          { registrationNumber: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search, mode: 'insensitive' } },
          { contactPerson: { contains: search, mode: 'insensitive' } },
          { contactEmail: { contains: search, mode: 'insensitive' } },
          {
            user: {
              is: { email: { contains: search, mode: 'insensitive' } },
            },
          },
        ],
      });
    }
    const where: Prisma.CompanyWhereInput =
      filters.length > 0 ? { AND: filters } : {};

    const [companies, total] = await this.prisma.$transaction([
      this.prisma.company.findMany({
        where,
        select: {
          id: true,
          name: true,
          displayName: true,
          registrationNumber: true,
          phone: true,
          contactPerson: true,
          contactEmail: true,
          createdAt: true,
          user: {
            select: { id: true, email: true, status: true, createdAt: true },
          },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.company.count({ where }),
    ]);

    const items = companies.map((company) => ({
      ...company,
      approvalStatus:
        company.user.status === UserStatus.PENDING_APPROVAL
          ? 'PENDING'
          : company.user.status === UserStatus.REJECTED
            ? 'REJECTED'
            : 'APPROVED',
    }));
    return { items, meta: this.pageMeta(page, limit, total) };
  }

  async getCompany(companyId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: {
        id: true,
        name: true,
        displayName: true,
        registrationNumber: true,
        phone: true,
        address: true,
        contactPerson: true,
        contactEmail: true,
        businessDescription: true,
        city: true,
        state: true,
        country: true,
        postalCode: true,
        taxRegistrationNumber: true,
        createdAt: true,
        updatedAt: true,
        user: {
          select: { id: true, email: true, status: true, createdAt: true },
        },
        companyApprovals: {
          select: {
            id: true,
            decision: true,
            remarks: true,
            createdAt: true,
            reviewer: { select: { id: true, email: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!company) throw new NotFoundException('Company not found');
    const { name, companyApprovals, ...profile } = company;
    return {
      ...profile,
      legalName: name,
      approvalHistory: companyApprovals,
    };
  }

  async getCompanyApprovalHistory(companyId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: { id: true },
    });
    if (!company) throw new NotFoundException('Company not found');

    return this.prisma.companyApproval.findMany({
      where: { companyId },
      select: {
        id: true,
        decision: true,
        remarks: true,
        createdAt: true,
        reviewer: { select: { id: true, email: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listUsers(query: AdminUsersQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const search = query.search?.trim();
    const where: Prisma.UserWhereInput = {
      ...(query.role && { role: query.role }),
      ...(query.status && { status: query.status }),
      ...(search && {
        OR: [
          { email: { contains: search, mode: 'insensitive' } },
          {
            company: {
              is: { name: { contains: search, mode: 'insensitive' } },
            },
          },
          {
            driverProfile: {
              is: { name: { contains: search, mode: 'insensitive' } },
            },
          },
        ],
      }),
    };
    const [items, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        select: ADMIN_USER_SELECT,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.user.count({ where }),
    ]);
    return { items, meta: this.pageMeta(page, limit, total) };
  }

  async getUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: ADMIN_USER_SELECT,
    });
    if (!user) throw new NotFoundException('User not found');
    return user;
  }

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
   * Verify and approve a driver onboarding submission.
   */
  async verifyDriver(
    driverProfileId: string,
    reviewerId: string,
  ) {
    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "driver_profiles"
        WHERE "id" = ${driverProfileId}::uuid
        FOR UPDATE
      `;

      const driver = await tx.driverProfile.findUnique({
        where: { id: driverProfileId },
        select: {
          id: true,
          userId: true,
          onboardingStatus: true,
          user: { select: { status: true } },
        },
      });

      if (!driver) {
        throw new NotFoundException('Driver profile not found');
      }

      if (driver.user.status !== 'PENDING_VERIFICATION') {
        throw new ConflictException(
          'Driver is not awaiting verification or its status has changed',
        );
      }

      if (driver.onboardingStatus !== 'PENDING_REVIEW') {
        throw new ConflictException(
          'Driver onboarding must be submitted for review before approval',
        );
      }

      const report = await this.eligibility.evaluateDriverByProfileId(
        driverProfileId,
        tx,
      );
      if (!report.canApproveDriverOnboarding) {
        throw new ConflictException(report.approvalBlockers.join('; '));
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
          onboardingStatus: 'APPROVED',
          rejectionReason: null,
          verifiedAt: new Date(),
          verifiedByUserId: reviewerId,
        },
      });

      await tx.driverVerificationHistory.create({
        data: {
          driverProfileId,
          actorUserId: reviewerId,
          decision: DriverVerificationDecision.APPROVED,
          reason: null,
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
    const trimmedRemarks = remarks.trim();
    if (!trimmedRemarks) {
      throw new BadRequestException('Rejection remarks are required');
    }

    return this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "driver_profiles"
        WHERE "id" = ${driverProfileId}::uuid
        FOR UPDATE
      `;

      const driver = await tx.driverProfile.findUnique({
        where: { id: driverProfileId },
        select: {
          id: true,
          userId: true,
          onboardingStatus: true,
          user: { select: { status: true } },
        },
      });

      if (!driver) {
        throw new NotFoundException('Driver profile not found');
      }

      if (driver.user.status !== 'PENDING_VERIFICATION') {
        throw new ConflictException(
          'Driver is not awaiting verification or its status has changed',
        );
      }

      if (driver.onboardingStatus !== 'PENDING_REVIEW') {
        throw new ConflictException(
          'Driver onboarding must be submitted for review before rejection',
        );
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

      await tx.driverProfile.update({
        where: { id: driverProfileId },
        data: {
          onboardingStatus: 'REJECTED',
          rejectionReason: trimmedRemarks,
          verifiedAt: null,
          verifiedByUserId: null,
        },
      });

      await tx.driverVerificationHistory.create({
        data: {
          driverProfileId,
          actorUserId: reviewerId,
          decision: DriverVerificationDecision.REJECTED,
          reason: trimmedRemarks,
        },
      });

      await tx.adminAuditLog.create({
        data: {
          actorUserId: reviewerId,
          targetUserId: driver.userId,
          targetEntity: 'DRIVER_PROFILE',
          targetEntityId: driverProfileId,
          action: 'DRIVER_REJECTED',
          details: trimmedRemarks,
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
  async getAuditLog(
    page = 1,
    limit = 20,
    filters: {
      search?: string;
      action?: AdminAuditAction;
      targetEntity?: AdminAuditTargetEntity;
    } = {},
  ) {
    const safePage = Math.max(1, Math.floor(Number(page) || 1));
    const safeLimit = Math.min(
      100,
      Math.max(1, Math.floor(Number(limit) || 20)),
    );

    const skip = (safePage - 1) * safeLimit;

    const search = filters.search?.trim();
    const where: Prisma.AdminAuditLogWhereInput = {
      ...(filters.action && { action: filters.action }),
      ...(filters.targetEntity && { targetEntity: filters.targetEntity }),
      ...(search && {
        OR: [
          { details: { contains: search, mode: 'insensitive' } },
          {
            actor: {
              is: { email: { contains: search, mode: 'insensitive' } },
            },
          },
          {
            target: {
              is: { email: { contains: search, mode: 'insensitive' } },
            },
          },
        ],
      }),
    };

    const [items, total] = await this.prisma.$transaction([
      this.prisma.adminAuditLog.findMany({
        where,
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
      this.prisma.adminAuditLog.count({ where }),
    ]);

    return {
      items,
      meta: this.pageMeta(safePage, safeLimit, total),
    };
  }

  private pageMeta(page: number, limit: number, total: number) {
    return {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit),
    };
  }
}
