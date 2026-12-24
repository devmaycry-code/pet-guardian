import { useState } from 'react';
import { apiErrorMessage } from '../../api/http';
import { notificationTypeLabels } from '../../data/labels';
import { notificationsService } from '../../services/notifications-service';
import type { NotificationType, User } from '../../types/domain';
import { FormError } from './form-field';
import { PushToggle } from './push-toggle';

const types = Object.entries(notificationTypeLabels) as [
  NotificationType,
  string,
][];

/** Every change is saved right away. */
export function NotificationPreferences({ user }: { user: User }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const muted = user.mutedNotifications ?? [];

  const toggle = async (type: NotificationType) => {
    setSaving(true);
    setError(null);

    try {
      await notificationsService.setMuted(
        muted.includes(type)
          ? muted.filter((entry) => entry !== type)
          : [...muted, type],
      );
    } catch (requestError) {
      setError(apiErrorMessage(requestError, 'Não foi possível salvar agora.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <section
      className="mt-6 scroll-mt-6 rounded-2xl border border-line bg-card p-6"
      id="notifications"
    >
      <h2 className="text-2xl">Notificações</h2>
      <p className="mt-2 mb-4 text-muted">
        Escolha o que aparece no sino. Os e-mails continuam como estão.
      </p>
      <fieldset className="grid gap-x-6 sm:grid-cols-2" disabled={saving}>
        <legend className="sr-only">O que aparece no sino</legend>
        {types.map(([type, label]) => (
          <label
            key={type}
            className="flex min-h-12 cursor-pointer items-center gap-3"
          >
            <input
              checked={!muted.includes(type)}
              className="size-5 shrink-0 accent-care"
              type="checkbox"
              onChange={() => {
                void toggle(type);
              }}
            />
            {label}
          </label>
        ))}
      </fieldset>
      <FormError message={error} />
      <PushToggle />
    </section>
  );
}
