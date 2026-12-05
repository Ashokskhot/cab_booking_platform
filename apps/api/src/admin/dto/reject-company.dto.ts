import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class RejectCompanyDto {
  @ApiProperty({
    example: 'Documents do not match registration records',
    description: 'Reason for rejection',
    maxLength: 1000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  remarks: string;
}