import { IsString, IsEmail, IsOptional, MinLength, MaxLength, IsStrongPassword } from 'class-validator';

/**
 * DTO for user sign-up / registration.
 * Used to demonstrate class-validator + class-transformer globally.
 */
export class SignUpDto {
  @IsString()
  @MinLength(3)
  @MaxLength(50)
  name: string;

  @IsEmail()
  @IsString()
  email: string;

  @IsString()
  @IsStrongPassword({
    minLength: 8,
    minLowercase: 1,
    minNumbers: 1,
    minSymbols: 1,
    minUppercase: 1,
  })
  password: string;

  @IsString()
  @IsOptional()
  @MaxLength(200)
  referralCode?: string;
}

/**
 * DTO for user login.
 */
export class LoginDto {
  @IsEmail()
  @IsString()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;
}