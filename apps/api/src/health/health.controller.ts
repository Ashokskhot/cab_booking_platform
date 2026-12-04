import { Controller, Get, Post, Body } from '@nestjs/common';
import { HealthService } from './health.service.js';
import type { HealthStatus } from './health.service.js';
import type { SignUpDto } from '../common/types/dto.sign-up.dto.js';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  check(): HealthStatus {
    return this.healthService.check();
  }

  @Get('database')
  async databaseCheck() {
    return this.healthService.databaseCheck();
  }

  @Post('validation-test')
  validationTest(@Body() signUpDto: SignUpDto) {
    return {
      name: signUpDto.name,
      email: signUpDto.email,
    };
  }
}
