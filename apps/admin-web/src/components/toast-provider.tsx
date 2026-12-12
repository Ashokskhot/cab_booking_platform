import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { Check, Info, TriangleAlert, X } from 'lucide-react';

type ToastKind = 'success' | 'error' | 'warning' | 'info';
type ToastItem = {
  id: number;
  kind: ToastKind;
  title: string;
  description?: string;
};

type ToastApi = {
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  warning: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

const icons = {
  success: Check,
  error: TriangleAlert,
  warning: TriangleAlert,
  info: Info,
};

const toastStyles: Record<ToastKind, { surface: string; icon: string }> = {
  success: { surface: 'border-success/20', icon: 'bg-success/10 text-success' },
  error: { surface: 'border-destructive/20', icon: 'bg-destructive/10 text-destructive' },
  warning: { surface: 'border-warning/25', icon: 'bg-warning/10 text-warning' },
  info: { surface: 'border-primary/20', icon: 'bg-primary/10 text-primary' },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(0);
  const timers = useRef(new Map<number, number>());
  const itemsRef = useRef<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    const timer = timers.current.get(id);
    if (timer !== undefined) window.clearTimeout(timer);
    timers.current.delete(id);
    itemsRef.current = itemsRef.current.filter((item) => item.id !== id);
    setItems(itemsRef.current);
  }, []);

  const notify = useCallback((kind: ToastKind, title: string, description?: string) => {
    if (itemsRef.current.some((item) => item.kind === kind && item.title === title && item.description === description)) {
      return;
    }
    const id = ++nextId.current;
    itemsRef.current = [...itemsRef.current.slice(-3), { id, kind, title, description }];
    setItems(itemsRef.current);
    const timer = window.setTimeout(() => dismiss(id), 5500);
    timers.current.set(id, timer);
  }, [dismiss]);

  useEffect(() => () => {
    timers.current.forEach((timer) => window.clearTimeout(timer));
    timers.current.clear();
  }, []);

  const value: ToastApi = {
    success: (title, description) => notify('success', title, description),
    error: (title, description) => notify('error', title, description),
    warning: (title, description) => notify('warning', title, description),
    info: (title, description) => notify('info', title, description),
  };

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed right-4 top-4 z-[100] flex w-[min(420px,calc(100vw-2rem))] flex-col gap-3 sm:right-6 sm:top-6" aria-live="polite" aria-relevant="additions text">
        {items.map((item) => {
          const Icon = icons[item.kind];
          const styles = toastStyles[item.kind];
          return (
            <div className={`flex items-start gap-3 rounded-xl border bg-card p-4 text-card-foreground shadow-[var(--cb-shadow-md)] animate-in fade-in slide-in-from-top-2 duration-200 motion-reduce:animate-none ${styles.surface}`} key={item.id} role={item.kind === 'error' ? 'alert' : 'status'}>
              <span className={`grid size-9 shrink-0 place-items-center rounded-xl ${styles.icon}`} aria-hidden="true"><Icon size={18} /></span>
              <div className="grid min-w-0 flex-1 gap-1 pt-0.5">
                <strong className="text-sm font-bold text-foreground">{item.title}</strong>
                {item.description && <span className="text-xs leading-relaxed text-muted-foreground">{item.description}</span>}
              </div>
              <button type="button" className="grid size-8 shrink-0 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring" onClick={() => dismiss(item.id)} aria-label="Dismiss notification">
                <X size={16} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within ToastProvider');
  return context;
}

const noopToast: ToastApi = {
  success: () => undefined,
  error: () => undefined,
  warning: () => undefined,
  info: () => undefined,
};

export function useOptionalToast() {
  return useContext(ToastContext) ?? noopToast;
}
