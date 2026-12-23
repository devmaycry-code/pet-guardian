import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '../features/auth/auth-store';
import type { UserRole } from '../types/domain';
import { needsResponsibleProfile } from '../utils/access';

export function ProtectedRoute({
  children,
  allowedRoles,
}: {
  children: ReactNode;
  allowedRoles?: UserRole[];
}) {
  const currentUser = useAuthStore((state) => state.currentUser);

  if (!currentUser) {
    return <Navigate replace to="/login" />;
  }

  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return <Navigate replace to="/" />;
  }

  if (needsResponsibleProfile(currentUser)) {
    return <Navigate replace to="/responsavel" />;
  }

  return <>{children}</>;
}
