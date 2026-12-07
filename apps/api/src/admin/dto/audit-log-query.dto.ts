import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import {
  AdminAuditAction,
  AdminAuditTargetEntity,
} from '../../generated/prisma/enums.js';

export class AuditLogQueryDto {
  @ApiProperty({
    example: 1,
    description: 'Page number for pagination',
    minimum: 1,
    default: 1,
    required: false,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @IsOptional()
  page?: number;

  @ApiProperty({
    example: 20,
    description: 'Number of items per page',
    minimum: 1,
    maximum: 100,
    default: 20,
    required: false,
  })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @IsOptional()
  limit?: number;

  @ApiProperty({ maxLength: 100, required: false })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  search?: string;

  @ApiProperty({ enum: AdminAuditAction, required: false })
  @IsOptional()
  @IsEnum(AdminAuditAction)
  action?: AdminAuditAction;

  @ApiProperty({ enum: AdminAuditTargetEntity, required: false })
  @IsOptional()
  @IsEnum(AdminAuditTargetEntity)
  targetEntity?: AdminAuditTargetEntity;
}