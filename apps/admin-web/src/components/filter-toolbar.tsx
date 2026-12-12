import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

type FilterToolbarProps = {
  children: ReactNode;
  actions?: ReactNode;
  className?: string;
  label?: string;
};

export function FilterToolbar({
  children,
  actions,
  className,
  label = 'Filter options',
}: FilterToolbarProps) {
  return (
    <section
      aria-label={label}
      className={cn(
        'flex flex-col gap-3 rounded-xl border border-border bg-card p-3 sm:flex-row sm:items-center sm:justify-between',
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2.5">
        {children}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </section>
  );
}
