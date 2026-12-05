import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsOptional, MaxLength } from 'class-validator';

export class ApproveCompanyDto {
  @ApiProperty({
    example: 'Company approved after document verification',
    description: 'Optional remarks for approval',
    maxLength: 1000,
    required: false,
  })
  @IsString()
  @IsOptional()
  @MaxLength(1000)
  remarks?: string;
}