import { Badge } from '@/components/ui/badge';
import { designTokens } from '@cab-booking/design-tokens';
import type { PlatformStatus, StatusTone } from '@cab-booking/design-tokens';

const statusStyles: Record<StatusTone, string> = {
  success: 'border-success/20 bg-success/10 text-success',
  warning: 'border-warning/25 bg-warning/10 text-warning',
  destructive: 'border-destructive/20 bg-destructive/10 text-destructive',
  info: 'border-primary/20 bg-primary/10 text-primary',
  neutral: 'border-border bg-muted text-muted-foreground',
};

function isPlatformStatus(status: string): status is PlatformStatus {
  return Object.prototype.hasOwnProperty.call(designTokens.status, status);
}

function getStatusTone(status?: string): StatusTone {
  if (status && isPlatformStatus(status)) {
    return designTokens.status[status];
  }
  return 'neutral';
}

export function StatusBadge({ status, label }: { status?: string; label?: string }) {
  const displayLabel = label ?? (status ? status.replaceAll('_', ' ') : 'UNKNOWN');
  return (
    <Badge
      variant="outline"
      className={`inline-flex h-5 items-center rounded-sm border px-2 text-[10px] font-semibold tracking-tight ${statusStyles[getStatusTone(status)]}`}
    >
      {displayLabel}
    </Badge>
  );
}
