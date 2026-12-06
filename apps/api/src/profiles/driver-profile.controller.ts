import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../generated/prisma/enums.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import { ProfileService } from './profile.service.js';
import { UpdateDriverProfileDto } from './dto/update-driver-profile.dto.js';

@ApiTags('Drivers')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DRIVER)
@Controller('drivers/me/profile')
export class DriverProfileController {
  constructor(private readonly profiles: ProfileService) {}

  @Get()
  @ApiOperation({ summary: 'Get the authenticated driver profile' })
  @ApiResponse({ status: 200, description: 'Driver profile retrieved' })
  @ApiResponse({ status: 401, description: 'Unauthenticated or inactive account' })
  @ApiResponse({ status: 403, description: 'Not a driver' })
  getProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.profiles.getDriverProfile(user.id);
  }

  @Patch()
  @ApiOperation({ summary: 'Update the authenticated driver profile' })
  @ApiResponse({ status: 200, description: 'Driver profile updated' })
  @ApiResponse({ status: 400, description: 'Invalid profile data' })
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateDriverProfileDto,
  ) {
    return this.profiles.updateDriverProfile(user.id, dto);
  }
}
