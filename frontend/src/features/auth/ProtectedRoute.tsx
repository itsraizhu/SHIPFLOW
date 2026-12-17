import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from './AuthContext';
import { useI18n } from '@/features/i18n/I18nContext';
import { LoadingState } from '@/components/ui/data-state';

export function ProtectedRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const { t } = useI18n();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <LoadingState
          title={t.auth.verifyingSessionTitle}
          description={t.auth.verifyingSessionDesc}
        />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  return <Outlet />;
}

export function GuestRoute() {
  const { isAuthenticated, isLoading } = useAuth();
  const { t } = useI18n();

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center p-6">
        <LoadingState
          title={t.auth.loadingWorkspaceTitle}
          description={t.auth.loadingWorkspaceDesc}
        />
      </div>
    );
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return <Outlet />;
}
