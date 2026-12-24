import { act, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../../public/sw.js?raw';
import { http, publicHttp } from '../api/http';
import { PushInvite } from '../components/ui/push-invite';
import { PushToggle } from '../components/ui/push-toggle';
import { useAuthStore } from '../context/auth-store';
import { useRuntimeStore } from '../context/runtime-store';
import { initialAppData } from '../test/app-data';
import { authService } from './auth-service';
import { pushService } from './push-service';

const KEY = 'BAEC';
const keyBytes = (value: string) =>
  Uint8Array.from(atob(value), (character) => character.charCodeAt(0)).buffer;

let root: Root;
let container: HTMLElement;
let subscription: ReturnType<typeof makeSubscription> | null;
let permission: NotificationPermission;
let answer: NotificationPermission;
const subscribe = vi.fn();
const put = vi.fn();
const remove = vi.fn();

const makeSubscription = (key = KEY) => ({
  endpoint: 'https://fcm.googleapis.com/fcm/send/a',
  options: { applicationServerKey: keyBytes(key) },
  toJSON: () => ({
    endpoint: 'https://fcm.googleapis.com/fcm/send/a',
    keys: { p256dh: 'p', auth: 'a' },
  }),
  unsubscribe: vi.fn(() => {
    subscription = null;
    return Promise.resolve(true);
  }),
});

/** A browser with push, as far as the service uses it. */
const supportPush = () => {
  const registration = {
    pushManager: {
      getSubscription: () => Promise.resolve(subscription),
      subscribe,
    },
  };
  vi.stubGlobal('PushManager', class {});
  vi.stubGlobal('Notification', {
    get permission() {
      return permission;
    },
    requestPermission: () => {
      permission = answer;
      return Promise.resolve(answer);
    },
  });
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: {
      getRegistration: () => Promise.resolve(registration),
      ready: Promise.resolve(registration),
      register: vi.fn(() => Promise.resolve(registration)),
    },
  });
};

const settle = () =>
  act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });

const render = async (node: ReactNode) => {
  act(() => root.render(<MemoryRouter>{node}</MemoryRouter>));
  await settle();
};

const text = () => container.textContent ?? '';

const click = async (label: string) => {
  act(() =>
    [...container.querySelectorAll('button')]
      .find((entry) => entry.textContent === label)
      ?.click(),
  );
  await settle();
};

const box = () => container.querySelector('input');

