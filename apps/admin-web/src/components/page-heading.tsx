import type { ReactNode } from 'react';

type PageHeadingProps = {
  title: string;
  description?: string;
  actions?: ReactNode;
};

export function PageHeading({
  title,
  description,
  actions,
}: PageHeadingProps) {
  return (
    <header className="mb-7 flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
      <div className="min-w-0">
        <h1 className="m-0 text-2xl font-bold leading-tight tracking-tight text-foreground sm:text-3xl">{title}</h1>
        {description && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex w-full flex-wrap items-center gap-2 md:w-auto">{actions}</div>}
    </header>
  );
}
