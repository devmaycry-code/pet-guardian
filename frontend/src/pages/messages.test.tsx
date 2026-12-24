import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HelpCard } from '../components/ui/help-card';
import { useAuthStore } from '../context/auth-store';
import { adminService, type AdminReport } from '../services/admin-service';
import { conversationsService } from '../services/conversations-service';
import { helpService } from '../services/help-service';
import { reportsService } from '../services/reports-service';
import { initialAppData } from '../test/app-data';
import type { Conversation, PrivateMessage, User } from '../types/domain';
import { ReportsPanel } from './admin-page';
import { ConversationPage } from './conversation-page';
import { MessagesPage } from './messages-page';

let root: Root;
let container: HTMLElement;

const settle = () => act(() => vi.advanceTimersByTimeAsync(0));

const render = async (node: ReactNode, path = '/') => {
  act(() =>
    root.render(<MemoryRouter initialEntries={[path]}>{node}</MemoryRouter>),
  );
  await settle();
};

const open = () =>
  render(
    <Routes>
      <Route element={<ConversationPage />} path="/messages/:id" />
    </Routes>,
    '/messages/9',
  );

const text = () => container.textContent ?? '';

const click = async (label: string) => {
  act(() =>
    [...container.querySelectorAll('button')]
      .find((entry) => entry.textContent === label)
      ?.click(),
  );
  await settle();
};

const write = (value: string) =>
  act(() => {
    const field = container.querySelector('textarea');
    Object.getOwnPropertyDescriptor(
      HTMLTextAreaElement.prototype,
      'value',
    )?.set?.call(field, value);
    field?.dispatchEvent(new Event('input', { bubbles: true }));
  });

