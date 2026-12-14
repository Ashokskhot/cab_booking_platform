import { Injectable, NotFoundException } from '@nestjs/common';
import type { Prisma } from '../generated/prisma/client.js';
import {
  ComplianceDocumentStatus,
  ComplianceDocumentType,
  DriverOnboardingStatus,
  UserStatus,
  VehicleType,
  VehicleVerificationStatus,
} from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { effectiveDocumentStatus } from '../compliance/document-status.js';

export type PrismaClientOrTx = PrismaService | Prisma.TransactionClient;

export interface DocumentRequirementRule {
  documentType: ComplianceDocumentType;
  required: boolean;
  requiresExpiry: boolean;
  label: string;
}

export interface DocumentEligibilityItem {
  documentType: ComplianceDocumentType;
  label: string;
  required: boolean;
  requiresExpiry: boolean;
  documentId: string | null;
  status: ComplianceDocumentStatus | 'MISSING';
  expiresAt: Date | null;
  isExpired: boolean;
  rejectionReason: string | null;
  satisfiedForSubmission: boolean;
  satisfiedForApproval: boolean;
}

export interface VehicleEligibilitySummary {
  id: string;
  registrationNumber: string;
  vehicleType: VehicleType;
  verificationStatus: VehicleVerificationStatus;
  rejectionReason: string | null;
}

export interface VehicleEligibilityReport {
  vehicle: VehicleEligibilitySummary;
  documents: DocumentEligibilityItem[];
  canApproveVehicle: boolean;
  vehicleApprovalBlockers: string[];
}

export interface DriverEligibilityReport {
  driverProfileId: string;
  userId: string;
  accountStatus: UserStatus;
  onboardingStatus: DriverOnboardingStatus;
  profileComplete: boolean;
  missingProfileFields: string[];
  driverDocuments: DocumentEligibilityItem[];
  currentVehicle: VehicleEligibilitySummary | null;
  vehicleDocuments: DocumentEligibilityItem[];
  canSubmitOnboarding: boolean;
  submissionBlockers: string[];
  canApproveVehicle: boolean;
  vehicleApprovalBlockers: string[];
  canApproveDriverOnboarding: boolean;
  approvalBlockers: string[];
  dispatchEligible: boolean;
  dispatchBlockers: string[];
}

interface PolicyContext {
  vehicleType?: VehicleType | null;
  country?: string | null;
}

const DRIVER_DOCUMENT_RULES: readonly DocumentRequirementRule[] = [
  {
    documentType: ComplianceDocumentType.DRIVING_LICENCE,
    required: true,
    requiresExpiry: true,
    label: 'Driving licence',
  },
  {
    documentType: ComplianceDocumentType.IDENTITY_PROOF,
    required: true,
    requiresExpiry: false,
    label: 'Identity proof',
  },
];

const VEHICLE_DOCUMENT_RULES: readonly DocumentRequirementRule[] = [
  {
    documentType: ComplianceDocumentType.VEHICLE_REGISTRATION,
    required: true,
    requiresExpiry: false,
    label: 'Vehicle registration (RC)',
  },
  {
    documentType: ComplianceDocumentType.VEHICLE_INSURANCE,
    required: true,
    requiresExpiry: true,
    label: 'Vehicle insurance',
  },
  {
    documentType: ComplianceDocumentType.VEHICLE_PUC,
    required: true,
    requiresExpiry: true,
    label: 'Pollution Under Control (PUC)',
  },
  {
    documentType: ComplianceDocumentType.VEHICLE_FITNESS,
    required: true,
    requiresExpiry: true,
    label: 'Vehicle fitness certificate',
  },
  {
    documentType: ComplianceDocumentType.VEHICLE_PERMIT,
    required: true,
    requiresExpiry: true,
    label: 'Commercial vehicle permit',
  },
];

