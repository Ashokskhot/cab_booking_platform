import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional } from 'class-validator';
import { UserStatus } from '../../generated/prisma/enums.js';
import { PaginationQueryDto } from './pagination-query.dto.js';

export class AdminDriversQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: UserStatus })
  @IsOptional()
  @IsEnum(UserStatus)
  accountStatus?: UserStatus;

  @ApiPropertyOptional({ enum: ['PENDING', 'APPROVED', 'REJECTED'] })
  @IsOptional()
  @IsIn(['PENDING', 'APPROVED', 'REJECTED'])
  verificationStatus?: 'PENDING' | 'APPROVED' | 'REJECTED';
}
