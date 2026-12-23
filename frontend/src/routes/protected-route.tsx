import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuthStore } from '../context/auth-store';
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
  const { pathname } = useLocation();

  if (!currentUser) {
    return <Navigate replace state={{ from: pathname }} to="/login" />;
  }

  if (allowedRoles && !allowedRoles.includes(currentUser.role)) {
    return <Navigate replace to="/" />;
  }

  if (needsResponsibleProfile(currentUser)) {
    return <Navigate replace to="/responsible-profile" />;
  }

  return <>{children}</>;
}
