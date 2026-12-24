import { http } from '../api/http';
import { useAuthStore } from '../context/auth-store';
import { useRuntimeStore } from '../context/runtime-store';

/**
 * - `unavailable`: the site has no keys for it, so nothing is offered.
 * - `install`: iPhone and iPad only allow it from the home screen.
 */
export type PushState =
  | 'unavailable'
  | 'unsupported'
  | 'install'
  | 'denied'
  | 'off'
  | 'on';

const publicKey = () => useRuntimeStore.getState().pushPublicKey;

const isSupported = () =>
  'serviceWorker' in navigator &&
  'PushManager' in window &&
  'Notification' in window;

/** iPads identify themselves as Macs, but Macs have no touch screen. */
const isApplePhone = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (/macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

const currentSubscription = async () => {
  const registration = await navigator.serviceWorker.getRegistration();
  return (await registration?.pushManager.getSubscription()) ?? null;
};

const toBytes = (key: string) =>
  Uint8Array.from(
    atob(key.replace(/-/g, '+').replace(/_/g, '/')),
    (character) => character.charCodeAt(0),
  );

const madeWith = (subscription: PushSubscription, key: Uint8Array) => {
  const used = subscription.options.applicationServerKey;
  return !used || new Uint8Array(used).toString() === key.toString();
};

const save = (subscription: PushSubscription) => {
  const { endpoint, keys } = subscription.toJSON();
  return http.put('/push-subscription', { endpoint, keys });
};

export const pushService = {
  async state(): Promise<PushState> {
    if (!publicKey()) {
      return 'unavailable';
    }

    if (!isSupported()) {
      return isApplePhone() ? 'install' : 'unsupported';
    }

    if (Notification.permission === 'denied') {
      return 'denied';
    }

    return Notification.permission === 'granted' &&
      (await currentSubscription())
      ? 'on'
      : 'off';
  },

  /** Call it from a tap: browsers ignore the request otherwise. */
  async enable(): Promise<PushState> {
    if ((await Notification.requestPermission()) !== 'granted') {
      return this.state();
    }

    await navigator.serviceWorker.register('/sw.js');
    const { pushManager } = await navigator.serviceWorker.ready;
    const key = toBytes(publicKey() ?? '');
    let subscription = await pushManager.getSubscription();

    if (subscription && !madeWith(subscription, key)) {
      await subscription.unsubscribe();
      subscription = null;
    }

    subscription ??= await pushManager.subscribe({
      applicationServerKey: key,
      userVisibleOnly: true,
    });

    try {
      await save(subscription);
    } catch (error) {
      // Otherwise it would look on without the site knowing this device.
      await subscription.unsubscribe();
      throw error;
    }

    return 'on';
  },

  async disable(): Promise<PushState> {
    const subscription = await currentSubscription();

    if (subscription) {
      await http.delete('/push-subscription', {
        data: { endpoint: subscription.endpoint },
      });
      await subscription.unsubscribe();
    }

    return 'off';
  },

  /**
   * Keeps this device tied to the session open on it: the address may change, and a
   * new password starts another session. Without a session it stops receiving.
   */
  async sync() {
    if (!isSupported()) {
      return;
    }

    try {
      const subscription = await currentSubscription();

      if (!subscription) {
        return;
      }

      const key = publicKey();

      if (!useAuthStore.getState().currentUser) {
        await subscription.unsubscribe();
      } else if (key && !madeWith(subscription, toBytes(key))) {
        await this.enable();
      } else if (key) {
        await save(subscription);
      }
    } catch {
      // Opening the site again tries once more.
    }
  },

  /** Before signing out, while the API still knows who it is. Never keeps the person in. */
  async signOut() {
    try {
      if (isSupported()) {
        await this.disable();
      }
    } catch {
      await this.dropLocally();
    }
  },

  async dropLocally() {
    try {
      await (await currentSubscription())?.unsubscribe();
    } catch {
      // The next visit tries again.
    }
  },

  /** Also covers a session that ended by itself or in another tab. */
  watchSession() {
    return useAuthStore.subscribe((state, previous) => {
      if (previous.currentUser && !state.currentUser && isSupported()) {
        void this.dropLocally();
      }
    });
  },
};
