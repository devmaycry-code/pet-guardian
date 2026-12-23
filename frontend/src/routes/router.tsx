import { createBrowserRouter } from 'react-router-dom';
import { AppShell } from '../components/layout/app-shell';
import {
  AdminPage,
  ReportsPanel,
  ResponsiblesPanel,
} from '../pages/admin-page';
import { DashboardPage } from '../pages/dashboard-page';
import { HomePage } from '../pages/home-page';
import { LoginPage } from '../pages/login-page';
import { NotFoundPage } from '../pages/not-found-page';
import { OrganizationPage } from '../pages/organization-page';
import { FollowingPage } from '../pages/following-page';
import { PetProfilePage } from '../pages/pet-profile-page';
import { PetsPage } from '../pages/pets-page';
import { SupportsPage } from '../pages/supports-page';
import { RegisterPage } from '../pages/register-page';
import { ResponsiblePage } from '../pages/responsible-page';
import { ReportsPage } from '../pages/reports-page';
import { TransparencyPage } from '../pages/transparency-page';
import { ProtectedRoute } from './protected-route';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'responsible-profile', element: <ResponsiblePage /> },
      { path: 'pets', element: <PetsPage /> },
      { path: 'pets/:slug', element: <PetProfilePage /> },
      { path: 'organizations/:slug', element: <OrganizationPage /> },
      { path: 'following', element: <FollowingPage /> },
      { path: 'supports', element: <SupportsPage /> },
      { path: 'transparency', element: <TransparencyPage /> },
      { path: 'reports', element: <ReportsPage /> },
      {
        path: 'admin',
        element: (
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminPage />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <ResponsiblesPanel /> },
          { path: 'reports', element: <ReportsPanel /> },
        ],
      },
      {
        path: 'ngo/dashboard',
        element: (
          <ProtectedRoute
            allowedRoles={['ngo_manager', 'temporary_home_manager']}
          >
            <DashboardPage />
          </ProtectedRoute>
        ),
      },
      {
        path: 'my-pets',
        element: (
          <ProtectedRoute allowedRoles={['pawdrinho']}>
            <DashboardPage />
          </ProtectedRoute>
        ),
      },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
]);
