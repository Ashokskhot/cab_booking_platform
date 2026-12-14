import { Body, Controller, Get, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../generated/prisma/enums.js';
import { AllowOnboarding } from '../auth/decorators/allow-onboarding.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import { ProfileService } from './profile.service.js';
import { UpdateDriverProfileDto } from './dto/update-driver-profile.dto.js';

@ApiTags('Drivers')
@ApiBearerAuth('bearer')
@AllowOnboarding()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DRIVER)
@Controller('drivers/me')
export class DriverProfileController {
  constructor(private readonly profiles: ProfileService) {}

  @Get('profile')
  @ApiOperation({ summary: 'Get the authenticated driver profile' })
  @ApiResponse({ status: 200, description: 'Driver profile retrieved' })
  @ApiResponse({ status: 401, description: 'Unauthenticated or suspended account' })
  @ApiResponse({ status: 403, description: 'Not a driver' })
  getProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.profiles.getDriverProfile(user.id);
  }

  @Patch('profile')
  @ApiOperation({ summary: 'Update the authenticated driver profile' })
  @ApiResponse({ status: 200, description: 'Driver profile updated' })
  @ApiResponse({ status: 400, description: 'Invalid profile data' })
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateDriverProfileDto,
  ) {
    return this.profiles.updateDriverProfile(user.id, dto);
  }

  @Get('onboarding')
  @ApiOperation({ summary: 'Get the driver onboarding status, history, and eligibility checklist' })
  @ApiResponse({ status: 200, description: 'Driver onboarding status retrieved' })
  getOnboarding(@CurrentUser() user: AuthenticatedUser) {
    return this.profiles.getDriverOnboarding(user.id);
  }

  @Post('onboarding/submit')
  @ApiOperation({ summary: 'Submit or resubmit driver onboarding for admin approval' })
  @ApiResponse({ status: 201, description: 'Driver onboarding submitted for review' })
  @ApiResponse({ status: 409, description: 'Onboarding prerequisites incomplete or invalid state' })
  submitOnboarding(@CurrentUser() user: AuthenticatedUser) {
    return this.profiles.submitDriverOnboarding(user.id);
  }
}
