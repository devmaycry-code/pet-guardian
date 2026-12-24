import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { http } from '../api/http';
import { AppShell } from '../components/layout/app-shell';
import { useAuthStore } from '../context/auth-store';
import { useRuntimeStore } from '../context/runtime-store';
import { authService } from '../services/auth-service';
import { initialAppData } from '../test/app-data';
import { AccountPage } from './account-page';
import { ForgotPasswordPage } from './forgot-password-page';
import { LoginPage } from './login-page';
import { PrivacyPage } from './privacy-page';
import { RegisterPage } from './register-page';
import { ResetPasswordPage } from './reset-password-page';
import { TermsPage } from './terms-page';

vi.mock('react-router-dom', async (original) => ({
  ...(await original<typeof import('react-router-dom')>()),
  // Works only inside the browser router of the app.
  ScrollRestoration: () => null,
}));

let root: Root;
let container: HTMLElement;

const render = async (node: ReactNode, url = '/') => {
  await act(async () => {
    root.render(<MemoryRouter initialEntries={[url]}>{node}</MemoryRouter>);
    await Promise.resolve();
  });
};

const text = () => container.textContent ?? '';

/** Fills the inputs of a form in order and submits it. */
const submit = async (values: string[], form = 0) => {
  const element = container.querySelectorAll('form')[form];
  await act(async () => {
    element
      .querySelectorAll<HTMLInputElement>('input:not([readonly])')
      .forEach((input, index) => {
        Object.getOwnPropertyDescriptor(
          HTMLInputElement.prototype,
          'value',
        )?.set?.call(input, values[index]);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
    await Promise.resolve();
  });
  await act(async () => {
    element.dispatchEvent(
      new Event('submit', { bubbles: true, cancelable: true }),
    );
    await Promise.resolve();
  });
};

const apiError = (status: number, data: object) =>
  Object.assign(new Error('refused'), {
    isAxiosError: true,
    response: { status, data },
  });

describe('account access', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    useAuthStore.getState().clearSession();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('asks for the password link and tells to wait when asked too often', async () => {
    const request = vi
      .spyOn(authService, 'requestPasswordReset')
      .mockResolvedValueOnce()
      .mockRejectedValueOnce(
        apiError(429, { detail: 'Aguarde um pouco e tente de novo.' }),
      );
    await render(<ForgotPasswordPage />);

    await submit(['ana@example.com']);
    expect(request).toHaveBeenCalledWith('ana@example.com');
    expect(text()).toContain('Se houver uma conta com ana@example.com');

    await submit(['ana@example.com']);
    expect(text()).toContain('Aguarde um pouco');
    expect(text()).not.toContain('Se houver uma conta');
  });

  it('creates the new password and goes to the login with a notice', async () => {
    const reset = vi
      .spyOn(authService, 'resetPassword')
      .mockResolvedValue('done');
    await render(
      <Routes>
        <Route element={<ResetPasswordPage />} path="/reset-password" />
        <Route element={<LoginPage />} path="/login" />
      </Routes>,
      '/reset-password?email=ana%2Bpets%40example.com&token=abc',
    );

    await submit(['nova-senha']);
    expect(reset).toHaveBeenCalledWith({
      email: 'ana+pets@example.com',
      token: 'abc',
      password: 'nova-senha',
    });
    expect(text()).toContain('Senha alterada. Entre com a nova senha.');
    expect(text()).toContain('Esqueci minha senha');
  });

  it('offers another link when this one is incomplete or refused', async () => {
    await render(<ResetPasswordPage />, '/reset-password');
    expect(text()).toContain('Pedir outro link');
    expect(container.querySelector('form')).toBeNull();

    act(() => root.unmount());
    root = createRoot(container);
    vi.spyOn(authService, 'resetPassword').mockResolvedValue('invalid');
    await render(<ResetPasswordPage />, '/reset-password?email=a@b.co&token=x');
    await submit(['nova-senha']);
    expect(text()).toContain('Pedir outro link');
  });

  it('changes the e-mail and the password with the current password', async () => {
    await render(<AccountPage />);
    expect(text()).toContain('Entre para ver sua conta');

    act(() => useAuthStore.getState().setCurrentUser(initialAppData.users[0]));
    expect(text()).toContain(initialAppData.users[0].email);

    const changeEmail = vi
      .spyOn(authService, 'requestEmailChange')
      .mockRejectedValueOnce(
        apiError(422, {
          errors: { current_password: ['A senha atual não confere.'] },
        }),
      )
      .mockResolvedValueOnce();
    await submit(['nova@example.com', 'errada']);
    expect(text()).toContain('A senha atual não confere.');
    await submit(['nova@example.com', 'password']);
    expect(changeEmail).toHaveBeenLastCalledWith({
      email: 'nova@example.com',
      currentPassword: 'password',
    });
    expect(text()).toContain('Enviamos um link para nova@example.com');

    const changePassword = vi
      .spyOn(authService, 'changePassword')
      .mockResolvedValue();
    await submit(['nova-senha', 'password'], 1);
    expect(changePassword).toHaveBeenCalledWith({
      password: 'nova-senha',
      currentPassword: 'password',
    });
    expect(text()).toContain('Senha alterada.');
  });

  it('deletes the account after the password and says it is gone', async () => {
    act(() =>
      useAuthStore
        .getState()
        .setCurrentUser({ ...initialAppData.users[0], role: 'admin' }),
    );
    await render(<AccountPage />);
    expect(text()).not.toContain('Excluir conta');

    act(() =>
      useAuthStore
        .getState()
        .setCurrentUser({ ...initialAppData.users[0], role: 'pawdrinho' }),
    );
    expect(text()).toContain('Entendo que não há como desfazer.');
    const remove = vi
      .spyOn(http, 'delete')
      .mockRejectedValueOnce(
        apiError(422, {
          errors: { current_password: ['A senha atual não confere.'] },
        }),
      )
      .mockResolvedValueOnce({});
    await submit(['on', 'errada'], 2);
    expect(text()).toContain('A senha atual não confere.');
    expect(useAuthStore.getState().currentUser).not.toBeNull();

    await submit(['on', 'password'], 2);
    expect(remove).toHaveBeenLastCalledWith('/auth/account', {
      data: { current_password: 'password' },
    });
    expect(useAuthStore.getState().currentUser).toBeNull();
    expect(text()).toContain('Sua conta foi excluída');
  });

  it('shows who answers for the site in the terms and in the policy', async () => {
    await render(<PrivacyPage />);
    expect(text()).toContain('ainda não informado');

    act(() => {
      useRuntimeStore.setState({
        legal: { responsible: 'Ana Souza', email: 'contato@exemplo.test' },
      });
    });
    await render(<TermsPage />);
    expect(text()).toContain('Responsável: Ana Souza');
    expect(
      container.querySelector('a[href="mailto:contato@exemplo.test"]'),
    ).not.toBeNull();

    await render(<RegisterPage />);
    expect(container.querySelector('a[href="/terms"]')).not.toBeNull();
    expect(container.querySelector('a[href="/privacy"]')).not.toBeNull();
  });

  it('links to the account from the header and from the e-mail banner', async () => {
    useAuthStore
      .getState()
      .setCurrentUser({ ...initialAppData.users[0], emailVerified: false });
    await render(<AppShell />);

    const links = [...container.querySelectorAll('a[href="/account"]')];
    expect(links[0].getAttribute('aria-label')).toContain('Minha conta');
    expect(links[1].textContent).toContain('E-mail errado? Corrigir');
  });
});
