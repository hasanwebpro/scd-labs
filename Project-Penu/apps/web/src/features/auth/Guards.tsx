import type { Role } from '@temo/shared';
import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { EmptyState, PageLoader } from '../../components/ui/Feedback';
import { useAuth } from './AuthContext';

export function RequireAuth({ children, role, seller }: { children: ReactNode; role?: Role; seller?: boolean }) {
  const { user, loading } = useAuth();
  const loc = useLocation();
  if (loading) return <PageLoader />;
  if (!user) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />;
  if (role && user.role !== role) return <EmptyState icon="lock" title="Access denied" text="Your account does not have permission to view this page." />;
  if (seller && user.seller?.status !== 'ACTIVE') return <Navigate to="/seller/apply" replace />;
  return <>{children}</>;
}
