import { LoaderCircle } from 'lucide-react';

export function LoadingIndicator({
  label = 'Loading',
}: {
  label?: string;
}) {
  return (
    <span className="inline-flex items-center gap-2 text-sm text-muted-foreground" role="status">
      <LoaderCircle className="animate-spin" size={17} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
