import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional } from 'class-validator';
import { ComplianceDocumentType } from '../../generated/prisma/enums.js';

export class UploadComplianceDocumentDto {
  @ApiProperty({ enum: ComplianceDocumentType })
  @IsEnum(ComplianceDocumentType)
  documentType!: ComplianceDocumentType;

  @ApiPropertyOptional({
    example: '2028-12-31',
    description: 'Expiry date when the selected document type has an expiry.',
    nullable: true,
  })
  @IsOptional()
  @IsDateString()
  expiresAt?: string | null;
}

export interface UploadedDocumentFile {
  buffer: Buffer;
  mimetype: string;
  size: number;
}