const MANDATORY_PROFILE_FIELDS: ReadonlyArray<{
  key: string;
  label: string;
  isPresent: (profile: {
    name: string;
    phone: string;
    address: string | null;
    city: string | null;
    state: string | null;
    country: string | null;
    postalCode: string | null;
    drivingExperienceYears: number | null;
    emergencyContactName: string | null;
    emergencyContactPhone: string | null;
  }) => boolean;
}> = [
  { key: 'fullName', label: 'Full name', isPresent: (p) => hasText(p.name) },
  { key: 'phone', label: 'Phone number', isPresent: (p) => hasText(p.phone) },
  { key: 'address', label: 'Address', isPresent: (p) => hasText(p.address) },
  { key: 'city', label: 'City', isPresent: (p) => hasText(p.city) },
  { key: 'state', label: 'State', isPresent: (p) => hasText(p.state) },
  { key: 'country', label: 'Country', isPresent: (p) => hasText(p.country) },
  {
    key: 'postalCode',
    label: 'Postal code',
    isPresent: (p) => hasText(p.postalCode),
  },
  {
    key: 'drivingExperienceYears',
    label: 'Driving experience',
    isPresent: (p) =>
      p.drivingExperienceYears !== null && p.drivingExperienceYears >= 0,
  },
  {
    key: 'emergencyContactName',
    label: 'Emergency contact name',
    isPresent: (p) => hasText(p.emergencyContactName),
  },
  {
    key: 'emergencyContactPhone',
    label: 'Emergency contact phone',
    isPresent: (p) => hasText(p.emergencyContactPhone),
  },
];

function hasText(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.trim().length > 0;
}

