import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { publicHttp } from '../api/http';
import { useAuthStore } from '../context/auth-store';
import { LoginPage } from './login-page';
import { RegisterPage } from './register-page';

let root: Root;
let container: HTMLElement;
const initialize =
  vi.fn<NonNullable<Window['google']>['accounts']['id']['initialize']>();
const options = { client_id: 'client', nonce: 'app-nonce' };

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  vi.stubGlobal('google', {
    accounts: { id: { initialize, renderButton: vi.fn() } },
  });
  container = document.createElement('div');
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  useAuthStore.getState().clearSession();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function render(path: string, result: typeof options | null = options) {
  vi.spyOn(publicHttp, 'get').mockResolvedValue({ data: { result } });
  await act(async () => {
    root.render(
      <MemoryRouter
        initialEntries={[{ pathname: path, state: { from: '/feed' } }]}
      >
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/feed" element="Feed" />
          <Route path="/responsible-profile" element="Perfil" />
        </Routes>
      </MemoryRouter>,
    );
    await Promise.resolve();
  });
}

const chooseGoogleAccount = () =>
  act(async () => {
    initialize.mock.calls[0][0].callback({ credential: 'google-token' });
    await Promise.resolve();
  });

const session = (role: string) => ({
  data: {
    result: {
      access_token: 'app-token',
      user: {
        id: 10,
        role,
        name: 'Ana',
        email: 'ana@gmail.com',
        email_verified: true,
      },
    },
  },
});

it('uses the selected role and takes new managers to their profile', async () => {
  const post = vi.spyOn(publicHttp, 'post').mockResolvedValue(session('ONG'));
  await render('/register');
  expect(initialize).toHaveBeenCalledWith(expect.objectContaining(options));
  act(() =>
    container.querySelector<HTMLInputElement>('[value="ONG"]')!.click(),
  );
  await chooseGoogleAccount();
  expect(post).toHaveBeenCalledWith('/auth/google', {
    credential: 'google-token',
    role: 'ONG',
  });
  expect(useAuthStore.getState().accessToken).toBe('app-token');
  expect(container.textContent).toBe('Perfil');
});

it('asks for a local password only when linking and returns to the requested page', async () => {
  const post = vi
    .spyOn(publicHttp, 'post')
    .mockRejectedValueOnce({
      isAxiosError: true,
      response: { data: { errors: { password: ['Confirme'] } } },
    })
    .mockResolvedValueOnce(session('USER'));
  await render('/login');
  await chooseGoogleAccount();
  expect(container.textContent).toContain('Vincular e entrar');
  expect(useAuthStore.getState().accessToken).toBeNull();
  const input = container.querySelector<HTMLInputElement>(
    'input[name="password"]',
  )!;
  input.value = 'local-password';
  await act(async () => {
    input.form!.requestSubmit();
    await Promise.resolve();
  });
  expect(post).toHaveBeenLastCalledWith('/auth/google', {
    credential: 'google-token',
    role: 'USER',
    password: 'local-password',
  });
  expect(container.textContent).toBe('Feed');
});

it('keeps password login available without Google', async () => {
  await render('/login', null);
  expect(initialize).not.toHaveBeenCalled();
  expect(container.textContent).not.toContain('ou use seu e-mail');
  expect(container.querySelector('input[type="password"]')).toBeTruthy();
});
