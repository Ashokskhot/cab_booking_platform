import { Badge } from '@/components/ui/badge';

const statusStyles: Record<string, string> = {
  ACTIVE: 'border-teal-200 bg-teal-50 text-brand-teal',
  APPROVED: 'border-teal-200 bg-teal-50 text-brand-teal',
  PENDING_APPROVAL: 'border-amber-200 bg-amber-50 text-warning',
  PENDING_VERIFICATION: 'border-amber-200 bg-amber-50 text-warning',
  PENDING: 'border-amber-200 bg-amber-50 text-warning',
  REJECTED: 'border-red-200 bg-red-50 text-destructive',
  SUSPENDED: 'border-red-200 bg-red-50 text-destructive',
  EXPIRED: 'border-red-200 bg-red-50 text-destructive',
  CURRENT: 'border-blue-200 bg-blue-50 text-primary',
  REPLACED: 'border-slate-200 bg-slate-100 text-slate-600',
  DEACTIVATED: 'border-slate-200 bg-slate-100 text-slate-600',
};

export function StatusBadge({ status }: { status?: string }) {
  const label = status ? status.replaceAll('_', ' ') : 'UNKNOWN';
  return (
    <Badge
      variant="outline"
      className={`h-6 rounded-full px-2 text-[10px] font-bold ${statusStyles[status ?? ''] ?? 'border-slate-200 bg-slate-50 text-slate-700'}`}
    >
      {label}
    </Badge>
  );
}
