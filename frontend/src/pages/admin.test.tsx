import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  adminService,
  type AdminOverview,
  type AdminUser,
} from '../services/admin-service';
import { OverviewPanel } from './admin-overview';
import { AdminPage, ReportsPanel, ResponsiblesPanel } from './admin-page';
import { UsersPanel } from './admin-users';

let root: Root;
let container: HTMLElement;
let visit = 0;
let router: ReturnType<typeof createMemoryRouter>;

const pageOf = <T,>(data: T[], last = 1) => ({
  data,
  meta: { current_page: 1, last_page: last, total: data.length },
});

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

const open = async (path: string) => {
  router = createMemoryRouter(
    [
      {
        path: '/admin',
        element: <AdminPage />,
        children: [
          { index: true, element: <OverviewPanel /> },
          { path: 'users', element: <UsersPanel /> },
          { path: 'responsibles', element: <ResponsiblesPanel /> },
          { path: 'reports', element: <ReportsPanel /> },
        ],
      },
    ],
    { initialEntries: [path] },
  );
  // A new key starts over when the same test opens another address.
  visit += 1;
  act(() => root.render(<RouterProvider key={visit} router={router} />));
  await settle();
};

const text = () => container.textContent ?? '';

const button = (label: string) =>
  [...container.querySelectorAll('button')].find(
    (entry) => entry.textContent === label,
  );

const click = async (label: string) => {
  act(() => button(label)?.click());
  await settle();
};

const choose = async (label: string, value: string) => {
  act(() => {
    const field = container.querySelector<HTMLSelectElement>(
      `select[aria-label="${label}"]`,
    );
    if (field) {
      field.value = value;
      field.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  await settle();
};

const overview = (pending: Partial<AdminOverview['pending']> = {}) => ({
  pending: {
    open_reports: 0,
    reviewing_reports: 0,
    organizations: 0,
    temporary_homes: 0,
    ...pending,
  },
  totals: {
    users: { total: 40, recent: 6 },
    pets: { total: 30, recent: 2 },
    help_requests: { total: 9, recent: 1 },
  },
  open_help_requests: 4,
});

const user = (changes: Partial<AdminUser> = {}): AdminUser => ({
  id: 5,
  name: 'Caio Melo',
  email: 'caio@exemplo.test',
  email_verified: true,
  role: 'USER',
  city: 'Curitiba',
  state: 'PR',
  restricted: false,
  pets_count: 2,
  created_at: '2026-12-20T12:00:00Z',
  ...changes,
});

describe('administration', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    vi.spyOn(adminService, 'reports').mockResolvedValue(pageOf([]));
    vi.spyOn(adminService, 'responsibles').mockResolvedValue(pageOf([]));
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('leads from what waits for the team to its list', async () => {
    const reports = vi.spyOn(adminService, 'reports');
    const responsibles = vi.spyOn(adminService, 'responsibles');
    vi.spyOn(adminService, 'overview').mockResolvedValue(
      overview({ reviewing_reports: 1, temporary_homes: 3 }),
    );
    await open('/admin');

    expect(text()).toContain('1 denúncia em análise');
    expect(text()).toContain('3 lares temporários para verificar');
    expect(text()).not.toContain('denúncias abertas');
    expect(text()).toContain('+6 em 7 dias');
    expect(text()).toContain('4 abertos agora');

    act(() => {
      container
        .querySelector<HTMLElement>('a[href="/admin/reports?status=REVIEWING"]')
        ?.click();
    });
    await settle();
    expect(reports).toHaveBeenLastCalledWith('REVIEWING', 1);

    await open('/admin/responsibles?type=temporary_home');
    expect(responsibles).toHaveBeenLastCalledWith('temporary_home', false, 1);
  });

  it('says when nothing waits and when it could not load', async () => {
    const load = vi
      .spyOn(adminService, 'overview')
      .mockResolvedValue(overview());
    await open('/admin');
    expect(text()).toContain('Tudo em dia');

    load.mockRejectedValue(new Error('500'));
    await open('/admin');
    expect(text()).toContain('Não foi possível carregar os números');
  });

  it('keeps search, filters and page in the address', async () => {
    const users = vi
      .spyOn(adminService, 'users')
      .mockResolvedValue(pageOf([user()], 3));
    await open('/admin/users?search=caio&page=2');
    expect(users).toHaveBeenLastCalledWith(
      { search: 'caio', role: '', restricted: false },
      2,
    );
    expect(text()).toContain('Curitiba, PR · 2 pets');

    await choose('Tipo de conta', 'ONG');
    expect(router.state.location.search).toBe('?search=caio&role=ONG');

    const field = container.querySelector('input');
    if (field) field.value = '  marina ';
    act(() => {
      container
        .querySelector('form')
        ?.dispatchEvent(
          new Event('submit', { bubbles: true, cancelable: true }),
        );
    });
    await settle();
    expect(users).toHaveBeenLastCalledWith(
      { search: 'marina', role: 'ONG', restricted: false },
      1,
    );
  });

  it('asks before restricting and never offers it for admins', async () => {
    vi.spyOn(adminService, 'users').mockResolvedValue(pageOf([user()]));
    const restrict = vi
      .spyOn(adminService, 'setRestricted')
      .mockResolvedValue();
    const confirm = vi.fn(() => false);
    vi.stubGlobal('confirm', confirm);
    await open('/admin/users');

    await click('Impedir de comentar e conversar');
    expect(confirm).toHaveBeenCalled();
    expect(restrict).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    await click('Impedir de comentar e conversar');
    expect(restrict).toHaveBeenCalledWith(5, true);

    vi.spyOn(adminService, 'users').mockResolvedValue(
      pageOf([user({ role: 'ADMIN' })]),
    );
    await open('/admin/users');
    expect(text()).toContain('Administrador');
    expect(button('Impedir de comentar e conversar')).toBeUndefined();

    vi.spyOn(adminService, 'users').mockResolvedValue(
      pageOf([user({ restricted: true })]),
    );
    confirm.mockClear();
    await open('/admin/users?restricted=1');
    await click('Permitir de novo');
    expect(confirm).not.toHaveBeenCalled();
    expect(restrict).toHaveBeenLastCalledWith(5, false);
  });
});
