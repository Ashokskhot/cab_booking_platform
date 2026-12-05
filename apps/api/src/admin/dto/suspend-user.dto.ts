import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class SuspendUserDto {
  @ApiProperty({
    example: 'Violation of terms of service',
    description: 'Reason for suspending the user',
    maxLength: 1000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason: string;
}