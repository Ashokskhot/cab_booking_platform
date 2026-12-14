import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ProfileModule } from '../profiles/profile.module.js';
import { AdminController } from './admin.controller.js';
import { AdminService } from './admin.service.js';
import { ComplianceModule } from '../compliance/compliance.module.js';
import { ComplianceAdminController } from './compliance-admin.controller.js';
import { ComplianceAdminService } from './compliance-admin.service.js';

@Module({
  imports: [AuthModule, PrismaModule, ComplianceModule, ProfileModule],
  controllers: [AdminController, ComplianceAdminController],
  providers: [AdminService, ComplianceAdminService],
})
export class AdminModule {}