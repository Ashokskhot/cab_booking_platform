import { ArrowUpRight, type LucideIcon } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';

type StatCardTone = 'blue' | 'teal' | 'violet' | 'amber';
const toneStyles: Record<StatCardTone, string> = {
  blue: 'bg-[#edf0ff] text-primary',
  teal: 'bg-[#e4f5f2] text-[#0d8278]',
  violet: 'bg-[#f0ebff] text-[#7553c7]',
  amber: 'bg-[#fff3dc] text-[#a56b12]',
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
    <Card className="h-full min-h-[138px] rounded-[18px] border-[#e5eaf2] shadow-[0_2px_4px_rgb(23_37_84_/_3%),0_8px_22px_rgb(23_37_84_/_4%)] transition-[border-color,box-shadow,transform] duration-150 group-hover/stat:-translate-y-0.5 group-hover/stat:border-[#cbd6f3] group-hover/stat:shadow-[0_8px_24px_rgb(31_56_135_/_9%)]">
      <CardContent className="relative flex min-h-[136px] items-start gap-[15px] p-[21px]">
        <div className={`grid size-[42px] shrink-0 place-items-center rounded-[14px] ${toneStyles[tone]}`}>
          <Icon size={18} aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="mb-2 mt-px text-[11px] font-bold leading-[1.4] text-[#71819a]">{label}</p>
          <strong
            className={unavailable
              ? 'block text-[17px] font-bold leading-tight text-[#8793a3]'
              : 'block text-[clamp(1.65rem,2.2vw,2rem)] font-extrabold leading-[1.05] tracking-[-0.055em] text-brand-navy'}
            title={unavailable ? 'Data unavailable' : undefined}
            aria-label={unavailable ? `${label}: data unavailable` : undefined}
          >
            {value}
          </strong>
          {detail && <span className="mt-2 block text-[10px] font-semibold text-[#8a96a8]">{detail}</span>}
        </div>
        <ArrowUpRight className="absolute right-[18px] top-5 text-[#9aa8bb] opacity-60 transition-all duration-150 group-hover/stat:translate-x-0.5 group-hover/stat:-translate-y-0.5 group-hover/stat:text-primary group-hover/stat:opacity-100" size={16} aria-hidden="true" />
      </CardContent>
    </Card>
  );
}
