import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';
import { UserStatus } from '../../generated/prisma/enums.js';
import { PaginationQueryDto } from './pagination-query.dto.js';

export class AdminUsersQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ maxLength: 100 })
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  search?: string;

  @ApiPropertyOptional({ enum: ['SUPER_ADMIN', 'TRAVEL_COMPANY', 'DRIVER'] })
  @IsOptional()
  @IsIn(['SUPER_ADMIN', 'TRAVEL_COMPANY', 'DRIVER'])
  role?: 'SUPER_ADMIN' | 'TRAVEL_COMPANY' | 'DRIVER';

  @ApiPropertyOptional({ enum: UserStatus })
  @IsOptional()
  @IsEnum(UserStatus)
  status?: UserStatus;
}
