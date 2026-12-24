import { createBrowserRouter } from 'react-router-dom';
import { AppShell } from '../components/layout/app-shell';
import {
  AdminPage,
  ReportsPanel,
  ResponsiblesPanel,
} from '../pages/admin-page';
import { OverviewPanel } from '../pages/admin-overview';
import { UsersPanel } from '../pages/admin-users';
import { AccountPage } from '../pages/account-page';
import { DashboardPage } from '../pages/dashboard-page';
import { ForgotPasswordPage } from '../pages/forgot-password-page';
import { HomePage } from '../pages/home-page';
import { LoginPage } from '../pages/login-page';
import { NotFoundPage } from '../pages/not-found-page';
import { ConversationPage } from '../pages/conversation-page';
import { MessagesPage } from '../pages/messages-page';
import { NotificationsPage } from '../pages/notifications-page';
import { OrganizationPage } from '../pages/organization-page';
import { OrganizationsPage } from '../pages/organizations-page';
import { FollowingPage } from '../pages/following-page';
import { PetProfilePage } from '../pages/pet-profile-page';
import { PetsPage } from '../pages/pets-page';
import { PrivacyPage } from '../pages/privacy-page';
import { SupportsPage } from '../pages/supports-page';
import { RegisterPage } from '../pages/register-page';
import { ResetPasswordPage } from '../pages/reset-password-page';
import { ResponsiblePage } from '../pages/responsible-page';
import { ReportsPage } from '../pages/reports-page';
import { TermsPage } from '../pages/terms-page';
import { TransparencyPage } from '../pages/transparency-page';
import { VerifyEmailPage } from '../pages/verify-email-page';
import { PaymentsRoute } from './payments-route';
import { ProtectedRoute } from './protected-route';

export const router = createBrowserRouter([
  {
    path: '/',
    element: <AppShell />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'login', element: <LoginPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'forgot-password', element: <ForgotPasswordPage /> },
      { path: 'reset-password', element: <ResetPasswordPage /> },
      { path: 'account', element: <AccountPage /> },
      { path: 'privacy', element: <PrivacyPage /> },
      { path: 'terms', element: <TermsPage /> },
      { path: 'responsible-profile', element: <ResponsiblePage /> },
      { path: 'pets', element: <PetsPage /> },
      { path: 'pets/:slug', element: <PetProfilePage /> },
      { path: 'verify-email', element: <VerifyEmailPage /> },
      { path: 'organizations', element: <OrganizationsPage /> },
      { path: 'organizations/:slug', element: <OrganizationPage /> },
      { path: 'messages', element: <MessagesPage /> },
      { path: 'messages/:id', element: <ConversationPage /> },
      { path: 'notifications', element: <NotificationsPage /> },
      { path: 'following', element: <FollowingPage /> },
      {
        path: 'supports',
        element: (
          <PaymentsRoute>
            <SupportsPage />
          </PaymentsRoute>
        ),
      },
      {
        path: 'transparency',
        element: (
          <PaymentsRoute>
            <TransparencyPage />
          </PaymentsRoute>
        ),
      },
      { path: 'reports', element: <ReportsPage /> },
      {
        path: 'admin',
        element: (
          <ProtectedRoute allowedRoles={['admin']}>
            <AdminPage />
          </ProtectedRoute>
        ),
        children: [
          { index: true, element: <OverviewPanel /> },
          { path: 'users', element: <UsersPanel /> },
          { path: 'responsibles', element: <ResponsiblesPanel /> },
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
