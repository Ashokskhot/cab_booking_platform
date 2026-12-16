import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { ComplianceDocumentType } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { DOCUMENT_STORAGE } from './document-storage.js';
import type { DocumentStorage } from './document-storage.js';
import type {
  UploadedDocumentFile,
  UploadComplianceDocumentDto,
} from './dto/upload-compliance-document.dto.js';
import { effectiveDocumentStatus } from './document-status.js';

export const MAX_DOCUMENT_SIZE_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
]);

const DOCUMENT_SELECT = {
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
  createdAt: true,
  updatedAt: true,
} satisfies Prisma.ComplianceDocumentSelect;

type DocumentRecord = Prisma.ComplianceDocumentGetPayload<{
  select: typeof DOCUMENT_SELECT;
}>;

type DocumentOwner =
  | { driverProfileId: string; vehicleId: null }
  | { driverProfileId: null; vehicleId: string };

const DRIVER_DOCUMENT_TYPES = new Set<ComplianceDocumentType>([
  ComplianceDocumentType.DRIVING_LICENCE,
  ComplianceDocumentType.IDENTITY_PROOF,
  ComplianceDocumentType.ADDRESS_PROOF,
  ComplianceDocumentType.PAN,
  ComplianceDocumentType.OTHER_DRIVER,
]);

const VEHICLE_DOCUMENT_TYPES = new Set<ComplianceDocumentType>([
  ComplianceDocumentType.VEHICLE_REGISTRATION,
  ComplianceDocumentType.VEHICLE_INSURANCE,
  ComplianceDocumentType.VEHICLE_FITNESS,
  ComplianceDocumentType.VEHICLE_PERMIT,
  ComplianceDocumentType.VEHICLE_PUC,
]);

const DOCUMENT_TYPES_WITH_EXPIRY = new Set<ComplianceDocumentType>([
  ComplianceDocumentType.DRIVING_LICENCE,
  ComplianceDocumentType.VEHICLE_INSURANCE,
  ComplianceDocumentType.VEHICLE_FITNESS,
  ComplianceDocumentType.VEHICLE_PERMIT,
  ComplianceDocumentType.VEHICLE_PUC,
]);

