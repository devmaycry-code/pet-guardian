import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { RouterProvider } from 'react-router-dom';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
  type MockInstance,
} from 'vitest';
import { useAuthStore } from '../context/auth-store';
import { adminService } from '../services/admin-service';
import { initialAppData } from '../test/app-data';
import { router } from './router';

let root: Root;
let container: HTMLElement;
let loadReports: MockInstance<typeof adminService.reports>;

const open = async (path: string) => {
  await act(async () => {
    await router.navigate(path);
    root.render(<RouterProvider router={router} />);
  });
};

describe('routes', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('scrollTo', vi.fn());
    const empty = {
      data: [],
      meta: { current_page: 1, last_page: 1, total: 0 },
    };
    vi.spyOn(adminService, 'responsibles').mockResolvedValue(empty);
    loadReports = vi.spyOn(adminService, 'reports').mockResolvedValue(empty);
    container = document.createElement('div');
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    useAuthStore.getState().clearSession();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('shows the not found page for unknown addresses', async () => {
    await open('/does-not-exist');

    expect(container.textContent).toContain('Não encontramos esta página');
  });

  it('opens the admin reports from the address', async () => {
    useAuthStore
      .getState()
      .setCurrentUser({ ...initialAppData.users[0], role: 'admin' });
    await open('/admin/reports');

    expect(container.textContent).toContain('Nenhuma denúncia nesta situação.');
    expect(router.state.location.pathname).toBe('/admin/reports');
  });

  it('asks for login before opening the admin reports', async () => {
    await open('/admin/reports');

    expect(router.state.location.pathname).toBe('/login');
    expect(loadReports).not.toHaveBeenCalled();
  });
});
