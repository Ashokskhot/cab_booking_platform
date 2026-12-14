import type { DocumentDriverSummary, DocumentSummary } from '@/features/admin/types/admin.types';

export function getDocumentDriver(
  document: Pick<DocumentSummary, 'driverProfile' | 'vehicle'>,
): DocumentDriverSummary | null {
  return document.driverProfile ?? document.vehicle?.driver ?? null;
}

export function getDocumentOwnerLabel(
  document: Pick<DocumentSummary, 'driverProfile' | 'vehicle'>,
): string {
  const driver = getDocumentDriver(document);
  if (document.vehicle) {
    return driver
      ? `${driver.name} · ${document.vehicle.registrationNumber}`
      : document.vehicle.registrationNumber;
  }

  return driver?.name ?? 'Unknown driver';
}
