import {
  IsString,
  IsEmail,
  IsOptional,
  MinLength,
  MaxLength,
} from 'class-validator';

export class RegisterCompanyDto {
  @IsString()
  @MinLength(3)
  @MaxLength(100)
  companyName!: string;

  @IsString()
  @IsOptional()
  @MaxLength(50)
  registrationNumber?: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(8)
  @MaxLength(100)
  password!: string;

  @IsString()
  @MaxLength(20)
  phone!: string;

  @IsString()
  @MaxLength(500)
  address!: string;
}
