import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Page } from '../api/collection';
import { NotificationBell } from '../components/layout/notification-bell';
import { Comments } from '../components/ui/comments';
import { NotificationPreferences } from '../components/ui/notification-preferences';
import { Timeline } from '../components/ui/timeline';
import { useAuthStore } from '../context/auth-store';
import { useNotificationStore } from '../context/notification-store';
import { commentsService } from '../services/comments-service';
import { notificationsService } from '../services/notifications-service';
import { reportsService } from '../services/reports-service';
import { initialAppData } from '../test/app-data';
import type {
  AppNotification,
  TimelineComment,
  TimelinePost,
  User,
} from '../types/domain';
import { NotificationsPage } from './notifications-page';

let root: Root;
let container: HTMLElement;

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

const render = async (node: ReactNode) => {
  act(() => root.render(<MemoryRouter>{node}</MemoryRouter>));
  await settle();
};

const text = () => container.textContent ?? '';

const button = (label: string) =>
  [...container.querySelectorAll('button')].find(
    (entry) =>
      entry.textContent === label || entry.getAttribute('aria-label') === label,
  );

const click = async (label: string) => {
  act(() => button(label)?.click());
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

const pageOf = <T,>(data: T[], last = 1): Page<T> => ({
  data,
  meta: { current_page: 1, last_page: last, total: data.length },
});

const signIn = (user: Partial<User> = {}) =>
  useAuthStore.getState().setCurrentUser({
    ...initialAppData.users[0],
    emailVerified: true,
    ...user,
  });

const post: TimelinePost = {
  id: '7',
  petId: '1',
  title: 'Vacina',
  content: 'Tudo certo.',
  type: 'update',
  createdAt: '2026-12-20T12:00:00Z',
  commentsCount: 2,
};

const comment = (over: Partial<TimelineComment>): TimelineComment => ({
  id: '1',
  content: 'Oi',
  author: { name: 'Ana', caretaker: false },
  mine: false,
  canDelete: false,
  createdAt: '2026-12-20T12:00:00Z',
  ...over,
});

const notification = (over: Partial<AppNotification>): AppNotification => ({
  id: '1',
  type: 'like',
  actorName: 'Ana',
  actorsCount: 1,
  pet: { name: 'Luna', slug: 'luna' },
  update: { id: '7', title: 'Vacina' },
  read: false,
  updatedAt: '2026-12-20T12:00:00Z',
  ...over,
});

describe('comments and notifications', () => {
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

  it('opens the conversation in reading order and lets visitors read', async () => {
    const list = vi.spyOn(commentsService, 'list').mockResolvedValue(
      pageOf([
        comment({
          id: '2',
          content: 'Segundo',
          author: { name: 'Marina', caretaker: true },
        }),
        comment({ id: '1', content: 'Primeiro' }),
      ]),
    );
    await render(<Comments post={post} />);
    expect(list).not.toHaveBeenCalled();

    await click('Comentários de Vacina: 2');
    expect(text().indexOf('Primeiro')).toBeLessThan(text().indexOf('Segundo'));
    expect(text()).toContain('Cuida do pet');
    expect(text()).toContain('Entre para comentar');
    expect(text()).not.toContain('Denunciar');
  });

  it('adds, reports and removes comments and keeps the total right', async () => {
    signIn();
    vi.spyOn(commentsService, 'list').mockResolvedValue(
      pageOf([comment({ id: '1', content: 'Propaganda', canDelete: true })]),
    );
    const create = vi.spyOn(commentsService, 'create').mockResolvedValue(
      comment({
        id: '3',
        content: 'Que linda',
        mine: true,
        canDelete: true,
        author: { name: 'Bia', caretaker: false },
      }),
    );
    const report = vi.spyOn(reportsService, 'reportText').mockResolvedValue();
    const remove = vi.spyOn(commentsService, 'remove').mockResolvedValue();
    vi.stubGlobal('confirm', () => true);
    await render(
      <Comments initiallyOpen post={{ ...post, commentsCount: 1 }} />,
    );

    write('Que linda');
    await submit();
    expect(create).toHaveBeenCalledWith('7', 'Que linda');
    expect(button('Comentários de Vacina: 2')).toBeDefined();
    expect(button('Denunciar o comentário de Bia')).toBeUndefined();

    await click('Denunciar o comentário de Ana');
    await submit();
    expect(report).toHaveBeenCalledWith(
      { type: 'comment', id: '1' },
      'offensive_comment',
      '',
    );
    expect(text()).toContain('Denúncia enviada');

    await click('Excluir o comentário de Ana');
    expect(remove).toHaveBeenCalledWith('1');
    expect(text()).not.toContain('Propaganda');
    expect(button('Comentários de Vacina: 1')).toBeDefined();
  });

  it('asks unconfirmed accounts to confirm the e-mail first', async () => {
    signIn({ emailVerified: false });
    vi.spyOn(commentsService, 'list').mockResolvedValue(pageOf([]));
    await render(<Comments initiallyOpen post={post} />);

    expect(text()).toContain('Confirme seu e-mail para continuar');
    expect(container.querySelector('form')).toBeNull();
  });

  it('brings the update of a notification into view with its comments open', async () => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    const list = vi
      .spyOn(commentsService, 'list')
      .mockResolvedValue(pageOf([]));
    await render(
      <Timeline
        focus={{ postId: '8', comments: true }}
        posts={[post, { ...post, id: '8', title: 'Banho' }]}
      />,
    );

    expect(scroll).toHaveBeenCalledTimes(1);
    expect(list.mock.calls).toEqual([['8', 1]]);
  });

  it('shows the unread total, refreshes it and stops when unmounted', () => {
    vi.useFakeTimers();
    const refresh = vi
      .spyOn(notificationsService, 'refreshUnread')
      .mockImplementation(() => {
        useNotificationStore.getState().setUnread(12);
        return Promise.resolve();
      });

    act(() =>
      root.render(
        <MemoryRouter>
          <NotificationBell />
        </MemoryRouter>,
      ),
    );
    expect(text()).toBe('9+');
    expect(container.querySelector('a')?.getAttribute('aria-label')).toBe(
      'Notificações: 12 novas',
    );
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(refresh).toHaveBeenCalledTimes(2);

    act(() => root.render(null));
    act(() => {
      vi.advanceTimersByTime(120_000);
    });
    expect(refresh).toHaveBeenCalledTimes(2);
    expect(useNotificationStore.getState().unread).toBe(0);
    vi.useRealTimers();
  });

  it('describes each notification, links to its subject and marks it as read', async () => {
    signIn();
    vi.spyOn(notificationsService, 'list').mockResolvedValue(
      pageOf([
        notification({ id: '1', actorsCount: 5 }),
        notification({ id: '2', type: 'comment', read: true }),
        notification({
          id: '3',
          type: 'follow',
          update: undefined,
          actorsCount: 2,
        }),
        notification({
          id: '4',
          type: 'pet_update',
          actorName: undefined,
          actorsCount: 0,
        }),
        notification({
          id: '5',
          type: 'help_offer',
          update: undefined,
          conversationId: '9',
          message: 'Tenho ração.',
        }),
        notification({ id: '6', type: 'discussion' }),
      ]),
    );
    const read = vi.spyOn(notificationsService, 'markRead').mockResolvedValue();
    await render(<NotificationsPage />);

    const links = [...container.querySelectorAll('li a')].map((link) => [
      link.textContent,
      link.getAttribute('href'),
    ]);
    expect(links).toEqual([
      [
        'Ana e mais 4 pessoas curtiram “Vacina”, de Luna',
        '/pets/luna?update=7',
      ],
      ['Ana comentou em “Vacina”, de Luna', '/pets/luna?update=7&comments=1'],
      ['Ana e mais 1 pessoa começaram a seguir Luna', '/pets/luna'],
      ['Luna tem uma novidade: Vacina', '/pets/luna?update=7'],
      ['Ana quer ajudar Luna', '/messages/9'],
      [
        'Ana também comentou em “Vacina”, de Luna',
        '/pets/luna?update=7&comments=1',
      ],
    ]);
    expect(text()).toContain('Tenho ração.');
    expect(read.mock.calls).toEqual([[['1', '3', '4', '5', '6']]]);
  });

  it('turns a type off and on again', async () => {
    signIn({ mutedNotifications: ['follow'] });
    const save = vi.spyOn(notificationsService, 'setMuted').mockResolvedValue();
    const user = useAuthStore.getState().currentUser as User;
    await render(<NotificationPreferences user={user} />);

    const box = (label: string) =>
      [...container.querySelectorAll('label')]
        .find((entry) => entry.textContent === label)
        ?.querySelector('input');
    expect(box('Novos seguidores dos seus pets')?.checked).toBe(false);

    act(() => box('Curtidas nos seus pets')?.click());
    await settle();
    act(() => box('Novos seguidores dos seus pets')?.click());
    await settle();
    expect(save.mock.calls).toEqual([[['follow', 'like']], [[]]]);
  });
});
