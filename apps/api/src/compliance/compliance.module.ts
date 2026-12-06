import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ComplianceController } from './compliance.controller.js';
import { ComplianceService } from './compliance.service.js';
import { DOCUMENT_STORAGE } from './document-storage.js';
import { LocalDocumentStorage } from './local-document.storage.js';

@Module({
  imports: [AuthModule, PrismaModule],
  controllers: [ComplianceController],
  providers: [
    ComplianceService,
    LocalDocumentStorage,
    { provide: DOCUMENT_STORAGE, useExisting: LocalDocumentStorage },
  ],
  exports: [ComplianceService, DOCUMENT_STORAGE],
})
export class ComplianceModule {}
