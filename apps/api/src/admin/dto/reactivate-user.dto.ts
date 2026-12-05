import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class ReactivateUserDto {
  @ApiProperty({
    example: 'User has resolved the violation issue',
    description: 'Reason for reactivating the user',
    maxLength: 1000,
  })
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason: string;
}