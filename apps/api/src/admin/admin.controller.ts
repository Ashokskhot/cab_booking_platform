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
import { ApiTags, ApiOperation, ApiResponse, ApiBody, ApiParam, ApiBearerAuth } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { UserRole } from '../generated/prisma/enums.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import { AuthService } from '../auth/auth.service.js';
import { AdminCompaniesQueryDto, AdminCreateCompanyDto } from './dto/admin-companies-query.dto.js';
import { AdminCreateDriverDto } from './dto/admin-create-driver.dto.js';
import { AdminUsersQueryDto } from './dto/admin-users-query.dto.js';

@ApiTags('Admin')
@ApiBearerAuth('bearer')
@Controller('admin')
export class AdminController {
  constructor(
    private readonly adminService: AdminService,
    private readonly authService: AuthService,
  ) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @Get('companies')
  @ApiOperation({ summary: 'List travel companies with filters and pagination' })
  @ApiResponse({ status: 200, description: 'Travel companies retrieved' })
  listCompanies(@Query() query: AdminCompaniesQueryDto) {
    return this.adminService.listCompanies(query);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @Get('companies/:companyId')
  @ApiOperation({ summary: 'View a travel company and its approval history' })
  @ApiParam({ name: 'companyId', type: 'string' })
  @ApiResponse({ status: 200, description: 'Travel company retrieved' })
  @ApiResponse({ status: 404, description: 'Company not found' })
  getCompany(@Param('companyId', ParseUUIDPipe) companyId: string) {
    return this.adminService.getCompany(companyId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @Get('companies/:companyId/approval-history')
  @ApiOperation({ summary: 'View a company approval and rejection history' })
  @ApiParam({ name: 'companyId', type: 'string' })
  getCompanyApprovalHistory(
    @Param('companyId', ParseUUIDPipe) companyId: string,
  ) {
    return this.adminService.getCompanyApprovalHistory(companyId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @Post('companies')
  @ApiOperation({ summary: 'Create a pending travel-company account' })
  @ApiBody({ type: AdminCreateCompanyDto })
  @ApiResponse({ status: 201, description: 'Company account created' })
  @ApiResponse({ status: 409, description: 'Email or company identifier already exists' })
  createCompany(
    @Body() dto: AdminCreateCompanyDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.authService.createCompanyForAdmin(dto, user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @Post('drivers')
  @ApiOperation({ summary: 'Create a pending driver account' })
  @ApiBody({ type: AdminCreateDriverDto })
  @ApiResponse({ status: 201, description: 'Driver account created' })
  @ApiResponse({ status: 409, description: 'Email is already registered' })
  createDriver(
    @Body() dto: AdminCreateDriverDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.authService.createDriverForAdmin(dto, user.id);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @Get('users')
  @ApiOperation({ summary: 'List platform login accounts with filters and pagination' })
  @ApiResponse({ status: 200, description: 'Platform users retrieved' })
  listUsers(@Query() query: AdminUsersQueryDto) {
    return this.adminService.listUsers(query);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(UserRole.SUPER_ADMIN)
  @Get('users/:userId')
  @ApiOperation({ summary: 'View a platform login account and linked profile' })
  @ApiParam({ name: 'userId', type: 'string' })
  @ApiResponse({ status: 200, description: 'Platform user retrieved' })
  @ApiResponse({ status: 404, description: 'User not found' })
  getUser(@Param('userId', ParseUUIDPipe) userId: string) {
    return this.adminService.getUser(userId);
  }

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
    return this.adminService.getAuditLog(query.page, query.limit, {
      search: query.search,
      action: query.action,
      targetEntity: query.targetEntity,
    });
  }
}
