import {
  BadRequestException,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Res,
  StreamableFile,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  Body,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { UserRole } from '../generated/prisma/enums.js';
import { AllowOnboarding } from '../auth/decorators/allow-onboarding.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import { ComplianceService, MAX_DOCUMENT_SIZE_BYTES } from './compliance.service.js';
import type { UploadedDocumentFile } from './dto/upload-compliance-document.dto.js';
import { UploadComplianceDocumentDto } from './dto/upload-compliance-document.dto.js';

const FILE_UPLOAD_OPTIONS = {
  limits: {
    fileSize: MAX_DOCUMENT_SIZE_BYTES,
    files: 1,
    fields: 2,
  },
};

const FILE_UPLOAD_SCHEMA = {
  schema: {
    type: 'object',
    required: ['documentType', 'file'],
    properties: {
      documentType: {
        type: 'string',
        enum: [
          'DRIVING_LICENCE',
          'IDENTITY_PROOF',
          'ADDRESS_PROOF',
          'PAN',
          'OTHER_DRIVER',
          'VEHICLE_REGISTRATION',
          'VEHICLE_INSURANCE',
          'VEHICLE_FITNESS',
          'VEHICLE_PERMIT',
          'VEHICLE_PUC',
        ],
      },
      expiresAt: { type: 'string', format: 'date', nullable: true },
      file: { type: 'string', format: 'binary' },
    },
  },
};

@ApiTags('Documents')
@ApiBearerAuth('bearer')
@AllowOnboarding()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DRIVER)
@Controller('drivers/me')
export class ComplianceController {
  constructor(private readonly compliance: ComplianceService) {}

  @Post('documents')
  @UseInterceptors(FileInterceptor('file', FILE_UPLOAD_OPTIONS))
  @ApiConsumes('multipart/form-data')
  @ApiBody(FILE_UPLOAD_SCHEMA)
  @ApiOperation({ summary: 'Submit a driver compliance document' })
  @ApiResponse({ status: 201, description: 'Document submitted for review' })
  @ApiResponse({ status: 400, description: 'Invalid document or file' })
  uploadDriverDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UploadComplianceDocumentDto,
    @UploadedFile() file: UploadedDocumentFile | undefined,
  ) {
    return this.compliance.uploadDriverDocument(user.id, dto, this.requireFile(file));
  }

  @Get('documents')
  @ApiOperation({ summary: 'List the driver own documents and vehicle documents' })
  @ApiResponse({ status: 200, description: 'Document metadata retrieved' })
  listDriverDocuments(@CurrentUser() user: AuthenticatedUser) {
    return this.compliance.listDriverDocuments(user.id);
  }

  @Get('documents/:documentId')
  @ApiOperation({ summary: 'Get the driver own document metadata' })
  @ApiResponse({ status: 200, description: 'Document metadata retrieved' })
  @ApiResponse({ status: 404, description: 'Document not found' })
  getDriverDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('documentId', ParseUUIDPipe) documentId: string,
  ) {
    return this.compliance.getDriverDocument(user.id, documentId);
  }

  @Get('documents/:documentId/content')
  @ApiOperation({ summary: 'Download the driver own private document' })
  @ApiResponse({ status: 200, description: 'Private document content' })
  @ApiResponse({ status: 404, description: 'Document content not found' })
  async readDriverDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.compliance.readDriverDocument(user.id, documentId);
    this.setPrivateContentHeaders(response);
    return new StreamableFile(result.contents, {
      type: result.mimeType,
      disposition: 'attachment; filename="compliance-document"',
    });
  }

  @Post('vehicle/documents')
  @UseInterceptors(FileInterceptor('file', FILE_UPLOAD_OPTIONS))
  @ApiConsumes('multipart/form-data')
  @ApiBody(FILE_UPLOAD_SCHEMA)
  @ApiOperation({ summary: 'Submit a document for the current vehicle' })
  @ApiResponse({ status: 201, description: 'Vehicle document submitted for review' })
  @ApiResponse({ status: 400, description: 'Invalid document or file' })
  @ApiResponse({ status: 404, description: 'Current vehicle not found' })
  uploadVehicleDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UploadComplianceDocumentDto,
    @UploadedFile() file: UploadedDocumentFile | undefined,
  ) {
    return this.compliance.uploadVehicleDocument(user.id, dto, this.requireFile(file));
  }

  @Get('vehicle/documents')
  @ApiOperation({ summary: 'List current vehicle document metadata' })
  @ApiResponse({ status: 200, description: 'Vehicle document metadata retrieved' })
  listCurrentVehicleDocuments(@CurrentUser() user: AuthenticatedUser) {
    return this.compliance.listCurrentVehicleDocuments(user.id);
  }

  @Get('vehicle/documents/:documentId/content')
  @ApiOperation({ summary: 'Download the driver own vehicle document' })
  @ApiResponse({ status: 200, description: 'Private vehicle document content' })
  async readVehicleDocument(
    @CurrentUser() user: AuthenticatedUser,
    @Param('documentId', ParseUUIDPipe) documentId: string,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.compliance.readVehicleDocument(user.id, documentId);
    this.setPrivateContentHeaders(response);
    return new StreamableFile(result.contents, {
      type: result.mimeType,
      disposition: 'attachment; filename="vehicle-document"',
    });
  }

  private requireFile(
    file: UploadedDocumentFile | undefined,
  ): UploadedDocumentFile {
    if (!file) {
      throw new BadRequestException('A document file is required');
    }

    return file;
  }

  private setPrivateContentHeaders(response: Response) {
    response.setHeader('Cache-Control', 'private, no-store');
    response.setHeader('X-Content-Type-Options', 'nosniff');
  }
}
