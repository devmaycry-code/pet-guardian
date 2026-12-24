import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppShell } from '../components/layout/app-shell';
import { HelpCard } from '../components/ui/help-card';
import { Timeline } from '../components/ui/timeline';
import { useAuthStore } from '../context/auth-store';
import { useRuntimeStore } from '../context/runtime-store';
import { PaymentsRoute } from '../routes/payments-route';
import { authService } from '../services/auth-service';
import { petsService } from '../services/pets-service';
import { initialAppData } from '../test/app-data';
import type { User } from '../types/domain';
import { DashboardPage } from './dashboard-page';
import { VerifyEmailPage } from './verify-email-page';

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
  return container.innerHTML;
};

const click = (label: string) =>
  act(async () => {
    [...container.querySelectorAll('button')]
      .find((button) => button.textContent === label)
      ?.click();
    await Promise.resolve();
  });

const setPayments = (paymentsEnabled: boolean) =>
  useRuntimeStore.setState({ paymentsEnabled });

const signIn = (user: Partial<User> = {}) =>
  useAuthStore
    .getState()
    .setCurrentUser({ ...initialAppData.users[0], ...user });

describe('payments switch, fundraisers and e-mail confirmation', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.spyOn(petsService, 'managed').mockResolvedValue([]);
    container = document.createElement('div');
    root = createRoot(container);
    setPayments(false);
  });

  afterEach(() => {
    act(() => root.unmount());
    useAuthStore.getState().clearSession();
    setPayments(false);
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('shows money links and pages only while payments are on', async () => {
    const page = (
      <>
        <AppShell />
        <PaymentsRoute>
          <p>money page</p>
        </PaymentsRoute>
      </>
    );

    const off = await render(page);
    expect(off).toContain('href="/organizations"');
    expect(off).not.toContain('href="/supports"');
    expect(off).not.toContain('href="/transparency"');
    expect(off).not.toContain('money page');
    expect(off).toContain('Não encontramos esta página');

    act(() => {
      setPayments(true);
    });
    expect(container.innerHTML).toContain('href="/supports"');
    expect(container.innerHTML).toContain('href="/transparency"');
    expect(container.innerHTML).toContain('money page');
  });

  it('links to the external fundraiser with its warning and lets caretakers delete', async () => {
    const [post] = initialAppData.timelinePosts;
    const onDelete = vi.fn();
    const url = 'https://www.vakinha.com.br/vaquinha/cirurgia';
    const withFundraiser = {
      ...post,
      fundraiser: { url, site: 'Vakinha', publishedBy: 'Marina' },
    };

    await render(
      <Timeline petSlug="luna" posts={[withFundraiser]} onDelete={onDelete} />,
    );
    const link = container.querySelector(`a[href="${url}"]`);
    expect(link?.textContent).toContain('Abrir no Vakinha');
    expect(link?.getAttribute('target')).toBe('_blank');
    expect(link?.getAttribute('rel')).toContain('noopener');
    expect(container.textContent).toContain('Publicada por Marina');
    expect(container.textContent).toContain(
      'não recebe nem confere esse dinheiro',
    );
    expect(container.innerHTML).toContain('href="/reports?pet=luna"');

    await click('Excluir');
    expect(onDelete).toHaveBeenCalledWith(withFundraiser);

    const plain = await render(<Timeline posts={[post]} />);
    expect(plain).not.toContain('Vaquinha externa');
    expect(plain).not.toContain('Excluir');
  });

  it('replaces the forms until the e-mail is confirmed', async () => {
    const [pet] = initialAppData.pets;
    const help = {
      type: 'FOOD',
      description: 'x',
      createdAt: '2026-01-01',
    } as const;
    const pages = (user: User | null) => (
      <>
        <DashboardPage />
        <HelpCard
          help={help}
          pet={{ ...pet, organizationId: 'outra' }}
          user={user}
        />
      </>
    );

    signIn({ role: 'pawdrinho', emailVerified: false });
    const blocked = await render(pages(useAuthStore.getState().currentUser));
    expect(blocked).toContain('Confirme seu e-mail para continuar');
    expect(blocked).not.toContain('<form');
    expect(blocked).not.toContain('Quero ajudar');

    signIn({ role: 'pawdrinho', emailVerified: true });
    const allowed = await render(pages(useAuthStore.getState().currentUser));
    expect(allowed).not.toContain('Confirme seu e-mail');
    expect(allowed).toContain('<form');
    expect(allowed).toContain('Quero ajudar');
  });

  it('resends the link and notices when the e-mail was confirmed elsewhere', async () => {
    signIn({ email: 'ana@example.com', emailVerified: false });
    const resend = vi
      .spyOn(authService, 'resendConfirmation')
      .mockResolvedValueOnce()
      .mockRejectedValueOnce(new Error('429'));

    expect(await render(<AppShell />)).toContain('ana@example.com');
    await click('Reenviar');
    expect(container.textContent).toContain('Enviamos um novo link');
    await click('Reenviar');
    expect(container.textContent).toContain('Aguarde um minuto');
    expect(resend).toHaveBeenCalledTimes(2);

    vi.spyOn(authService, 'restoreSession').mockImplementation(() => {
      signIn({ emailVerified: true });
      return Promise.resolve(useAuthStore.getState().currentUser);
    });
    await click('Já confirmei');
    expect(container.textContent).not.toContain('Confirme seu e-mail');
  });

  it.each([
    ['confirmed', 'E-mail confirmado'],
    ['changed', 'E-mail alterado'],
    ['invalid', 'Este link venceu ou não é válido'],
  ] as const)('tells when the link is %s', async (outcome, title) => {
    const confirm = vi
      .spyOn(authService, 'confirmEmail')
      .mockResolvedValue(outcome);

    const html = await render(
      <VerifyEmailPage />,
      '/verify-email?id=1&hash=abc',
    );
    expect(html).toContain(title);
    expect(confirm.mock.calls[0][0].get('hash')).toBe('abc');
  });

  it('asks to try again when the confirmation could not reach the API', async () => {
    vi.spyOn(authService, 'confirmEmail').mockRejectedValue(
      new Error('offline'),
    );

    expect(await render(<VerifyEmailPage />, '/verify-email')).toContain(
      'Não foi possível confirmar agora',
    );
  });
});
