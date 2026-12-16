import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  Res,
  StreamableFile,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiParam,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { UserRole } from '../generated/prisma/enums.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import { AdminDriversQueryDto } from './dto/admin-drivers-query.dto.js';
import { AdminVehiclesQueryDto } from './dto/admin-vehicles-query.dto.js';
import { AdminDocumentsQueryDto } from './dto/admin-documents-query.dto.js';
import { RejectComplianceDto } from './dto/reject-compliance.dto.js';
import { ComplianceAdminService } from './compliance-admin.service.js';

function documentExtensionForMime(mimeType: string): string {
  switch (mimeType) {
    case 'application/pdf':
      return '.pdf';
    case 'image/jpeg':
      return '.jpg';
    case 'image/png':
      return '.png';
    default:
      return '';
  }
}

@ApiTags('Admin Compliance')
@ApiBearerAuth('bearer')
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.SUPER_ADMIN)
@Controller('admin')
export class ComplianceAdminController {
  constructor(private readonly admin: ComplianceAdminService) {}

  @Get('companies/:companyId/profile')
  @ApiOperation({ summary: 'View a company operational profile' })
  @ApiParam({ name: 'companyId', type: 'string' })
  @ApiResponse({ status: 200, description: 'Company profile retrieved' })
  @ApiResponse({ status: 404, description: 'Company not found' })
  getCompanyProfile(
    @Param('companyId', ParseUUIDPipe) companyId: string,
  ) {
    return this.admin.getCompanyProfile(companyId);
  }

  @Get('drivers')
  @ApiOperation({ summary: 'List drivers with status filters and pagination' })
  @ApiResponse({ status: 200, description: 'Driver profiles retrieved' })
  listDrivers(@Query() query: AdminDriversQueryDto) {
    return this.admin.listDrivers(query);
  }

  @Get('drivers/:driverProfileId')
  @ApiOperation({ summary: 'View a driver operational profile and current vehicle' })
  @ApiParam({ name: 'driverProfileId', type: 'string' })
  @ApiResponse({ status: 200, description: 'Driver profile retrieved' })
  @ApiResponse({ status: 404, description: 'Driver not found' })
  getDriver(
    @Param('driverProfileId', ParseUUIDPipe) driverProfileId: string,
  ) {
    return this.admin.getDriver(driverProfileId);
  }

  @Get('vehicles')
  @ApiOperation({ summary: 'List vehicles with status filters and pagination' })
  @ApiResponse({ status: 200, description: 'Vehicles retrieved' })
  listVehicles(@Query() query: AdminVehiclesQueryDto) {
    return this.admin.listVehicles(query);
  }

  @Get('vehicles/:vehicleId')
  @ApiOperation({ summary: 'View a vehicle and its review history' })
  @ApiParam({ name: 'vehicleId', type: 'string' })
  @ApiResponse({ status: 200, description: 'Vehicle retrieved' })
  @ApiResponse({ status: 404, description: 'Vehicle not found' })
  getVehicle(@Param('vehicleId', ParseUUIDPipe) vehicleId: string) {
    return this.admin.getVehicle(vehicleId);
  }

  @Post('vehicles/:vehicleId/approve')
  @ApiOperation({ summary: 'Approve a pending current vehicle' })
  @ApiParam({ name: 'vehicleId', type: 'string' })
  @ApiResponse({ status: 201, description: 'Vehicle approved' })
  @ApiResponse({ status: 409, description: 'Vehicle is not pending review' })
  approveVehicle(
    @Param('vehicleId', ParseUUIDPipe) vehicleId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.approveVehicle(vehicleId, user.id);
  }

  @Post('vehicles/:vehicleId/reject')
  @ApiOperation({ summary: 'Reject a pending current vehicle with a reason' })
  @ApiParam({ name: 'vehicleId', type: 'string' })
  @ApiResponse({ status: 201, description: 'Vehicle rejected' })
  @ApiResponse({ status: 400, description: 'Rejection reason required' })
  @ApiResponse({ status: 409, description: 'Vehicle is not pending review' })
  rejectVehicle(
    @Param('vehicleId', ParseUUIDPipe) vehicleId: string,
    @Body() dto: RejectComplianceDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.rejectVehicle(vehicleId, user.id, dto.reason);
  }

  @Get('documents')
  @ApiOperation({ summary: 'List compliance documents with filters and pagination' })
  @ApiResponse({ status: 200, description: 'Document metadata retrieved' })
  listDocuments(@Query() query: AdminDocumentsQueryDto) {
    return this.admin.listDocuments(query);
  }

  @Get('documents/:documentId')
  @ApiOperation({ summary: 'View compliance document metadata and review history' })
  @ApiParam({ name: 'documentId', type: 'string' })
  @ApiResponse({ status: 200, description: 'Document metadata retrieved' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  getDocument(
    @Param('documentId', ParseUUIDPipe) documentId: string,
  ) {
    return this.admin.getDocument(documentId);
  }

  @Get('documents/:documentId/content')
  @ApiOperation({ summary: 'Securely download private compliance document content' })
  @ApiParam({ name: 'documentId', type: 'string' })
  @ApiResponse({ status: 200, description: 'Private document content' })
  @ApiResponse({ status: 404, description: 'Document content not found' })
  async readDocumentContent(
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.admin.readDocumentContent(documentId);
    const ext = documentExtensionForMime(result.mimeType);
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    return new StreamableFile(result.contents, {
      type: result.mimeType,
      disposition: `attachment; filename="compliance-document-${documentId}${ext}"`,
    });
  }

  @Post('documents/:documentId/approve')
  @ApiOperation({ summary: 'Approve a pending compliance document' })
  @ApiParam({ name: 'documentId', type: 'string' })
  @ApiResponse({ status: 201, description: 'Document approved' })
  @ApiResponse({ status: 409, description: 'Document is not pending or has expired' })
  approveDocument(
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.approveDocument(documentId, user.id);
  }

  @Post('documents/:documentId/reject')
  @ApiOperation({ summary: 'Reject a pending document with a reason' })
  @ApiParam({ name: 'documentId', type: 'string' })
  @ApiResponse({ status: 201, description: 'Document rejected' })
  @ApiResponse({ status: 400, description: 'Rejection reason required' })
  @ApiResponse({ status: 409, description: 'Document is not pending review' })
  rejectDocument(
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Body() dto: RejectComplianceDto,
    @CurrentUser() user: AuthenticatedUser,
  ) {
    return this.admin.rejectDocument(documentId, user.id, dto.reason);
  }
}
