import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { CompanyProfileController } from './company-profile.controller.js';
import { DriverProfileController } from './driver-profile.controller.js';
import { OnboardingEligibilityService } from './onboarding-eligibility.service.js';
import { ProfileService } from './profile.service.js';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [CompanyProfileController, DriverProfileController],
  providers: [ProfileService, OnboardingEligibilityService],
  exports: [ProfileService, OnboardingEligibilityService],
})
export class ProfileModule {}
