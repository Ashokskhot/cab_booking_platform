import type { ComplianceDocumentStatus } from '../generated/prisma/enums.js';

export function effectiveDocumentStatus(
  status: ComplianceDocumentStatus,
  expiresAt: Date | null,
  now = new Date(),
): ComplianceDocumentStatus {
  if (status === 'APPROVED' && expiresAt !== null && expiresAt <= now) {
    return 'EXPIRED';
  }

  return status;
}
