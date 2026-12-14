import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

type StatCardTone = 'blue' | 'teal' | 'violet' | 'amber';
const toneStyles: Record<StatCardTone, string> = {
  blue: 'bg-primary/10 text-primary',
  teal: 'bg-success/10 text-success',
  violet: 'bg-info/10 text-info',
  amber: 'bg-warning/10 text-warning',
};

type StatCardProps = {
  label: string;
  value: number | string;
  icon: LucideIcon;
  tone?: StatCardTone;
  detail?: string;
  unavailable?: boolean;
};

export function StatCard({
  label,
  value,
  icon: Icon,
  tone = 'blue',
  detail,
  unavailable = false,
}: StatCardProps) {
  return (
    <Card className="h-full min-h-[84px] rounded-md border-border bg-card shadow-none transition-colors duration-150 group-hover/stat:border-primary/40">
      <CardContent className="relative flex min-h-[82px] items-center gap-2.5 p-2.5">
        <div className={`grid size-8 shrink-0 place-items-center rounded-sm ${toneStyles[tone]}`}>
          <Icon size={16} aria-hidden="true" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="mb-0.5 mt-0 text-[11px] font-medium leading-tight text-muted-foreground">
            {label}
          </p>

          <strong
            className={unavailable
              ? 'block text-base font-semibold leading-tight text-muted-foreground'
              : 'block text-xl font-bold leading-tight tracking-tight text-foreground'}
            title={unavailable ? 'Data unavailable' : undefined}
            aria-label={unavailable ? `${label}: data unavailable` : undefined}
          >
            {value}
          </strong>

          {detail && (
            <span className="mt-0.5 block text-[10px] leading-tight text-muted-foreground">
              {detail}
            </span>
          )}
        </div>

        <ArrowUpRight
          className="absolute right-2.5 top-2.5 text-muted-foreground opacity-40 transition-colors group-hover/stat:text-primary"
          size={13}
          aria-hidden="true"
        />
      </CardContent>
    </Card>
  );
}
