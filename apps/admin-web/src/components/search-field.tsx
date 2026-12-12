import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';

type SearchFieldProps = {
  value: string;
  placeholder: string;
  ariaLabel: string;
  onChange: (value: string) => void;
};

export function SearchField({
  value,
  placeholder,
  ariaLabel,
  onChange,
}: SearchFieldProps) {
  return (
    <div className="relative w-full min-w-0 sm:w-[min(100%,280px)] sm:mr-auto">
      <Search className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-muted-foreground" size={16} aria-hidden="true" />
      <Input
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={ariaLabel}
        className="h-10 rounded-xl bg-background pl-10 pr-10 text-xs"
      />
      {value && (
        <button
          className="absolute right-2 top-1/2 z-10 grid size-7 -translate-y-1/2 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          type="button"
          onClick={() => onChange('')}
          aria-label={`Clear ${ariaLabel.toLowerCase()}`}
        >
          <X size={15} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
