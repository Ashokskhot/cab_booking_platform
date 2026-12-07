import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../../features/auth/hooks/use-auth';

export function ProtectedRoute({ children }: { children: ReactNode }) {
  const { user, status } = useAuth();
  if (status === 'loading') {
    return <main className="grid min-h-screen place-items-center text-sm text-muted-foreground" aria-label="Restoring admin session">Loading…</main>;
  }
  if (!user || user.role !== 'SUPER_ADMIN' || user.status !== 'ACTIVE') {
    return <Navigate to="/login" replace />;
  }
  return children;
}

export function PublicOnlyRoute({ children }: { children: ReactNode }) {
  const { user, status } = useAuth();
  if (status === 'loading') {
    return <main className="grid min-h-screen place-items-center text-sm text-muted-foreground" aria-label="Restoring admin session">Loading…</main>;
  }
  if (user?.role === 'SUPER_ADMIN' && user.status === 'ACTIVE') {
    return <Navigate to="/" replace />;
  }
  return children;
}
