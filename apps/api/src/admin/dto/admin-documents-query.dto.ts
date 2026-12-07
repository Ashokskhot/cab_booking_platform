import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import {
  ComplianceDocumentStatus,
  ComplianceDocumentType,
} from '../../generated/prisma/enums.js';
import { PaginationQueryDto } from './pagination-query.dto.js';

export class AdminDocumentsQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ enum: ComplianceDocumentType })
  @IsOptional()
  @IsEnum(ComplianceDocumentType)
  documentType?: ComplianceDocumentType;

  @ApiPropertyOptional({ enum: ComplianceDocumentStatus })
  @IsOptional()
  @IsEnum(ComplianceDocumentStatus)
  status?: ComplianceDocumentStatus;
}
