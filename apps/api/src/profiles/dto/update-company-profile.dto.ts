import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from 'class-validator';

export class UpdateCompanyProfileDto {
  @ApiPropertyOptional({ example: 'Acme Transport Pvt Ltd', maxLength: 200 })
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  legalName?: string;

  @ApiPropertyOptional({ example: 'Acme Transport', maxLength: 200, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  displayName?: string | null;

  @ApiPropertyOptional({ example: 'REG-12345', maxLength: 100, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  registrationNumber?: string | null;

  @ApiPropertyOptional({ example: 'Operations Manager', maxLength: 150, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(150)
  contactPerson?: string | null;

  @ApiPropertyOptional({ example: 'operations@example.com', nullable: true })
  @IsOptional()
  @IsEmail()
  @MaxLength(255)
  contactEmail?: string | null;

  @ApiPropertyOptional({ example: '+1 555 0100', maxLength: 20 })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(20)
  phone?: string;

  @ApiPropertyOptional({ example: 'Corporate transport provider', maxLength: 2000, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  businessDescription?: string | null;

  @ApiPropertyOptional({ example: '100 Main Street', maxLength: 2000 })
  @IsOptional()
  @IsString()
  @MinLength(3)
  @MaxLength(2000)
  address?: string;

  @ApiPropertyOptional({ example: 'Pune', maxLength: 100, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  city?: string | null;

  @ApiPropertyOptional({ example: 'Maharashtra', maxLength: 100, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  state?: string | null;

  @ApiPropertyOptional({ example: 'India', maxLength: 100, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  country?: string | null;

  @ApiPropertyOptional({ example: '411001', maxLength: 30, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  postalCode?: string | null;

  @ApiPropertyOptional({ example: 'TAX-12345', maxLength: 100, nullable: true })
  @IsOptional()
  @IsString()
  @MaxLength(100)
  taxRegistrationNumber?: string | null;
}
