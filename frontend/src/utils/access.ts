import type { Pet, User, UserRole } from '../types/domain';

export const roleLabels: Record<UserRole, string> = {
  pawdrinho: 'Pawdrinho',
  ngo_manager: 'Gestor de ONG',
  temporary_home_manager: 'Lar temporário',
  admin: 'Administrador',
};

export const canAccessNgoDashboard = (user: User | null) =>
  user?.role === 'ngo_manager' || user?.role === 'temporary_home_manager';

export const dashboardPathFor = (user: User | null) =>
  canAccessNgoDashboard(user) ? '/ngo/dashboard' : '/my-pets';

/** Organization and home IDs come from different tables and may be equal. */
export const managesPet = (user: User | null, pet: Pet) =>
  user !== null &&
  (pet.tutor
    ? pet.tutor.id === user.id
    : user.organizationId
      ? pet.organizationId === user.organizationId
      : user.temporaryHomeId !== undefined && pet.temporaryHomeId === user.temporaryHomeId);

export const needsResponsibleProfile = (user: User | null) =>
  (user?.role === 'ngo_manager' && !user.organizationId) ||
  (user?.role === 'temporary_home_manager' && !user.temporaryHomeId);

export const homePathFor = (user: User | null) => {
  if (user?.role === 'admin') {
    return '/admin';
  }

  if (needsResponsibleProfile(user)) {
    return '/responsible-profile';
  }

  return canAccessNgoDashboard(user) ? '/ngo/dashboard' : '/pets';
};

/** Returns to the page that asked for the login; manager accounts without a profile finish signing up first. */
export const pathAfterLogin = (user: User | null, state: unknown) => {
  const from = (state as { from?: unknown } | null)?.from;

  return typeof from === 'string' && !needsResponsibleProfile(user) ? from : homePathFor(user);
};

export const canSponsorPets = (user: User | null) => user?.role === 'pawdrinho';

export const canFollowPets = (user: User | null) => Boolean(user);

export const canReport = () => true;
