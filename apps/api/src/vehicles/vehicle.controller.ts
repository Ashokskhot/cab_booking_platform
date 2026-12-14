import {
  Body,
  Controller,
  Get,
  Patch,
  Post,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { UserRole } from '../generated/prisma/enums.js';
import { AllowOnboarding } from '../auth/decorators/allow-onboarding.decorator.js';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { AuthenticatedUser } from '../auth/types/authenticated-user.type.js';
import { CreateVehicleDto } from './dto/create-vehicle.dto.js';
import { UpdateVehicleDto } from './dto/update-vehicle.dto.js';
import { VehicleService } from './vehicle.service.js';

@ApiTags('Vehicles')
@ApiBearerAuth('bearer')
@AllowOnboarding()
@UseGuards(JwtAuthGuard, RolesGuard)
@Roles(UserRole.DRIVER)
@Controller('drivers/me')
export class VehicleController {
  constructor(private readonly vehicles: VehicleService) {}

  @Post('vehicle')
  @ApiOperation({ summary: 'Register the driver current vehicle' })
  @ApiResponse({ status: 201, description: 'Vehicle registered and pending review' })
  @ApiResponse({ status: 409, description: 'Current vehicle or registration already exists' })
  register(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateVehicleDto,
  ) {
    return this.vehicles.register(user.id, dto);
  }

  @Get('vehicle')
  @ApiOperation({ summary: 'Get the driver current vehicle' })
  @ApiResponse({ status: 200, description: 'Current vehicle retrieved' })
  @ApiResponse({ status: 404, description: 'No current vehicle exists' })
  getCurrent(@CurrentUser() user: AuthenticatedUser) {
    return this.vehicles.getCurrent(user.id);
  }

  @Patch('vehicle')
  @ApiOperation({ summary: 'Update the driver current vehicle' })
  @ApiResponse({ status: 200, description: 'Vehicle updated and returned to pending review' })
  @ApiResponse({ status: 404, description: 'No current vehicle exists' })
  updateCurrent(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: UpdateVehicleDto,
  ) {
    return this.vehicles.updateCurrent(user.id, dto);
  }

  @Post('vehicle/replace')
  @ApiOperation({ summary: 'Replace the driver current vehicle' })
  @ApiResponse({ status: 201, description: 'Replacement vehicle registered and pending review' })
  @ApiResponse({ status: 409, description: 'Registration number already exists' })
  replace(
    @CurrentUser() user: AuthenticatedUser,
    @Body() dto: CreateVehicleDto,
  ) {
    return this.vehicles.replace(user.id, dto);
  }

  @Get('vehicles/history')
  @ApiOperation({ summary: 'Get the driver previous vehicles' })
  @ApiResponse({ status: 200, description: 'Vehicle history retrieved' })
  getHistory(@CurrentUser() user: AuthenticatedUser) {
    return this.vehicles.getHistory(user.id);
  }
}
