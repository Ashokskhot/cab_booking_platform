import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import {
  AdminAuditAction,
  AdminAuditTargetEntity,
  ComplianceDocumentStatus,
  DocumentReviewDecision,
  VehicleReviewDecision,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { ComplianceService } from '../compliance/compliance.service.js';
import { effectiveDocumentStatus } from '../compliance/document-status.js';
import { OnboardingEligibilityService } from '../profiles/onboarding-eligibility.service.js';
import type { AdminDriversQueryDto } from './dto/admin-drivers-query.dto.js';
import type { AdminVehiclesQueryDto } from './dto/admin-vehicles-query.dto.js';
import type { AdminDocumentsQueryDto } from './dto/admin-documents-query.dto.js';

const COMPANY_PROFILE_SELECT = {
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
  user: { select: { email: true, status: true } },
} satisfies Prisma.CompanySelect;

const ADMIN_VEHICLE_SELECT = {
  id: true,
  driverProfileId: true,
  registrationNumber: true,
  vehicleType: true,
  manufacturer: true,
  model: true,
  manufacturingYear: true,
  seatingCapacity: true,
  fuelType: true,
  color: true,
  status: true,
  verificationStatus: true,
  verifiedAt: true,
  rejectionReason: true,
  replacesVehicleId: true,
  replacedBy: {
    select: {
      id: true,
      registrationNumber: true,
      status: true,
      verificationStatus: true,
      createdAt: true,
    },
  },
  createdAt: true,
  updatedAt: true,
  driver: {
    select: {
      id: true,
      name: true,
      user: { select: { id: true, email: true, status: true } },
    },
  },
  documents: {
    select: {
      id: true,
      documentType: true,
      status: true,
      mimeType: true,
      sizeBytes: true,
      expiresAt: true,
      submittedAt: true,
      rejectionReason: true,
      replacesDocumentId: true,
    },
    orderBy: { submittedAt: 'desc' as const },
  },
  reviewHistory: {
    select: {
      decision: true,
      reason: true,
      reviewedAt: true,
      reviewer: { select: { id: true, email: true } },
    },
    orderBy: { reviewedAt: 'desc' as const },
  },
} satisfies Prisma.VehicleSelect;

const ADMIN_DOCUMENT_SELECT = {
  id: true,
  driverProfileId: true,
  vehicleId: true,
  documentType: true,
  status: true,
  mimeType: true,
  sizeBytes: true,
  expiresAt: true,
  submittedAt: true,
  reviewedAt: true,
  rejectionReason: true,
  replacesDocumentId: true,
  replaces: {
    select: {
      id: true,
      status: true,
      rejectionReason: true,
      submittedAt: true,
      reviewedAt: true,
    },
  },
  replacedBy: {
    select: {
      id: true,
      status: true,
      submittedAt: true,
    },
  },
  createdAt: true,
  updatedAt: true,
  driverProfile: {
    select: {
      id: true,
      name: true,
      user: { select: { id: true, email: true, status: true } },
    },
  },
  vehicle: {
    select: {
      id: true,
      registrationNumber: true,
      status: true,
      driver: {
        select: {
          id: true,
          name: true,
          user: { select: { id: true, email: true } },
        },
      },
    },
  },
  reviews: {
    select: {
      decision: true,
      reason: true,
      reviewedAt: true,
      reviewer: { select: { id: true, email: true } },
    },
    orderBy: { reviewedAt: 'desc' as const },
  },
} satisfies Prisma.ComplianceDocumentSelect;

@Injectable()
export class ComplianceAdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly compliance: ComplianceService,
    private readonly eligibility: OnboardingEligibilityService,
  ) {}

  async getCompanyProfile(companyId: string) {
    const company = await this.prisma.company.findUnique({
      where: { id: companyId },
      select: COMPANY_PROFILE_SELECT,
    });

    if (!company) {
      throw new NotFoundException('Company profile not found');
    }

    const { name, ...profile } = company;
    return { ...profile, legalName: name };
  }

  async listDrivers(query: AdminDriversQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const where: Prisma.DriverProfileWhereInput = {
      user: { is: { role: 'DRIVER' } },
    };
    const filters: Prisma.DriverProfileWhereInput[] = [];

    if (query.accountStatus) {
      filters.push({ user: { is: { status: query.accountStatus } } });
    }
    if (query.onboardingStatus) {
      filters.push({ onboardingStatus: query.onboardingStatus });
    }
    if (query.verificationStatus === 'PENDING') {
      filters.push({
        AND: [
          { verifiedAt: null },
          { user: { is: { status: 'PENDING_VERIFICATION' } } },
        ],
      });
    } else if (query.verificationStatus === 'APPROVED') {
      filters.push({ verifiedAt: { not: null } });
    } else if (query.verificationStatus === 'REJECTED') {
      filters.push({ user: { is: { status: 'REJECTED' } } });
    }
    const search = query.search?.trim();
    if (search) {
      filters.push({
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { phone: { contains: search, mode: 'insensitive' } },
          {
            user: {
              is: { email: { contains: search, mode: 'insensitive' } },
            },
          },
          {
            vehicles: {
              some: {
                registrationNumber: { contains: search, mode: 'insensitive' },
              },
            },
          },
        ],
      });
    }
    if (filters.length > 0) where.AND = filters;

    const [drivers, total] = await this.prisma.$transaction([
      this.prisma.driverProfile.findMany({
        where,
        select: {
          id: true,
          name: true,
          phone: true,
          city: true,
          state: true,
          country: true,
          onboardingStatus: true,
          onboardingSubmittedAt: true,
          rejectionReason: true,
          verifiedAt: true,
          createdAt: true,
          updatedAt: true,
          user: { select: { id: true, email: true, status: true } },
          vehicles: {
            where: { status: 'CURRENT' },
            select: {
              id: true,
              registrationNumber: true,
              manufacturer: true,
              model: true,
              vehicleType: true,
              status: true,
              verificationStatus: true,
            },
          },
        },
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.driverProfile.count({ where }),
    ]);

    return {
      items: drivers.map((driver) => ({
        ...driver,
        verificationStatus: driver.verifiedAt ? 'APPROVED' : this.driverStatus(driver.user.status),
      })),
      meta: this.pageMeta(page, limit, total),
    };
  }

  async getDriver(driverProfileId: string) {
    const driver = await this.prisma.driverProfile.findUnique({
      where: { id: driverProfileId },
      select: {
        id: true,
        name: true,
        phone: true,
        profilePhotoRef: true,
        address: true,
        city: true,
        state: true,
        country: true,
        postalCode: true,
        drivingExperienceYears: true,
        languages: true,
        emergencyContactName: true,
        emergencyContactPhone: true,
        onboardingStatus: true,
        onboardingSubmittedAt: true,
        rejectionReason: true,
        verifiedAt: true,
        createdAt: true,
        updatedAt: true,
        user: { select: { id: true, email: true, status: true } },
        vehicles: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            registrationNumber: true,
            vehicleType: true,
            manufacturer: true,
            model: true,
            createdAt: true,
            verificationStatus: true,
            status: true,
            rejectionReason: true,
            replacesVehicleId: true,
          },
        },
        documents: {
          where: { vehicleId: null },
          select: {
            id: true,
            documentType: true,
            status: true,
            expiresAt: true,
            submittedAt: true,
            rejectionReason: true,
            replacesDocumentId: true,
            vehicleId: true,
          },
          orderBy: { submittedAt: 'desc' },
        },
        verificationHistory: {
          select: {
            id: true,
            decision: true,
            reason: true,
            createdAt: true,
            actor: { select: { id: true, email: true, role: true } },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!driver) {
      throw new NotFoundException('Driver profile not found');
    }

    const currentVehicle = driver.vehicles.find(
      (vehicle) => vehicle.status === 'CURRENT',
    );
    const vehicleDocuments = currentVehicle
      ? await this.prisma.complianceDocument.findMany({
          where: { vehicleId: currentVehicle.id },
          select: {
            id: true,
            documentType: true,
            status: true,
            expiresAt: true,
            submittedAt: true,
            rejectionReason: true,
            replacesDocumentId: true,
            vehicleId: true,
          },
          orderBy: { submittedAt: 'desc' },
        })
      : [];

    const [activity, eligibility] = await Promise.all([
      this.prisma.adminAuditLog.findMany({
        where: {
          targetEntity: 'DRIVER_PROFILE',
          targetEntityId: driver.id,
        },
        select: {
          id: true,
          action: true,
          details: true,
          createdAt: true,
          actor: { select: { id: true, email: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.eligibility.evaluateDriverByProfileId(driver.id),
    ]);

    return {
      ...driver,
      verificationStatus: driver.verifiedAt ? 'APPROVED' : this.driverStatus(driver.user.status),
      documents: driver.documents.map((document) => ({
        ...document,
        status: effectiveDocumentStatus(
          document.status,
          document.expiresAt,
        ),
      })),
      vehicleDocuments: vehicleDocuments.map((document) => ({
        ...document,
        status: effectiveDocumentStatus(
          document.status,
          document.expiresAt,
        ),
      })),
      eligibility,
      activity,
    };
  }

  async listVehicles(query: AdminVehiclesQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const filters: Prisma.VehicleWhereInput[] = [];
    if (query.status) filters.push({ status: query.status });
    if (query.verificationStatus) {
      filters.push({ verificationStatus: query.verificationStatus });
    }
    const search = query.search?.trim();
    if (search) {
      filters.push({
        OR: [
          { registrationNumber: { contains: search, mode: 'insensitive' } },
          { manufacturer: { contains: search, mode: 'insensitive' } },
          { model: { contains: search, mode: 'insensitive' } },
          {
            driver: {
              is: { name: { contains: search, mode: 'insensitive' } },
            },
          },
          {
            driver: {
              is: {
                user: {
                  is: { email: { contains: search, mode: 'insensitive' } },
                },
              },
            },
          },
        ],
      });
    }
    const where: Prisma.VehicleWhereInput =
      filters.length > 0 ? { AND: filters } : {};

    const [vehicles, total] = await this.prisma.$transaction([
      this.prisma.vehicle.findMany({
        where,
        select: ADMIN_VEHICLE_SELECT,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.vehicle.count({ where }),
    ]);

    return {
      items: vehicles.map((vehicle) => this.vehicleView(vehicle)),
      meta: this.pageMeta(page, limit, total),
    };
  }

  async getVehicle(vehicleId: string) {
    const vehicle = await this.prisma.vehicle.findUnique({
      where: { id: vehicleId },
      select: ADMIN_VEHICLE_SELECT,
    });

    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }

    const eligibility = await this.eligibility.evaluateVehicleById(vehicle.id);

    return {
      ...this.vehicleView(vehicle),
      eligibility,
    };
  }

  async approveVehicle(vehicleId: string, reviewerId: string) {
    await this.reviewVehicle(vehicleId, reviewerId, true);
    return this.getVehicle(vehicleId);
  }

  async rejectVehicle(vehicleId: string, reviewerId: string, reason: string) {
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      throw new BadRequestException('Rejection reason is required');
    }

    await this.reviewVehicle(vehicleId, reviewerId, false, trimmedReason);
    return this.getVehicle(vehicleId);
  }

  async listDocuments(query: AdminDocumentsQueryDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 20;
    const filters: Prisma.ComplianceDocumentWhereInput[] = [];
    if (query.documentType) {
      filters.push({ documentType: query.documentType });
    }
    if (query.status) {
      filters.push(this.documentStatusFilter(query.status));
    }
    const search = query.search?.trim();
    if (search) {
      filters.push({
        OR: [
          {
            driverProfile: {
              is: { name: { contains: search, mode: 'insensitive' } },
            },
          },
          {
            driverProfile: {
              is: {
                user: {
                  is: { email: { contains: search, mode: 'insensitive' } },
                },
              },
            },
          },
          {
            vehicle: {
              is: {
                registrationNumber: {
                  contains: search,
                  mode: 'insensitive',
                },
              },
            },
          },
        ],
      });
    }
    const where: Prisma.ComplianceDocumentWhereInput =
      filters.length > 0 ? { AND: filters } : {};

    const [documents, total] = await this.prisma.$transaction([
      this.prisma.complianceDocument.findMany({
        where,
        select: ADMIN_DOCUMENT_SELECT,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { submittedAt: 'desc' },
      }),
      this.prisma.complianceDocument.count({ where }),
    ]);

    return {
      items: documents.map((document) => this.documentView(document)),
      meta: this.pageMeta(page, limit, total),
    };
  }

  async getDocument(documentId: string) {
    const document = await this.prisma.complianceDocument.findUnique({
      where: { id: documentId },
      select: ADMIN_DOCUMENT_SELECT,
    });

    if (!document) {
      throw new NotFoundException('Compliance document not found');
    }

    return this.documentView(document);
  }

  async readDocumentContent(documentId: string) {
    return this.compliance.readAdminDocument(documentId);
  }

  async approveDocument(documentId: string, reviewerId: string) {
    await this.reviewDocument(documentId, reviewerId, true);
    return this.getDocument(documentId);
  }

  async rejectDocument(
    documentId: string,
    reviewerId: string,
    reason: string,
  ) {
    const trimmedReason = reason.trim();
    if (!trimmedReason) {
      throw new BadRequestException('Rejection reason is required');
    }

    await this.reviewDocument(documentId, reviewerId, false, trimmedReason);
    return this.getDocument(documentId);
  }

  private async reviewVehicle(
    vehicleId: string,
    reviewerId: string,
    approved: boolean,
    reason?: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "vehicles"
        WHERE "id" = ${vehicleId}::uuid
        FOR UPDATE
      `;

      const vehicle = await tx.vehicle.findUnique({
        where: { id: vehicleId },
        select: {
          id: true,
          driverProfileId: true,
          driver: { select: { userId: true } },
        },
      });
      if (!vehicle) throw new NotFoundException('Vehicle not found');

      await tx.$queryRaw`
        SELECT "id" FROM "driver_profiles"
        WHERE "id" = ${vehicle.driverProfileId}::uuid
        FOR UPDATE
      `;

      if (approved) {
        const eligibility = await this.eligibility.evaluateVehicleById(
          vehicleId,
          tx,
        );
        if (!eligibility.canApproveVehicle) {
          throw new ConflictException(
            eligibility.vehicleApprovalBlockers.join('; '),
          );
        }
      }

      const now = new Date();
      const result = await tx.vehicle.updateMany({
        where: {
          id: vehicleId,
          status: 'CURRENT',
          verificationStatus: 'PENDING',
        },
        data: {
          verificationStatus: approved ? 'APPROVED' : 'REJECTED',
          verifiedAt: approved ? now : null,
          verifiedByUserId: approved ? reviewerId : null,
          rejectionReason: approved ? null : reason,
        },
      });
      if (result.count !== 1) {
        throw new ConflictException(
          'Only a current vehicle pending review can be approved or rejected',
        );
      }

      await tx.vehicleReviewHistory.create({
        data: {
          vehicleId,
          reviewerUserId: reviewerId,
          decision: approved
            ? VehicleReviewDecision.APPROVED
            : VehicleReviewDecision.REJECTED,
          reason: approved ? null : reason,
        },
      });
      await tx.adminAuditLog.create({
        data: {
          actorUserId: reviewerId,
          targetUserId: vehicle.driver.userId,
          targetEntity: AdminAuditTargetEntity.VEHICLE,
          targetEntityId: vehicleId,
          action: approved
            ? AdminAuditAction.VEHICLE_APPROVED
            : AdminAuditAction.VEHICLE_REJECTED,
          details: null,
        },
      });
    });
  }

  private async reviewDocument(
    documentId: string,
    reviewerId: string,
    approved: boolean,
    reason?: string,
  ) {
    await this.prisma.$transaction(async (tx) => {
      const document = await tx.complianceDocument.findUnique({
        where: { id: documentId },
        select: {
          id: true,
          status: true,
          vehicleId: true,
          expiresAt: true,
          driverProfile: { select: { userId: true } },
          vehicle: {
            select: {
              driver: { select: { userId: true } },
            },
          },
        },
      });
      if (!document) {
        throw new NotFoundException('Compliance document not found');
      }

      if (
        approved &&
        document.expiresAt !== null &&
        document.expiresAt <= new Date()
      ) {
        throw new ConflictException('An expired document cannot be approved');
      }

      const targetUserId =
        document.driverProfile?.userId ?? document.vehicle?.driver.userId;
      if (!targetUserId) {
        throw new ConflictException('Document has no associated driver');
      }

      const result = await tx.complianceDocument.updateMany({
        where: {
          id: documentId,
          status: 'PENDING',
          ...(approved && {
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          }),
        },
        data: {
          status: approved ? 'APPROVED' : 'REJECTED',
          reviewedAt: new Date(),
          reviewedByUserId: reviewerId,
          rejectionReason: approved ? null : reason,
        },
      });
      if (result.count !== 1) {
        throw new ConflictException(
          'Only a pending, unexpired document can be approved or rejected',
        );
      }

      await tx.complianceDocumentReview.create({
        data: {
          documentId,
          reviewerUserId: reviewerId,
          decision: approved
            ? DocumentReviewDecision.APPROVED
            : DocumentReviewDecision.REJECTED,
          reason: approved ? null : reason,
        },
      });
      await tx.adminAuditLog.create({
        data: {
          actorUserId: reviewerId,
          targetUserId,
          targetEntity: AdminAuditTargetEntity.COMPLIANCE_DOCUMENT,
          targetEntityId: documentId,
          action: document.vehicleId
            ? approved
              ? AdminAuditAction.VEHICLE_DOCUMENT_APPROVED
              : AdminAuditAction.VEHICLE_DOCUMENT_REJECTED
            : approved
              ? AdminAuditAction.DRIVER_DOCUMENT_APPROVED
              : AdminAuditAction.DRIVER_DOCUMENT_REJECTED,
          details: null,
        },
      });
    });
  }

  private documentStatusFilter(
    status: ComplianceDocumentStatus,
  ): Prisma.ComplianceDocumentWhereInput {
    const now = new Date();
    if (status === 'EXPIRED') {
      return {
        OR: [
          { status: 'EXPIRED' },
          { status: 'APPROVED', expiresAt: { lte: now } },
        ],
      };
    }
    if (status === 'APPROVED') {
      return {
        status: 'APPROVED',
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      };
    }

    return { status };
  }

  private driverStatus(status: string) {
    if (status === 'REJECTED') return 'REJECTED';
    if (status === 'PENDING_VERIFICATION') return 'PENDING';
    return 'NOT_VERIFIED';
  }

  private vehicleView(vehicle: Prisma.VehicleGetPayload<{ select: typeof ADMIN_VEHICLE_SELECT }>) {
    const now = new Date();
    return {
      ...vehicle,
      documents: vehicle.documents.map((document) => ({
        ...document,
        status: effectiveDocumentStatus(document.status, document.expiresAt, now),
      })),
    };
  }

  private documentView(
    document: Prisma.ComplianceDocumentGetPayload<{
      select: typeof ADMIN_DOCUMENT_SELECT;
    }>,
  ) {
    return {
      ...document,
      status: effectiveDocumentStatus(document.status, document.expiresAt),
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
