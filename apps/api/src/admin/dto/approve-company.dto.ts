import { IsString, IsOptional, MaxLength } from 'class-validator';

export class ApproveCompanyDto {
  @IsString()
  @IsOptional()
  @MaxLength(1000)
  remarks?: string;
}