describe('notifications on the device', () => {
  beforeEach(() => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    container = document.createElement('div');
    document.body.append(container);
    root = createRoot(container);
    localStorage.clear();
    subscription = null;
    permission = 'default';
    answer = 'granted';
    subscribe.mockImplementation(() => {
      subscription = makeSubscription();
      return Promise.resolve(subscription);
    });
    useRuntimeStore.setState({ pushPublicKey: KEY });
    useAuthStore.getState().setCurrentUser(initialAppData.users[0]);
    put.mockResolvedValue({});
    remove.mockResolvedValue({});
    vi.spyOn(http, 'put').mockImplementation(put);
    vi.spyOn(http, 'delete').mockImplementation(remove);
  });

  afterEach(() => {
    act(() => root.unmount());
    container.remove();
    useRuntimeStore.setState({ pushPublicKey: null });
    useAuthStore.getState().clearSession();
    Reflect.deleteProperty(navigator, 'serviceWorker');
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('turns on and off from the account', async () => {
    supportPush();
    await render(<PushToggle />);
    expect(box()?.checked).toBe(false);

    act(() => box()?.click());
    await settle();
    expect(box()?.checked).toBe(true);
    expect(put).toHaveBeenCalledWith('/push-subscription', {
      endpoint: 'https://fcm.googleapis.com/fcm/send/a',
      keys: { p256dh: 'p', auth: 'a' },
    });

    act(() => box()?.click());
    await settle();
    expect(box()?.checked).toBe(false);
    expect(subscription).toBeNull();
    expect(remove).toHaveBeenCalledWith('/push-subscription', {
      data: { endpoint: 'https://fcm.googleapis.com/fcm/send/a' },
    });
  });

  it('does not look on when the site could not save the device', async () => {
    supportPush();
    put.mockRejectedValue(new Error('500'));
    await render(<PushToggle />);
    act(() => box()?.click());
    await settle();

    expect(box()?.checked).toBe(false);
    expect(subscription).toBeNull();
    expect(text()).toContain('Tente de novo');
  });

  it('explains what to do when it cannot be turned on', async () => {
    await render(<PushToggle />);
    expect(text()).toContain('Este navegador não mostra avisos');

    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('iPhone');
    await render(<PushToggle key="iphone" />);
    expect(text()).toContain('Adicionar à Tela de Início');

    supportPush();
    permission = 'denied';
    await render(<PushToggle key="denied" />);
    expect(text()).toContain('Os avisos estão bloqueados');

    useRuntimeStore.setState({ pushPublicKey: null });
    await render(<PushToggle key="unavailable" />);
    expect(text()).toBe('');
  });

  it('invites once and only asks the browser after a tap', async () => {
    supportPush();
    await render(<PushInvite />);
    expect(permission).toBe('default');
    await click('Ativar avisos');
    expect(text()).toContain('Avisaremos neste aparelho');

    subscription = null;
    await render(<PushInvite key="again" />);
    await click('Agora não');
    expect(text()).toBe('');
    await render(<PushInvite key="later" />);
    expect(text()).toBe('');
  });

  it('follows the session of the device', async () => {
    supportPush();
    permission = 'granted';
    subscription = makeSubscription();
    await pushService.sync();
    expect(put).toHaveBeenCalledTimes(1);

    // Keys of the site were replaced.
    subscription = makeSubscription('BBBB');
    await pushService.sync();
    expect(subscribe).toHaveBeenCalledTimes(1);

    const stop = pushService.watchSession();
    useAuthStore.getState().clearSession();
    await settle();
    expect(subscription).toBeNull();
    stop();

    subscription = makeSubscription();
    await pushService.sync();
    expect(subscription).toBeNull();
  });

  it('signs out even when the device could not be removed', async () => {
    supportPush();
    permission = 'granted';
    subscription = makeSubscription();
    useAuthStore.getState().setTokens({ accessToken: 't' });
    remove.mockRejectedValue(new Error('offline'));
    vi.spyOn(publicHttp, 'post').mockResolvedValue({});
    await authService.logout();

    expect(subscription).toBeNull();
    expect(useAuthStore.getState().currentUser).toBeNull();
  });
});

describe('service worker', () => {
  type Handler = (event: Record<string, unknown>) => void;

  const start = (windows: { url: string; focus: () => void }[] = []) => {
    const handlers: Record<string, Handler> = {};
    const self = {
      addEventListener: (name: string, handler: Handler) => {
        handlers[name] = handler;
      },
      clients: {
        matchAll: () => Promise.resolve(windows),
        openWindow: vi.fn(),
      },
      location: { origin: 'https://petguardian.example' },
      registration: { showNotification: vi.fn() },
      skipWaiting: vi.fn(),
    };
    // eslint-disable-next-line @typescript-eslint/no-implied-eval, @typescript-eslint/no-unsafe-call
    new Function('self', worker)(self);

    return {
      self,
      fire: async (name: string, event: Record<string, unknown>) => {
        let work: unknown;
        handlers[name]({
          ...event,
          waitUntil: (promise: unknown) => {
            work = promise;
          },
        });
        await work;
      },
    };
  };

  it('shows what arrived, even when it cannot be read', async () => {
    const { self, fire } = start();
    await fire('push', {
      data: { json: () => ({ title: 'Caio', path: '/messages/9', tag: 't' }) },
    });
    expect(self.registration.showNotification).toHaveBeenLastCalledWith(
      'Caio',
      expect.objectContaining({ tag: 't', data: { path: '/messages/9' } }),
    );

    await fire('push', { data: null });
    expect(self.registration.showNotification).toHaveBeenLastCalledWith(
      'Você tem uma novidade no PetGuardian',
      expect.objectContaining({ data: { path: '/notifications' } }),
    );
  });

  it('opens the page, or focuses it when already open', async () => {
    const url = 'https://petguardian.example/messages/9';
    const notification = { close: vi.fn(), data: { path: '/messages/9' } };
    const closed = start();
    await closed.fire('notificationclick', { notification });
    expect(closed.self.clients.openWindow).toHaveBeenCalledWith(url);

    const focus = vi.fn();
    const open = start([{ url, focus }]);
    await open.fire('notificationclick', { notification });
    expect(focus).toHaveBeenCalled();
    expect(open.self.clients.openWindow).not.toHaveBeenCalled();
  });
});
