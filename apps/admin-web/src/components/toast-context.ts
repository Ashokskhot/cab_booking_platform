import { createContext } from 'react';

export type ToastKind = 'success' | 'error' | 'warning' | 'info';

export type ToastItem = {
  id: number;
  kind: ToastKind;
  title: string;
  description?: string;
};

export type ToastApi = {
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  warning: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
};

export const ToastContext = createContext<ToastApi | null>(null);

export const noopToast: ToastApi = {
  success: () => undefined,
  error: () => undefined,
  warning: () => undefined,
  info: () => undefined,
};