const submit = async () => {
  act(() => {
    container
      .querySelector('form')
      ?.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  await settle();
};

const signIn = (user: Partial<User> = {}) =>
  useAuthStore.getState().setCurrentUser({
    ...initialAppData.users[0],
    emailVerified: true,
    ...user,
  });

const message = (
  id: string,
  content: string,
  mine = false,
): PrivateMessage => ({
  id,
  content,
  mine,
  createdAt: '2026-12-20T12:00:00Z',
});

const conversation: Conversation = {
  id: '9',
  with: 'Caio',
  offeredByMe: false,
  pet: { name: 'Luna', slug: 'luna', hidden: false },
  lastMessage: {
    excerpt: 'Posso ajudar',
    mine: false,
    createdAt: '2026-12-20T12:00:00Z',
  },
  unread: true,
  open: true,
  blockedByMe: false,
};

const pageOf = <T,>(data: T[]) => ({
  data,
  meta: { current_page: 1, last_page: 1, total: data.length },
});

const stub = (over: Partial<Conversation> = {}) => {
  vi.spyOn(conversationsService, 'get').mockResolvedValue({
    ...conversation,
    ...over,
  });
  vi.spyOn(conversationsService, 'messages').mockResolvedValue(
    pageOf([message('2', 'Segunda'), message('1', 'Primeira', true)]),
  );
  return {
    after: vi
      .spyOn(conversationsService, 'messagesAfter')
      .mockResolvedValue([]),
    read: vi.spyOn(conversationsService, 'markRead').mockResolvedValue(),
  };
};

const shown = () =>
  [...container.querySelectorAll('[role=log] li p:first-of-type')].map(
    (entry) => entry.textContent,
  );

describe('private conversations', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    signIn();
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    useAuthStore.getState().clearSession();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it('lists the conversations and marks the new ones', async () => {
    vi.spyOn(conversationsService, 'list').mockResolvedValue(
      pageOf([conversation]),
    );
    await render(<MessagesPage />);

    const link = container.querySelector('li a');
    expect(link?.textContent).toBe('Caio, sobre Luna');
    expect(link?.getAttribute('href')).toBe('/messages/9');
    expect(text()).toContain('Nova');
  });

  it('asks visitors to sign in', async () => {
    useAuthStore.getState().clearSession();
    const get = vi.spyOn(conversationsService, 'get');
    await open();

    expect(text()).toContain('Entre para abrir a conversa');
    expect(get).not.toHaveBeenCalled();
  });

  it('receives new messages without skipping or repeating any', async () => {
    const { after, read } = stub();
    await open();
    expect(shown()).toEqual(['Primeira', 'Segunda']);
    expect(read).toHaveBeenLastCalledWith('9', '2');

    // Caio wrote message 3 just before mine was saved as 4.
    vi.spyOn(conversationsService, 'send').mockResolvedValue(
      message('4', 'Minha', true),
    );
    write('Minha');
    await submit();
    expect(shown()).toEqual(['Primeira', 'Segunda', 'Minha']);

    after.mockResolvedValueOnce([
      message('3', 'Do Caio'),
      message('4', 'Minha', true),
    ]);
    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(after).toHaveBeenLastCalledWith('9', 2);
    expect(shown()).toEqual(['Primeira', 'Segunda', 'Do Caio', 'Minha']);
    expect(read).toHaveBeenLastCalledWith('9', '3');

    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(after).toHaveBeenLastCalledWith('9', 4);

    act(() => root.render(null));
    const calls = after.mock.calls.length;
    await act(() => vi.advanceTimersByTimeAsync(20_000));
    expect(after).toHaveBeenCalledTimes(calls);
  });

  it('blocks, unblocks and explains why nothing can be sent', async () => {
    stub();
    vi.stubGlobal('confirm', () => true);
    const block = vi
      .spyOn(conversationsService, 'setBlocked')
      .mockImplementation((_, blocked) =>
        Promise.resolve({
          ...conversation,
          open: !blocked,
          blockedByMe: blocked,
        }),
      );
    await open();
    await click('Bloquear');
    expect(text()).toContain('Você bloqueou Caio');
    expect(container.querySelector('textarea')).toBeNull();

    await click('Desbloquear');
    expect(block.mock.calls).toEqual([
      ['9', true],
      ['9', false],
    ]);
    expect(container.querySelector('textarea')).not.toBeNull();
  });

  it('shows a closed conversation as read-only', async () => {
    stub({ open: false, pet: { ...conversation.pet, hidden: true } });
    await open();

    expect(text()).toContain('Esta conversa foi encerrada.');
    expect(container.querySelector('textarea')).toBeNull();
    expect(container.querySelector('a[href="/pets/luna"]')).toBeNull();
  });

  it('warns about the copy before reporting', async () => {
    stub({ open: false });
    const report = vi.spyOn(reportsService, 'reportText').mockResolvedValue();
    await open();
    await click('Denunciar');
    expect(text()).toContain('cópia das últimas 50 mensagens');
    await submit();

    expect(report).toHaveBeenCalledWith(
      { type: 'conversation', id: '9' },
      'offensive_comment',
      '',
    );
    expect(text()).toContain('A equipe vai analisar esta conversa');
  });

  it('leads from the offer to the conversation', async () => {
    const pet = { ...initialAppData.pets[0], organizationId: 'outra' };
    const help = {
      type: 'FOOD',
      description: 'x',
      createdAt: '2026-01-01',
    } as const;
    const user = useAuthStore.getState().currentUser;
    signIn({ role: 'pawdrinho' });
    vi.spyOn(helpService, 'offer').mockResolvedValue('9');
    await render(<HelpCard help={help} pet={pet} user={user} />);
    await click('Quero ajudar');
    write('Posso ajudar');
    await submit();
    expect(container.querySelector('a[href="/messages/9"]')).not.toBeNull();

    await render(
      <HelpCard
        key="again"
        help={{ ...help, myConversationId: '7' }}
        pet={pet}
        user={user}
      />,
    );
    expect(container.querySelector('a[href="/messages/7"]')).not.toBeNull();
    expect(text()).not.toContain('Quero ajudar');
  });

  it('shows the team who said what and restricts the account', async () => {
    const line = (author: string, reported: boolean, content: string) => ({
      author,
      reported,
      content,
      created_at: '2026-12-20T12:00:00Z',
    });
    const report: AdminReport = {
      id: 1,
      target_type: 'conversation',
      target_id: 9,
      target_name: 'Caio Melo',
      target_slug: null,
      target_hidden: false,
      conversation: [
        line('Marina', false, 'Oi'),
        line('Caio Melo', true, 'Manda um pix'),
      ],
      author: { id: 5, restricted: false },
      reporter_name: 'Marina',
      reason: 'money_request',
      description: '',
      status: 'OPEN',
      resolution_note: null,
      created_at: '2026-12-20T12:00:00Z',
    };
    vi.spyOn(adminService, 'reports').mockResolvedValue(pageOf([report]));
    const restrict = vi
      .spyOn(adminService, 'setRestricted')
      .mockResolvedValue();
    signIn({ role: 'admin' });
    await render(<ReportsPanel />);

    expect(text()).toContain('Conversa com Caio Melo');
    expect(text()).toContain('Caio Melo (denunciado)');
    expect(text()).not.toContain('Marina (denunciado)');
    await click('Impedir de comentar e conversar');
    expect(restrict).toHaveBeenCalledWith(5, true);
  });
});
