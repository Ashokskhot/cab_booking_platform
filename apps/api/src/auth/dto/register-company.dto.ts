import { ApiProperty } from '@nestjs/swagger';
import {
  IsString,
  IsEmail,
  IsOptional,
  MinLength,
  MaxLength,
} from 'class-validator';

export class RegisterCompanyDto {
  @ApiProperty({
    example: 'Acme Corp',
    description: 'Company name',
    minLength: 3,
    maxLength: 100,
  })
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  companyName!: string;

  @ApiProperty({
    example: 'REG-12345',
    description: 'Company registration number (optional)',
    maxLength: 50,
    required: false,
  })
  @IsString()
  @IsOptional()
  @MaxLength(50)
  registrationNumber?: string;

  @ApiProperty({
    example: 'company@example.com',
    description: 'Registered email address',
  })
  @IsEmail()
  email!: string;

  @ApiProperty({
    example: 'StrongPassword123!',
    description: 'Account password',
    minLength: 8,
    maxLength: 100,
  })
  @IsString()
  @MinLength(8)
  @MaxLength(100)
  password!: string;

  @ApiProperty({
    example: '+1234567890',
    description: 'Phone number',
    maxLength: 20,
  })
  @IsString()
  @MaxLength(20)
  phone!: string;

  @ApiProperty({
    example: '123 Main St, City, Country',
    description: 'Company address',
    maxLength: 500,
  })
  @IsString()
  @MaxLength(500)
  address!: string;
}
