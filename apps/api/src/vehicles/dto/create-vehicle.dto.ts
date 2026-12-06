import { ApiProperty } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  IsEnum,
  IsInt,
  IsString,
  Max,
  MaxLength,
  Min,
  MinLength,
  Matches,
} from 'class-validator';
import { VehicleFuelType, VehicleType } from '../../generated/prisma/enums.js';

export class CreateVehicleDto {
  @ApiProperty({ example: 'AB12C3456', maxLength: 100 })
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  @Matches(/^[A-Za-z0-9 -]+$/)
  registrationNumber!: string;

  @ApiProperty({ enum: VehicleType, example: VehicleType.SEDAN })
  @IsEnum(VehicleType)
  vehicleType!: VehicleType;

  @ApiProperty({ example: 'Toyota', maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  manufacturer!: string;

  @ApiProperty({ example: 'Camry', maxLength: 100 })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  model!: string;

  @ApiProperty({ example: 2022, minimum: 1900 })
  @Type(() => Number)
  @IsInt()
  @Min(1900)
  @Max(new Date().getFullYear())
  manufacturingYear!: number;

  @ApiProperty({ example: 5, minimum: 1, maximum: 200 })
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(200)
  seatingCapacity!: number;

  @ApiProperty({ enum: VehicleFuelType, example: VehicleFuelType.PETROL })
  @IsEnum(VehicleFuelType)
  fuelType!: VehicleFuelType;

  @ApiProperty({ example: 'White', maxLength: 50 })
  @IsString()
  @MinLength(1)
  @MaxLength(50)
  color!: string;
}
