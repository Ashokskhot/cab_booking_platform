import { Body, Controller, Get, Patch, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { UserRole } from '../generated/prisma/enums.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import { ProfileService } from './profile.service.js';
import { UpdateCompanyProfileDto } from './dto/update-company-profile.dto.js';

@ApiTags('Companies')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.TRAVEL_COMPANY)
@Controller('companies/me/profile')
export class CompanyProfileController {
  constructor(private readonly profiles: ProfileService) {}

  @Get()
  @ApiOperation({ summary: 'Get the authenticated company profile' })
  @ApiResponse({ status: 200, description: 'Company profile retrieved' })
  @ApiResponse({ status: 401, description: 'Unauthenticated or inactive account' })
  @ApiResponse({ status: 403, description: 'Not a travel company' })
  getProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.profiles.getCompanyProfile(user.id);
  }

  @Patch()
  @ApiOperation({ summary: 'Update the authenticated company profile' })
  @ApiResponse({ status: 200, description: 'Company profile updated' })
  @ApiResponse({ status: 400, description: 'Invalid profile data' })
  @ApiResponse({ status: 409, description: 'Registration identifier already in use' })
  updateProfile(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateCompanyProfileDto,
  ) {
    return this.profiles.updateCompanyProfile(user.id, dto);
  }
}
