import type { OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { Injectable, Logger } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

/**
 * Singleton Prisma service wired into the NestJS lifecycle.
 *
 * Extends PrismaClient so it can be injected anywhere via PrismaModule.
 * Connects on module init and disconnects on module destroy for graceful
 * shutdown. Implements OnModuleInit / OnModuleDestroy so NestJS manages the
 * connection lifecycle automatically.
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  private readonly logger = new Logger(PrismaService.name);

  async onModuleInit(): Promise<void> {
    await this.$connect();
    this.logger.log('Prisma Client connected to database');
  }

  async onModuleDestroy(): Promise<void> {
    await this.$disconnect();
    this.logger.log('Prisma Client disconnected from database');
  }
}