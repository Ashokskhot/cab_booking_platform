import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class RejectDriverDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  remarks: string;
}