@Injectable()
export class OnboardingEligibilityService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * Returns mandatory document policies.
   * Structured with a policy context so future phases can specialize
   * requirements by vehicleType or operating jurisdiction.
   */
  getDriverDocumentPolicy(context?: PolicyContext): readonly DocumentRequirementRule[] {
    void context;
    return DRIVER_DOCUMENT_RULES;
  }

  getVehicleDocumentPolicy(context?: PolicyContext): readonly DocumentRequirementRule[] {
    void context;
    return VEHICLE_DOCUMENT_RULES;
  }

  async evaluateVehicleById(
    vehicleId: string,
    client: PrismaClientOrTx = this.prisma,
    now = new Date(),
  ): Promise<VehicleEligibilityReport> {
    const vehicle = await client.vehicle.findUnique({
      where: { id: vehicleId },
      select: {
        id: true,
        registrationNumber: true,
        vehicleType: true,
        status: true,
        verificationStatus: true,
        rejectionReason: true,
        driver: {
          select: {
            country: true,
          },
        },
        documents: {
          where: { status: { not: 'REPLACED' } },
          select: {
            id: true,
            documentType: true,
            status: true,
            expiresAt: true,
            rejectionReason: true,
          },
          orderBy: { submittedAt: 'desc' },
        },
      },
    });

    if (!vehicle) {
      throw new NotFoundException('Vehicle not found');
    }

    const rules = this.getVehicleDocumentPolicy({
      vehicleType: vehicle.vehicleType,
      country: vehicle.driver.country,
    });
    const documents = this.evaluateDocuments(rules, vehicle.documents, now);
    const vehicleApprovalBlockers: string[] = [];

    if (vehicle.status !== 'CURRENT') {
      vehicleApprovalBlockers.push('Only a current vehicle can be approved');
    }

    for (const doc of documents) {
      if (!doc.required) continue;
      if (!doc.satisfiedForApproval) {
        vehicleApprovalBlockers.push(this.approvalBlockerMessage(doc));
      }
    }

    return {
      vehicle: {
        id: vehicle.id,
        registrationNumber: vehicle.registrationNumber,
        vehicleType: vehicle.vehicleType,
        verificationStatus: vehicle.verificationStatus,
        rejectionReason: vehicle.rejectionReason,
      },
      documents,
      canApproveVehicle: vehicleApprovalBlockers.length === 0,
      vehicleApprovalBlockers,
    };
  }

  async evaluateDriverByProfileId(
    driverProfileId: string,
    client: PrismaClientOrTx = this.prisma,
    now = new Date(),
  ): Promise<DriverEligibilityReport> {
    const profile = await client.driverProfile.findUnique({
      where: { id: driverProfileId },
      select: {
        id: true,
        userId: true,
        name: true,
        phone: true,
        address: true,
        city: true,
        state: true,
        country: true,
        postalCode: true,
        drivingExperienceYears: true,
        emergencyContactName: true,
        emergencyContactPhone: true,
        onboardingStatus: true,
        user: {
          select: {
            status: true,
          },
        },
        documents: {
          where: {
            status: { not: 'REPLACED' },
            vehicleId: null,
          },
          select: {
            id: true,
            documentType: true,
            status: true,
            expiresAt: true,
            rejectionReason: true,
          },
          orderBy: { submittedAt: 'desc' },
        },
        vehicles: {
          where: { status: 'CURRENT' },
          take: 1,
          select: {
            id: true,
            registrationNumber: true,
            vehicleType: true,
            verificationStatus: true,
            rejectionReason: true,
            documents: {
              where: { status: { not: 'REPLACED' } },
              select: {
                id: true,
                documentType: true,
                status: true,
                expiresAt: true,
                rejectionReason: true,
              },
              orderBy: { submittedAt: 'desc' },
            },
          },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException('Driver profile not found');
    }

    const missingProfileFields = MANDATORY_PROFILE_FIELDS.filter(
      (field) => !field.isPresent(profile),
    ).map((field) => field.key);
    const missingProfileLabels = MANDATORY_PROFILE_FIELDS.filter(
      (field) => !field.isPresent(profile),
    ).map((field) => field.label);
    const profileComplete = missingProfileFields.length === 0;

    const driverRules = this.getDriverDocumentPolicy({
      country: profile.country,
    });
    const driverDocuments = this.evaluateDocuments(
      driverRules,
      profile.documents,
      now,
    );

    const vehicleRecord = profile.vehicles[0] ?? null;
    const currentVehicle: VehicleEligibilitySummary | null = vehicleRecord
      ? {
          id: vehicleRecord.id,
          registrationNumber: vehicleRecord.registrationNumber,
          vehicleType: vehicleRecord.vehicleType,
          verificationStatus: vehicleRecord.verificationStatus,
          rejectionReason: vehicleRecord.rejectionReason,
        }
      : null;

    const vehicleRules = this.getVehicleDocumentPolicy({
      vehicleType: vehicleRecord?.vehicleType ?? null,
      country: profile.country,
    });
    const vehicleDocuments = this.evaluateDocuments(
      vehicleRules,
      vehicleRecord?.documents ?? [],
      now,
    );

    const submissionBlockers: string[] = [];
    if (!profileComplete) {
      submissionBlockers.push(
        `Complete required profile fields: ${missingProfileLabels.join(', ')}`,
      );
    }
    for (const doc of driverDocuments) {
      if (doc.required && !doc.satisfiedForSubmission) {
        submissionBlockers.push(this.submissionBlockerMessage(doc));
      }
    }
    if (!currentVehicle) {
      submissionBlockers.push('Register a current vehicle');
    } else {
      for (const doc of vehicleDocuments) {
        if (doc.required && !doc.satisfiedForSubmission) {
          submissionBlockers.push(this.submissionBlockerMessage(doc));
        }
      }
    }

    const vehicleApprovalBlockers: string[] = [];
    if (!currentVehicle) {
      vehicleApprovalBlockers.push('No current vehicle registered');
    } else {
      for (const doc of vehicleDocuments) {
        if (doc.required && !doc.satisfiedForApproval) {
          vehicleApprovalBlockers.push(this.approvalBlockerMessage(doc));
        }
      }
    }

    const approvalBlockers: string[] = [];
    if (!profileComplete) {
      approvalBlockers.push(
        `Driver profile is incomplete: ${missingProfileLabels.join(', ')}`,
      );
    }
    for (const doc of driverDocuments) {
      if (doc.required && !doc.satisfiedForApproval) {
        approvalBlockers.push(this.approvalBlockerMessage(doc));
      }
    }
    if (!currentVehicle) {
      approvalBlockers.push('Driver must have a registered current vehicle');
    } else {
      for (const doc of vehicleDocuments) {
        if (doc.required && !doc.satisfiedForApproval) {
          approvalBlockers.push(this.approvalBlockerMessage(doc));
        }
      }
      if (currentVehicle.verificationStatus !== 'APPROVED') {
        approvalBlockers.push(
          `Current vehicle (${currentVehicle.registrationNumber}) must be approved`,
        );
      }
    }

    const dispatchBlockers: string[] = [];
    if (profile.user.status !== 'ACTIVE') {
      dispatchBlockers.push('Driver account must be active');
    }
    if (profile.onboardingStatus !== 'APPROVED') {
      dispatchBlockers.push('Driver onboarding must be approved by an administrator');
    }
    for (const blocker of approvalBlockers) {
      if (!dispatchBlockers.includes(blocker)) {
        dispatchBlockers.push(blocker);
      }
    }

    return {
      driverProfileId: profile.id,
      userId: profile.userId,
      accountStatus: profile.user.status,
      onboardingStatus: profile.onboardingStatus,
      profileComplete,
      missingProfileFields,
      driverDocuments,
      currentVehicle,
      vehicleDocuments,
      canSubmitOnboarding: submissionBlockers.length === 0,
      submissionBlockers,
      canApproveVehicle: vehicleApprovalBlockers.length === 0,
      vehicleApprovalBlockers,
      canApproveDriverOnboarding: approvalBlockers.length === 0,
      approvalBlockers,
      dispatchEligible: dispatchBlockers.length === 0,
      dispatchBlockers,
    };
  }

  private evaluateDocuments(
    rules: readonly DocumentRequirementRule[],
    records: ReadonlyArray<{
      id: string;
      documentType: ComplianceDocumentType;
      status: ComplianceDocumentStatus;
      expiresAt: Date | null;
      rejectionReason: string | null;
    }>,
    now: Date,
  ): DocumentEligibilityItem[] {
    const byType = new Map<
      ComplianceDocumentType,
      (typeof records)[number]
    >();
    for (const record of records) {
      if (!byType.has(record.documentType)) {
        byType.set(record.documentType, record);
      }
    }

    return rules.map((rule) => {
      const record = byType.get(rule.documentType);
      if (!record) {
        return {
          documentType: rule.documentType,
          label: rule.label,
          required: rule.required,
          requiresExpiry: rule.requiresExpiry,
          documentId: null,
          status: 'MISSING',
          expiresAt: null,
          isExpired: false,
          rejectionReason: null,
          satisfiedForSubmission: !rule.required,
          satisfiedForApproval: !rule.required,
        };
      }

      const effectiveStatus = effectiveDocumentStatus(
        record.status,
        record.expiresAt,
        now,
      );
      const isExpired =
        effectiveStatus === 'EXPIRED' ||
        (record.expiresAt !== null && record.expiresAt <= now);
      const missingRequiredExpiry =
        rule.requiresExpiry && record.expiresAt === null;

      const satisfiedForSubmission =
        (effectiveStatus === 'PENDING' || effectiveStatus === 'APPROVED') &&
        !isExpired &&
        !missingRequiredExpiry;

      const satisfiedForApproval =
        effectiveStatus === 'APPROVED' &&
        !isExpired &&
        !missingRequiredExpiry;

      return {
        documentType: rule.documentType,
        label: rule.label,
        required: rule.required,
        requiresExpiry: rule.requiresExpiry,
        documentId: record.id,
        status: effectiveStatus,
        expiresAt: record.expiresAt,
        isExpired,
        rejectionReason: record.rejectionReason,
        satisfiedForSubmission,
        satisfiedForApproval,
      };
    });
  }

  private submissionBlockerMessage(doc: DocumentEligibilityItem): string {
    if (doc.status === 'MISSING') {
      return `Upload required document: ${doc.label}`;
    }
    if (doc.status === 'REJECTED') {
      return `Resubmit rejected document: ${doc.label}`;
    }
    if (doc.isExpired) {
      return `Upload an unexpired ${doc.label}`;
    }
    if (doc.requiresExpiry && doc.expiresAt === null) {
      return `Provide a valid expiry date for ${doc.label}`;
    }
    return `Document ${doc.label} is not ready for submission`;
  }

  private approvalBlockerMessage(doc: DocumentEligibilityItem): string {
    if (doc.status === 'MISSING') {
      return `${doc.label} has not been uploaded`;
    }
    if (doc.status === 'PENDING') {
      return `${doc.label} is pending admin approval`;
    }
    if (doc.status === 'REJECTED') {
      return `${doc.label} was rejected and must be resubmitted and approved`;
    }
    if (doc.isExpired) {
      return `${doc.label} has expired`;
    }
    if (doc.requiresExpiry && doc.expiresAt === null) {
      return `${doc.label} is missing an expiry date`;
    }
    return `${doc.label} must be approved`;
  }
}
