import type { SemanticVariant } from '@/theme/variants';
import type { UserStatus } from '@/types/auth';
import type {
  ComplianceDocumentStatus,
  DriverOnboardingStatus,
  DriverVerificationDecision,
  VehicleVerificationStatus,
} from '@/types/onboarding';

export interface StatusPresentation {
  label: string;
  variant: SemanticVariant;
}

export function mapOnboardingStatusBadge(
  status: DriverOnboardingStatus,
): StatusPresentation {
  switch (status) {
    case 'PENDING_SUBMISSION':
      return { label: 'Pending Submission', variant: 'warning' };
    case 'PENDING_REVIEW':
      return { label: 'Pending Review', variant: 'info' };
    case 'APPROVED':
      return { label: 'Approved', variant: 'success' };
    case 'REJECTED':
      return { label: 'Rejected', variant: 'danger' };
  }
}

export function mapAccountStatusBadge(status: UserStatus): StatusPresentation {
  switch (status) {
    case 'ACTIVE':
      return { label: 'Active', variant: 'success' };
    case 'PENDING_VERIFICATION':
      return { label: 'Pending Verification', variant: 'warning' };
    case 'PENDING_APPROVAL':
      return { label: 'Pending Approval', variant: 'warning' };
    case 'REJECTED':
      return { label: 'Rejected', variant: 'danger' };
    case 'SUSPENDED':
      return { label: 'Suspended', variant: 'danger' };
  }
}

export function mapDocumentStatusBadge(
  status: ComplianceDocumentStatus | 'MISSING',
): StatusPresentation {
  switch (status) {
    case 'MISSING':
      return { label: 'Not Uploaded', variant: 'neutral' };
    case 'PENDING':
      return { label: 'Pending Review', variant: 'warning' };
    case 'APPROVED':
      return { label: 'Approved', variant: 'success' };
    case 'REJECTED':
      return { label: 'Rejected', variant: 'danger' };
    case 'EXPIRED':
      return { label: 'Expired', variant: 'danger' };
    case 'REPLACED':
      return { label: 'Replaced', variant: 'neutral' };
  }
}

export function mapVehicleVerificationBadge(
  status: VehicleVerificationStatus,
): StatusPresentation {
  switch (status) {
    case 'PENDING':
      return { label: 'Pending Review', variant: 'warning' };
    case 'APPROVED':
      return { label: 'Approved', variant: 'success' };
    case 'REJECTED':
      return { label: 'Rejected', variant: 'danger' };
  }
}

export function mapVerificationDecisionBadge(
  decision: DriverVerificationDecision,
): StatusPresentation {
  switch (decision) {
    case 'SUBMITTED':
      return { label: 'Submitted', variant: 'info' };
    case 'RESUBMITTED':
      return { label: 'Resubmitted', variant: 'info' };
    case 'APPROVED':
      return { label: 'Approved', variant: 'success' };
    case 'REJECTED':
      return { label: 'Rejected', variant: 'danger' };
  }
}

export function formatIsoDateDisplay(value: string | null | undefined): string {
  if (!value) {
    return 'Not set';
  }
  const dateOnly = value.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(dateOnly)) {
    return dateOnly;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? value : parsed.toLocaleDateString();
}

export function formatFileSize(bytes: number | null | undefined): string {
  if (bytes === undefined || bytes === null || !Number.isFinite(bytes)) {
    return 'Size unknown';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}