@Injectable()
export class ComplianceService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(DOCUMENT_STORAGE) private readonly storage: DocumentStorage,
  ) {}

  async uploadDriverDocument(
    userId: string,
    dto: UploadComplianceDocumentDto,
    file: UploadedDocumentFile,
  ) {
    if (!DRIVER_DOCUMENT_TYPES.has(dto.documentType)) {
      throw new BadRequestException('Document type is not valid for a driver profile');
    }

    const profile = await this.prisma.driverProfile.findUnique({
      where: { userId },
      select: { id: true, onboardingStatus: true },
    });

    if (!profile) {
      throw new NotFoundException('Driver profile not found');
    }

    return this.storeDocument(
      profile.id,
      profile.onboardingStatus,
      { driverProfileId: profile.id, vehicleId: null },
      dto,
      file,
    );
  }

  async uploadVehicleDocument(
    userId: string,
    dto: UploadComplianceDocumentDto,
    file: UploadedDocumentFile,
  ) {
    if (!VEHICLE_DOCUMENT_TYPES.has(dto.documentType)) {
      throw new BadRequestException('Document type is not valid for a vehicle');
    }

    const vehicle = await this.prisma.vehicle.findFirst({
      where: {
        status: 'CURRENT',
        driver: { is: { userId } },
      },
      select: {
        id: true,
        driverProfileId: true,
        driver: { select: { onboardingStatus: true } },
      },
    });

    if (!vehicle) {
      throw new NotFoundException('Current vehicle not found');
    }

    return this.storeDocument(
      vehicle.driverProfileId,
      vehicle.driver.onboardingStatus,
      { driverProfileId: null, vehicleId: vehicle.id },
      dto,
      file,
    );
  }

  async listDriverDocuments(userId: string) {
    const profile = await this.prisma.driverProfile.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!profile) {
      throw new NotFoundException('Driver profile not found');
    }

    const documents = await this.prisma.complianceDocument.findMany({
      where: {
        OR: [
          { driverProfileId: profile.id },
          { vehicle: { is: { driverProfileId: profile.id } } },
        ],
      },
      select: DOCUMENT_SELECT,
      orderBy: { submittedAt: 'desc' },
    });

    return documents.map((document) => this.documentView(document));
  }

  async listCurrentVehicleDocuments(userId: string) {
    const vehicle = await this.prisma.vehicle.findFirst({
      where: {
        status: 'CURRENT',
        driver: { is: { userId } },
      },
      select: { id: true },
    });

    if (!vehicle) {
      throw new NotFoundException('Current vehicle not found');
    }

    const documents = await this.prisma.complianceDocument.findMany({
      where: { vehicleId: vehicle.id },
      select: DOCUMENT_SELECT,
      orderBy: { submittedAt: 'desc' },
    });

    return documents.map((document) => this.documentView(document));
  }

  async getDriverDocument(userId: string, documentId: string) {
    const document = await this.findOwnedDocument(userId, documentId);
    return this.documentView(document);
  }

  async readDriverDocument(userId: string, documentId: string) {
    const document = await this.findOwnedDocument(userId, documentId);
    return {
      contents: await this.storage.read(document.storageKey),
      mimeType: document.mimeType,
    };
  }

  async readVehicleDocument(userId: string, documentId: string) {
    const document = await this.findOwnedDocument(userId, documentId);
    if (!document.vehicleId) {
      throw new NotFoundException('Vehicle compliance document not found');
    }

    return {
      contents: await this.storage.read(document.storageKey),
      mimeType: document.mimeType,
    };
  }

  async readAdminDocument(documentId: string) {
    const document = await this.prisma.complianceDocument.findUnique({
      where: { id: documentId },
      select: { storageKey: true, mimeType: true },
    });

    if (!document) {
      throw new NotFoundException('Compliance document not found');
    }

    return {
      contents: await this.storage.read(document.storageKey),
      mimeType: document.mimeType,
    };
  }

  private async storeDocument(
    driverProfileId: string,
    initialOnboardingStatus: string | undefined,
    owner: DocumentOwner,
    dto: UploadComplianceDocumentDto,
    file: UploadedDocumentFile,
  ) {
    const mimeType = this.validateFile(file);
    const expiresAt = this.parseExpiry(dto);
    const ownerWhere = owner.driverProfileId
      ? { driverProfileId: owner.driverProfileId, vehicleId: null }
      : { vehicleId: owner.vehicleId, driverProfileId: null };

    if (initialOnboardingStatus === 'PENDING_REVIEW') {
      const existingDocument = await this.prisma.complianceDocument.findFirst({
        where: {
          ...ownerWhere,
          documentType: dto.documentType,
          status: { not: 'REPLACED' },
        },
        orderBy: { submittedAt: 'desc' },
        select: { status: true },
      });

      if (!existingDocument || existingDocument.status !== 'REJECTED') {
        throw new ConflictException(
          'Submitted onboarding information cannot be modified while under review',
        );
      }
    }

    const storageKey = randomUUID();

    // Persist bytes outside the database transaction so I/O never holds row locks.
    await this.storage.save(storageKey, file.buffer);
    try {
      const document = await this.prisma.$transaction(async (tx) => {
        await tx.$queryRaw`
          SELECT "id" FROM "driver_profiles"
          WHERE "id" = ${driverProfileId}::uuid
          FOR UPDATE
        `;

        const profile = await tx.driverProfile.findUnique({
          where: { id: driverProfileId },
          select: { id: true, onboardingStatus: true },
        });

        if (!profile) {
          throw new NotFoundException('Driver profile not found');
        }

        if (owner.vehicleId) {
          const currentVehicle = await tx.vehicle.findFirst({
            where: {
              id: owner.vehicleId,
              driverProfileId,
              status: 'CURRENT',
            },
            select: { id: true },
          });

          if (!currentVehicle) {
            throw new NotFoundException('Current vehicle not found');
          }
        }

        const previous = await tx.complianceDocument.findFirst({
          where: {
            ...ownerWhere,
            documentType: dto.documentType,
            status: { not: 'REPLACED' },
          },
          orderBy: { submittedAt: 'desc' },
          select: { id: true, status: true },
        });

        // While under review, allow replacement strictly for an existing REJECTED document.
        if (profile.onboardingStatus === 'PENDING_REVIEW') {
          if (!previous || previous.status !== 'REJECTED') {
            throw new ConflictException(
              'Submitted onboarding information cannot be modified while under review',
            );
          }
        }

        if (previous) {
          await tx.complianceDocument.updateMany({
            where: {
              ...ownerWhere,
              documentType: dto.documentType,
              status: { not: 'REPLACED' },
            },
            data: { status: 'REPLACED' },
          });
        }

        return tx.complianceDocument.create({
          data: {
            ...owner,
            documentType: dto.documentType,
            status: 'PENDING',
            storageKey,
            mimeType,
            sizeBytes: file.size,
            expiresAt,
            replacesDocumentId: previous?.id,
          },
          select: DOCUMENT_SELECT,
        });
      });

      return this.documentView(document);
    } catch (error) {
      try {
        await this.storage.remove(storageKey);
      } catch (cleanupError) {
        throw new AggregateError(
          [error, cleanupError],
          'Document persistence failed and stored content cleanup also failed',
        );
      }

      this.throwForUniqueConstraint(error);
    }
  }

  private validateFile(file: UploadedDocumentFile): string {
    if (!file || !Buffer.isBuffer(file.buffer) || file.size < 1) {
      throw new BadRequestException('A non-empty document file is required');
    }

    if (file.size > MAX_DOCUMENT_SIZE_BYTES || file.buffer.length !== file.size) {
      throw new BadRequestException('Document exceeds the 10 MiB size limit');
    }

    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException('Only PDF, JPEG and PNG documents are accepted');
    }

    const matchesMime =
      (file.mimetype === 'application/pdf' &&
        file.buffer.subarray(0, 5).toString('ascii') === '%PDF-') ||
      (file.mimetype === 'image/jpeg' &&
        file.buffer[0] === 0xff &&
        file.buffer[1] === 0xd8 &&
        file.buffer[2] === 0xff) ||
      (file.mimetype === 'image/png' &&
        file.buffer.subarray(0, 8).equals(
          Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
        ));

    if (!matchesMime) {
      throw new BadRequestException('Document content does not match its file type');
    }

    return file.mimetype;
  }

  private parseExpiry(dto: UploadComplianceDocumentDto): Date | null {
    const expiresAt = dto.expiresAt ? new Date(dto.expiresAt) : null;

    if (expiresAt && Number.isNaN(expiresAt.getTime())) {
      throw new BadRequestException('Expiry date is invalid');
    }

    if (DOCUMENT_TYPES_WITH_EXPIRY.has(dto.documentType) && !expiresAt) {
      throw new BadRequestException('Expiry date is required for this document type');
    }

    return expiresAt;
  }


  private async findOwnedDocument(userId: string, documentId: string) {
    const profile = await this.prisma.driverProfile.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!profile) {
      throw new NotFoundException('Driver profile not found');
    }

    const document = await this.prisma.complianceDocument.findFirst({
      where: {
        id: documentId,
        OR: [
          { driverProfileId: profile.id },
          { vehicle: { is: { driverProfileId: profile.id } } },
        ],
      },
      select: { ...DOCUMENT_SELECT, storageKey: true },
    });

    if (!document) {
      throw new NotFoundException('Compliance document not found');
    }

    return document;
  }

  private documentView(document: DocumentRecord) {
    return {
      id: document.id,
      driverProfileId: document.driverProfileId,
      vehicleId: document.vehicleId,
      documentType: document.documentType,
      status: effectiveDocumentStatus(document.status, document.expiresAt),
      mimeType: document.mimeType,
      sizeBytes: document.sizeBytes,
      expiresAt: document.expiresAt,
      submittedAt: document.submittedAt,
      reviewedAt: document.reviewedAt,
      rejectionReason: document.rejectionReason,
      replacesDocumentId: document.replacesDocumentId,
      createdAt: document.createdAt,
      updatedAt: document.updatedAt,
    };
  }

  private throwForUniqueConstraint(error: unknown): never {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === 'P2002'
    ) {
      throw new ConflictException(
        'A current document of this type already exists',
      );
    }

    throw error;
  }
}
