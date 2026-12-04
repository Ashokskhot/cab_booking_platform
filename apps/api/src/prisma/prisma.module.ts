import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

/**
 * Provides the singleton PrismaService to the rest of the application.
 *
 * Import PrismaModule in any module that needs database access. The service
 * is exported so dependent modules can inject PrismaService.
 */
@Module({
  providers: [PrismaService],
  exports: [PrismaService],
})
export class PrismaModule {}