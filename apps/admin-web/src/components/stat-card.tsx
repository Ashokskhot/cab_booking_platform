import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

type StatCardTone = 'blue' | 'teal' | 'violet' | 'amber';
const toneStyles: Record<StatCardTone, string> = {
  blue: 'bg-primary/10 text-primary',
  teal: 'bg-success/10 text-success',
  violet: 'bg-brand-navy/10 text-brand-navy',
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
    <Card className="h-full min-h-[138px] rounded-xl transition-[border-color,box-shadow,transform] duration-150 group-hover/stat:-translate-y-0.5 group-hover/stat:border-primary/30 group-hover/stat:shadow-[var(--cb-shadow-md)]">
      <CardContent className="relative flex min-h-[136px] items-start gap-4 p-5">
        <div className={`grid size-11 shrink-0 place-items-center rounded-xl ${toneStyles[tone]}`}>
          <Icon size={18} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="mb-2 mt-px text-[11px] font-bold leading-[1.4] text-muted-foreground">{label}</p>
          <strong
            className={unavailable
              ? 'block text-[17px] font-bold leading-tight text-muted-foreground'
              : 'block text-[clamp(1.65rem,2.2vw,2rem)] font-extrabold leading-[1.05] tracking-[-0.055em] text-foreground'}
            title={unavailable ? 'Data unavailable' : undefined}
            aria-label={unavailable ? `${label}: data unavailable` : undefined}
          >
            {value}
          </strong>
          {detail && <span className="mt-2 block text-[10px] font-semibold text-muted-foreground">{detail}</span>}
        </div>
        <ArrowUpRight className="absolute right-[18px] top-5 text-muted-foreground opacity-60 transition-all duration-150 group-hover/stat:translate-x-0.5 group-hover/stat:-translate-y-0.5 group-hover/stat:text-primary group-hover/stat:opacity-100" size={16} aria-hidden="true" />
      </CardContent>
    </Card>
  );
}
