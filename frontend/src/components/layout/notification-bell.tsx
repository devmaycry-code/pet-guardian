import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useNotificationStore } from '../../context/notification-store';
import { notificationsService } from '../../services/notifications-service';
import { count } from '../../utils/format';
import { Icon } from '../ui/icons';

const REFRESH_EVERY = 60_000;

/** Render with the user id as `key`, so another account never sees this count. */
export function NotificationBell() {
  const unread = useNotificationStore((state) => state.unread);

  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') {
        // The next refresh tries again.
        notificationsService.refreshUnread().catch(() => undefined);
      }
    };

    refresh();
    const timer = setInterval(refresh, REFRESH_EVERY);
    document.addEventListener('visibilitychange', refresh);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', refresh);
      useNotificationStore.getState().setUnread(0);
    };
  }, []);

  return (
    <Link
      aria-label={
        unread
          ? `Notificações: ${count(unread, 'nova', 'novas')}`
          : 'Notificações'
      }
      className="relative flex size-11 items-center justify-center rounded-xl hover:bg-white/12"
      title="Notificações"
      to="/notifications"
    >
      <Icon className="size-6" name="bell" />
      {unread ? (
        <span
          aria-hidden="true"
          className="absolute top-1 right-0.5 min-w-5 rounded-full bg-sun px-1 text-center text-xs leading-5 font-bold text-care-deep tabular-nums"
        >
          {unread > 9 ? '9+' : unread}
        </span>
      ) : null}
    </Link>
  );
}
