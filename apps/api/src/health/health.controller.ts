import { Controller, Get, Post, Body } from '@nestjs/common';
import type { HealthService } from './health.service';
import type { HealthStatus } from './health.service';
import type { SignUpDto } from '../common/types/dto.sign-up.dto';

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
