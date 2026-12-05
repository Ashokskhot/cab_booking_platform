import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class ReactivateUserDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  reason: string;
}