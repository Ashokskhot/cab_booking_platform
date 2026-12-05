import {
  Controller,
  Post,
  Body,
  Get,
  UseGuards,
  Param,
  Query,
  ParseUUIDPipe,
} from '@nestjs/common';
import { AdminService } from './admin.service.js';
import { ApproveCompanyDto } from './dto/approve-company.dto.js';
import { RejectCompanyDto } from './dto/reject-company.dto.js';
import { RejectDriverDto } from './dto/reject-driver.dto.js';
import { SuspendUserDto } from './dto/suspend-user.dto.js';
import { ReactivateUserDto } from './dto/reactivate-user.dto.js';
import { AuditLogQueryDto } from './dto/audit-log-query.dto.js';
import { ApiTags, ApiOperation, ApiResponse, ApiBody, ApiParam } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UserRole } from '../generated/prisma/enums.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';

@ApiTags('Admin')
@Controller('admin')
export class AdminController {
  constructor(private readonly adminService: AdminService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Approve a travel company' })
  @ApiBody({ type: ApproveCompanyDto, required: false })
  @ApiParam({ name: 'companyId', type: 'string' })
  @ApiResponse({ status: 201, description: 'Company approved' })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 409, description: 'Status transition invalid' })
  @Post('companies/:companyId/approve')
  async approveCompany(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() body: ApproveCompanyDto,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.adminService.approveCompany(companyId, user.id, body?.remarks);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Reject a travel company' })
  @ApiBody({ type: RejectCompanyDto })
  @ApiParam({ name: 'companyId', type: 'string' })
  @ApiResponse({ status: 200, description: 'Company rejected' })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 409, description: 'Status transition invalid' })
  @Post('companies/:companyId/reject')
  async rejectCompany(
    @Param('companyId', ParseUUIDPipe) companyId: string,
    @Body() body: RejectCompanyDto,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.adminService.rejectCompany(companyId, user.id, body.remarks);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Verify a driver' })
  @ApiParam({ name: 'driverProfileId', type: 'string' })
  @ApiResponse({ status: 200, description: 'Driver verified' })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 409, description: 'Status transition invalid' })
  @Post('drivers/:driverProfileId/verify')
  async verifyDriver(
    @Param('driverProfileId', ParseUUIDPipe) driverProfileId: string,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.adminService.verifyDriver(driverProfileId, user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Reject a driver' })
  @ApiBody({ type: RejectDriverDto })
  @ApiParam({ name: 'driverProfileId', type: 'string' })
  @ApiResponse({ status: 200, description: 'Driver rejected' })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @ApiResponse({ status: 409, description: 'Status transition invalid' })
  @Post('drivers/:driverProfileId/reject')
  async rejectDriver(
    @Param('driverProfileId', ParseUUIDPipe) driverProfileId: string,
    @Body() body: RejectDriverDto,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.adminService.rejectDriver(driverProfileId, user.id, body.remarks);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Suspend a user' })
  @ApiBody({ type: SuspendUserDto })
  @ApiParam({ name: 'userId', type: 'string' })
  @ApiResponse({ status: 200, description: 'User suspended' })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 403, description: 'Forbidden: self or SUPER_ADMIN' })
  @ApiResponse({ status: 409, description: 'Status transition invalid' })
  @Post('users/:userId/suspend')
  async suspendUser(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: SuspendUserDto,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.adminService.suspendUser(userId, user.id, body.reason);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Reactivate a user' })
  @ApiBody({ type: ReactivateUserDto })
  @ApiParam({ name: 'userId', type: 'string' })
  @ApiResponse({ status: 200, description: 'User reactivated' })
  @ApiResponse({ status: 400, description: 'Invalid input' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 403, description: 'Forbidden: self-reactivation' })
  @ApiResponse({ status: 409, description: 'Status transition invalid' })
  @Post('users/:userId/reactivate')
  async reactivateUser(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body() body: ReactivateUserDto,
    @CurrentUser() user: AuthenticatedUser
  ) {
    return this.adminService.reactivateUser(userId, user.id, body.reason);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @ApiOperation({ summary: 'Get admin audit log' })
  @ApiResponse({ status: 200, description: 'Audit log retrieved' })
  @ApiResponse({ status: 401, description: 'Unauthenticated' })
  @ApiResponse({ status: 403, description: 'Forbidden' })
  @Get('audit-log')
  async getAuditLog(
    @Query() query: AuditLogQueryDto
  ) {
    return this.adminService.getAuditLog(query.page, query.limit);
  }
}
