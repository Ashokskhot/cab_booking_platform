import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import {
  VehicleStatus,
  VehicleVerificationStatus,
} from '../../generated/prisma/enums.js';
import { PaginationQueryDto } from './pagination-query.dto.js';

export class AdminVehiclesQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: VehicleStatus })
  @IsOptional()
  @IsEnum(VehicleStatus)
  status?: VehicleStatus;

  @ApiPropertyOptional({ enum: VehicleVerificationStatus })
  @IsOptional()
  @IsEnum(VehicleVerificationStatus)
  verificationStatus?: VehicleVerificationStatus;
}
