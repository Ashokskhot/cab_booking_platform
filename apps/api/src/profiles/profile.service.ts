import {
  Injectable,
  NotFoundException,
  ConflictException,
} from '@nestjs/common';
import { Prisma } from '../generated/prisma/client.js';
import { DriverVerificationDecision } from '../generated/prisma/enums.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { UpdateCompanyProfileDto } from './dto/update-company-profile.dto.js';
import type { UpdateDriverProfileDto } from './dto/update-driver-profile.dto.js';
import { OnboardingEligibilityService } from './onboarding-eligibility.service.js';

@Injectable()
export class ProfileService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly eligibility?: OnboardingEligibilityService,
  ) {}

  async getCompanyProfile(userId: string) {
    const company = await this.prisma.company.findUnique({
      where: { userId },
    });

    if (!company) {
      throw new NotFoundException('Company profile not found');
    }

    return this.companyView(company);
  }

  async updateCompanyProfile(userId: string, dto: UpdateCompanyProfileDto) {
    const existing = await this.prisma.company.findUnique({
      where: { userId },
      select: { id: true },
    });

    if (!existing) {
      throw new NotFoundException('Company profile not found');
    }

    const data: Prisma.CompanyUpdateInput = {};
    if (dto.legalName !== undefined) data.name = dto.legalName.trim();
    if (dto.displayName !== undefined) data.displayName = this.trimOrNull(dto.displayName);
    if (dto.registrationNumber !== undefined) {
      data.registrationNumber = this.normalizeIdentifier(dto.registrationNumber);
    }
    if (dto.contactPerson !== undefined) data.contactPerson = this.trimOrNull(dto.contactPerson);
    if (dto.contactEmail !== undefined) data.contactEmail = this.trimOrNull(dto.contactEmail)?.toLowerCase() ?? null;
    if (dto.phone !== undefined) data.phone = dto.phone.trim();
    if (dto.businessDescription !== undefined) data.businessDescription = this.trimOrNull(dto.businessDescription);
    if (dto.address !== undefined) data.address = dto.address.trim();
    if (dto.city !== undefined) data.city = this.trimOrNull(dto.city);
    if (dto.state !== undefined) data.state = this.trimOrNull(dto.state);
    if (dto.country !== undefined) data.country = this.trimOrNull(dto.country);
    if (dto.postalCode !== undefined) data.postalCode = this.trimOrNull(dto.postalCode);
    if (dto.taxRegistrationNumber !== undefined) {
      data.taxRegistrationNumber = this.normalizeIdentifier(dto.taxRegistrationNumber);
    }

    try {
      const company = await this.prisma.company.update({
        where: { userId },
        data,
      });

      return this.companyView(company);
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        throw new ConflictException(
          'A company registration or tax identifier is already in use',
        );
      }

      throw error;
    }
  }

  async getDriverProfile(userId: string) {
    const profile = await this.prisma.driverProfile.findUnique({
      where: { userId },
    });

    if (!profile) {
      throw new NotFoundException('Driver profile not found');
    }

    return this.driverView(profile);
  }

  async updateDriverProfile(userId: string, dto: UpdateDriverProfileDto) {
    const data: Prisma.DriverProfileUpdateInput = {};
    if (dto.fullName !== undefined) data.name = dto.fullName.trim();
    if (dto.phone !== undefined) data.phone = dto.phone.trim();
    if (dto.profilePhotoRef !== undefined) data.profilePhotoRef = dto.profilePhotoRef;
    if (dto.address !== undefined) data.address = this.trimOrNull(dto.address);
    if (dto.city !== undefined) data.city = this.trimOrNull(dto.city);
    if (dto.state !== undefined) data.state = this.trimOrNull(dto.state);
    if (dto.country !== undefined) data.country = this.trimOrNull(dto.country);
    if (dto.postalCode !== undefined) data.postalCode = this.trimOrNull(dto.postalCode);
    if (dto.drivingExperienceYears !== undefined) {
      data.drivingExperienceYears = dto.drivingExperienceYears;
    }
    if (dto.languages !== undefined) {
      data.languages = dto.languages.map((language) => language.trim()).filter(Boolean);
    }
    if (dto.emergencyContactName !== undefined) {
      data.emergencyContactName = this.trimOrNull(dto.emergencyContactName);
    }
    if (dto.emergencyContactPhone !== undefined) {
      data.emergencyContactPhone = this.trimOrNull(dto.emergencyContactPhone);
    }

    const profile = await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "driver_profiles"
        WHERE "user_id" = ${userId}::uuid
        FOR UPDATE
      `;

      const existing = await tx.driverProfile.findUnique({
        where: { userId },
        select: { id: true, onboardingStatus: true },
      });

      if (!existing) {
        throw new NotFoundException('Driver profile not found');
      }

      if (existing.onboardingStatus === 'PENDING_REVIEW') {
        throw new ConflictException(
          'Submitted onboarding information cannot be modified while under review',
        );
      }

      return tx.driverProfile.update({
        where: { userId },
        data,
      });
    });

    return this.driverView(profile);
  }

  async getDriverOnboarding(userId: string) {
    const profile = await this.prisma.driverProfile.findUnique({
      where: { userId },
      select: {
        id: true,
        onboardingStatus: true,
        onboardingSubmittedAt: true,
        rejectionReason: true,
        verifiedAt: true,
        user: {
          select: {
            status: true,
          },
        },
        verificationHistory: {
          select: {
            id: true,
            decision: true,
            reason: true,
            createdAt: true,
            actor: {
              select: {
                id: true,
                role: true,
              },
            },
          },
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!profile) {
      throw new NotFoundException('Driver profile not found');
    }

    const eligibility = await this.requireEligibility().evaluateDriverByProfileId(
      profile.id,
    );

    return {
      driverProfileId: profile.id,
      accountStatus: profile.user.status,
      onboardingStatus: profile.onboardingStatus,
      onboardingSubmittedAt: profile.onboardingSubmittedAt,
      rejectionReason: profile.rejectionReason,
      verifiedAt: profile.verifiedAt,
      verificationHistory: profile.verificationHistory,
      eligibility,
    };
  }

  async submitDriverOnboarding(userId: string) {
    await this.prisma.$transaction(async (tx) => {
      await tx.$queryRaw`
        SELECT "id" FROM "driver_profiles"
        WHERE "user_id" = ${userId}::uuid
        FOR UPDATE
      `;

      const profile = await tx.driverProfile.findUnique({
        where: { userId },
        select: {
          id: true,
          userId: true,
          onboardingStatus: true,
          user: {
            select: {
              status: true,
            },
          },
        },
      });

      if (!profile) {
        throw new NotFoundException('Driver profile not found');
      }

      if (profile.user.status === 'SUSPENDED') {
        throw new ConflictException('Suspended accounts cannot submit onboarding');
      }

      if (
        profile.onboardingStatus !== 'PENDING_SUBMISSION' &&
        profile.onboardingStatus !== 'REJECTED'
      ) {
        throw new ConflictException(
          'Driver onboarding can only be submitted when pending submission or rejected',
        );
      }

      const report = await this.requireEligibility().evaluateDriverByProfileId(
        profile.id,
        tx,
      );

      if (!report.canSubmitOnboarding) {
        throw new ConflictException(report.submissionBlockers.join('; '));
      }

      const decision =
        profile.onboardingStatus === 'REJECTED'
          ? DriverVerificationDecision.RESUBMITTED
          : DriverVerificationDecision.SUBMITTED;

      await tx.driverProfile.update({
        where: { id: profile.id },
        data: {
          onboardingStatus: 'PENDING_REVIEW',
          onboardingSubmittedAt: new Date(),
          rejectionReason: null,
        },
      });

      if (profile.user.status === 'REJECTED') {
        await tx.user.update({
          where: { id: profile.userId },
          data: { status: 'PENDING_VERIFICATION' },
        });
      }

      await tx.driverVerificationHistory.create({
        data: {
          driverProfileId: profile.id,
          actorUserId: userId,
          decision,
          reason: null,
        },
      });
    });

    return this.getDriverOnboarding(userId);
  }

  private requireEligibility(): OnboardingEligibilityService {
    if (!this.eligibility) {
      throw new Error('OnboardingEligibilityService is not configured');
    }

    return this.eligibility;
  }

  private companyView(company: {
    id: string;
    name: string;
    displayName: string | null;
    registrationNumber: string | null;
    phone: string;
    address: string;
    contactPerson: string | null;
    contactEmail: string | null;
    businessDescription: string | null;
    city: string | null;
    state: string | null;
    country: string | null;
    postalCode: string | null;
    taxRegistrationNumber: string | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: company.id,
      legalName: company.name,
      displayName: company.displayName,
      registrationNumber: company.registrationNumber,
      phone: company.phone,
      address: company.address,
      contactPerson: company.contactPerson,
      contactEmail: company.contactEmail,
      businessDescription: company.businessDescription,
      city: company.city,
      state: company.state,
      country: company.country,
      postalCode: company.postalCode,
      taxRegistrationNumber: company.taxRegistrationNumber,
      createdAt: company.createdAt,
      updatedAt: company.updatedAt,
    };
  }

  private driverView(profile: {
    id: string;
    name: string;
    phone: string;
    profilePhotoRef: string | null;
    address: string | null;
    city: string | null;
    state: string | null;
    country: string | null;
    postalCode: string | null;
    drivingExperienceYears: number | null;
    languages: string[];
    emergencyContactName: string | null;
    emergencyContactPhone: string | null;
    onboardingStatus: string;
    onboardingSubmittedAt: Date | null;
    rejectionReason: string | null;
    verifiedAt: Date | null;
    createdAt: Date;
    updatedAt: Date;
  }) {
    return {
      id: profile.id,
      fullName: profile.name,
      phone: profile.phone,
      profilePhotoRef: profile.profilePhotoRef,
      address: profile.address,
      city: profile.city,
      state: profile.state,
      country: profile.country,
      postalCode: profile.postalCode,
      drivingExperienceYears: profile.drivingExperienceYears,
      languages: profile.languages,
      emergencyContactName: profile.emergencyContactName,
      emergencyContactPhone: profile.emergencyContactPhone,
      onboardingStatus: profile.onboardingStatus,
      onboardingSubmittedAt: profile.onboardingSubmittedAt,
      rejectionReason: profile.rejectionReason,
      isVerified: profile.verifiedAt !== null,
      verifiedAt: profile.verifiedAt,
      createdAt: profile.createdAt,
      updatedAt: profile.updatedAt,
    };
  }

  private trimOrNull(value: string | null | undefined): string | null {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
  }

  private normalizeIdentifier(value: string | null | undefined): string | null {
    return this.trimOrNull(value)?.toUpperCase() ?? null;
  }
}
