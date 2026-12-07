import { AlertCircle, Inbox } from 'lucide-react';
import { Button } from '@/components/ui/button';

type StateMessageProps = {
  title: string;
  description: string;
  kind?: 'empty' | 'error';
  onRetry?: () => void;
  retryLabel?: string;
};

export function StateMessage({
  title,
  description,
  kind = 'empty',
  onRetry,
  retryLabel = 'Try again',
}: StateMessageProps) {
  const Icon = kind === 'error' ? AlertCircle : Inbox;
  return (
    <section
      className={`mx-auto flex min-h-52 max-w-xl flex-col items-center justify-center px-6 py-10 text-center ${kind === 'error' ? 'text-destructive' : 'text-muted-foreground'}`}
      role={kind === 'error' ? 'alert' : undefined}
    >
      <span className={`mb-3 grid size-11 place-items-center rounded-2xl ${kind === 'error' ? 'bg-destructive/10' : 'bg-muted'}`}>
        <Icon size={22} aria-hidden="true" />
      </span>
      <h3 className="m-0 text-sm font-bold text-foreground">{title}</h3>
      <p className="mb-0 mt-1.5 max-w-sm text-xs leading-relaxed text-muted-foreground">{description}</p>
      {onRetry && (
        <Button className="mt-4" variant="outline" size="sm" onClick={onRetry}>
          {retryLabel}
        </Button>
      )}
    </section>
  );
}
