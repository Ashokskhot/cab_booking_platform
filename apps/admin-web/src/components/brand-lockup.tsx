import { CarFront } from 'lucide-react';
import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

type BrandLockupProps = HTMLAttributes<HTMLDivElement>;

export function BrandLockup({ className, ...props }: BrandLockupProps) {
  return (
    <div className={cn('inline-flex w-fit items-center gap-3 text-inherit no-underline', className)} {...props}>
      <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-primary/20 bg-primary/10 text-primary">
        <CarFront size={22} strokeWidth={2} />
      </span>
      <span className="grid gap-0.5 text-sm font-bold leading-tight tracking-tight">
        Cab Booking Platform
        <small className="text-[11px] font-medium text-current/65">Administration</small>
      </span>
    </div>
  );
}
