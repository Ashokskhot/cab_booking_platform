import { IsString, IsNotEmpty, MaxLength } from 'class-validator';

export class RejectCompanyDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(1000)
  remarks: string;
}