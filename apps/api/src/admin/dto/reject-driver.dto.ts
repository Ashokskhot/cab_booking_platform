import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class RejectDriverDto {
  @ApiProperty({
    example: 'License expired or invalid documents',
    description: 'Reason for rejection',
    maxLength: 1000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  remarks: string;
}