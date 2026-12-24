import { Link, NavLink, Outlet, ScrollRestoration } from 'react-router-dom';
import { useAuthStore } from '../../context/auth-store';
import { usePaymentsEnabled } from '../../context/runtime-store';
import { authService } from '../../services/auth-service';
import type { User } from '../../types/domain';
import { canAccessNgoDashboard, roleLabels } from '../../utils/access';
import { Icon, type IconName } from '../ui/icons';
import { NotificationBell } from './notification-bell';
import { VerifyEmailBanner } from '../ui/verify-email-notice';

interface NavItem {
  to: string;
  label: string;
  icon: IconName;
}

const roleItem = (user: User | null): NavItem | null => {
  if (user?.role === 'admin') {
    return { to: '/admin', label: 'Análise', icon: 'board' };
  }

  if (user?.role === 'pawdrinho') {
    return { to: '/my-pets', label: 'Meus pets', icon: 'home' };
  }

  return canAccessNgoDashboard(user)
    ? { to: '/ngo/dashboard', label: 'Painel', icon: 'board' }
    : null;
};

const navFor = (user: User | null, paymentsEnabled: boolean): NavItem[] => {
  const own = roleItem(user);
  return [
    { to: '/pets', label: 'Pets', icon: 'paw' },
    ...(user
      ? [{ to: '/following', label: 'Seguindo', icon: 'bookmark' } as const]
      : []),
    ...(paymentsEnabled
      ? [
          {
            to: '/supports',
            label: user ? 'Apoios' : 'Apoiar',
            icon: 'heart',
          } as const,
          {
            to: '/transparency',
            label: 'Transparência',
            icon: 'receipt',
          } as const,
        ]
      : []),
    { to: '/organizations', label: 'ONGs', icon: 'shield' },
    ...(own ? [own] : []),
  ];
};

function Logo() {
  return (
    <span className="flex items-center gap-2.5 font-display text-2xl font-bold">
      <span className="flex size-10 items-center justify-center rounded-xl bg-sun text-care-deep">
        <Icon className="size-7" name="paw" />
      </span>
      {/* Leaves room for the three icons on the narrowest phones. */}
      <span className="max-[374px]:hidden">PetGuardian</span>
    </span>
  );
}

export function AppShell() {
  const currentUser = useAuthStore((state) => state.currentUser);
  const paymentsEnabled = usePaymentsEnabled();
  const nav = navFor(currentUser, paymentsEnabled);
  // Five items truncate the labels on phones; these stay in the footer.
  const tabs =
    nav.length > 4
      ? nav.filter(
          (item) => !['/transparency', '/organizations'].includes(item.to),
        )
      : nav;

  return (
    <div className="flex min-h-screen flex-col">
      <a
        className="btn btn-act sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50"
        href="#content"
      >
        Ir para o conteúdo
      </a>
      <header className="bg-care-deep text-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link aria-label="PetGuardian, início" to="/">
            <Logo />
          </Link>
          <nav aria-label="Principal" className="hidden gap-1 lg:flex">
            {nav.map((item) => (
              <NavLink
                key={item.to}
                className={({ isActive }) =>
                  `rounded-lg px-3 py-2 font-semibold transition-colors ${
                    isActive ? 'bg-white text-care-deep' : 'hover:bg-white/12'
                  }`
                }
                to={item.to}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
          {currentUser ? (
            <div className="flex items-center gap-1 sm:gap-3">
              <Link
                aria-label="Conversas"
                className="flex size-11 items-center justify-center rounded-xl hover:bg-white/12"
                title="Conversas"
                to="/messages"
              >
                <Icon className="size-6" name="chat" />
              </Link>
              <NotificationBell key={currentUser.id} />
              <Link
                aria-label={`Minha conta: ${currentUser.name}`}
                className="flex min-h-11 min-w-11 items-center justify-center gap-3 rounded-xl hover:bg-white/12 sm:px-3"
                title="Minha conta"
                to="/account"
              >
                <span className="hidden text-right text-sm leading-tight sm:block">
                  <span className="block max-w-44 truncate font-semibold">
                    {currentUser.name}
                  </span>
                  <span className="block text-white/75">
                    {roleLabels[currentUser.role]}
                  </span>
                </span>
                <Icon className="size-6" name="user" />
              </Link>
              <button
                className="min-h-11 rounded-xl border border-white/40 px-4 font-semibold hover:bg-white/12 max-sm:hidden"
                onClick={() => {
                  void authService.logout();
                }}
                type="button"
              >
                Sair
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                className="btn text-white hover:bg-white/12 max-sm:hidden"
                to="/register"
              >
                Criar conta
              </Link>
              <Link
                className="btn bg-white text-care-deep hover:bg-care-soft"
                to="/login"
              >
                Entrar
              </Link>
            </div>
          )}
        </div>
      </header>

      <VerifyEmailBanner />

      <main className="flex-1" id="content" tabIndex={-1}>
        <Outlet />
      </main>

      <footer className="bg-care-deep pb-20 text-white lg:pb-0">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-[1fr_auto_auto] md:gap-16">
          <div>
            <Logo />
            <p className="mt-3 max-w-sm text-white/80">
              Você pode proteger uma vida mesmo sem levá-la para casa.
            </p>
          </div>
          <nav aria-label="Rodapé" className="grid content-start gap-2">
            <Link className="hover:underline" to="/pets">
              Conhecer os pets
            </Link>
            <Link className="hover:underline" to="/organizations">
              Conhecer as ONGs
            </Link>
            {paymentsEnabled ? (
              <Link className="hover:underline" to="/transparency">
                Como o dinheiro é usado
              </Link>
            ) : null}
            <Link className="hover:underline" to="/my-pets">
              Criar o perfil do meu pet
            </Link>
            <Link className="hover:underline" to="/register">
              Cadastrar ONG ou lar temporário
            </Link>
            <Link className="hover:underline" to="/terms">
              Termos de uso
            </Link>
            <Link className="hover:underline" to="/privacy">
              Política de privacidade
            </Link>
          </nav>
          <div>
            <p className="font-semibold">Viu algo errado?</p>
            <Link
              className="mt-2 inline-flex items-center gap-2 hover:underline"
              to="/reports"
            >
              <Icon name="flag" />
              Fazer uma denúncia
            </Link>
          </div>
        </div>
      </footer>

      <nav
        aria-label="Principal"
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {tabs.map((item) => (
          <NavLink
            key={item.to}
            className={({ isActive }) =>
              `flex min-w-0 flex-1 flex-col items-center gap-0.5 border-t-3 px-0.5 pt-2 pb-1.5 text-xs font-semibold ${
                isActive
                  ? 'border-care text-care'
                  : 'border-transparent text-muted'
              }`
            }
            to={item.to}
          >
            <Icon className="size-6" name={item.icon} />
            <span className="max-w-full truncate">{item.label}</span>
          </NavLink>
        ))}
      </nav>
      <ScrollRestoration />
    </div>
  );
}
