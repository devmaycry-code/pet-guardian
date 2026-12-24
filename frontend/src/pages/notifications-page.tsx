import { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '../components/layout/page-header';
import { EmptyState, LoadingState } from '../components/ui/empty-state';
import { Icon, type IconName } from '../components/ui/icons';
import { LoadMore } from '../components/ui/load-more';
import { LoginPrompt } from '../components/ui/login-prompt';
import { useAuthStore } from '../context/auth-store';
import { usePagedList } from '../hooks/use-paged-list';
import { notificationsService } from '../services/notifications-service';
import type { AppNotification, NotificationType } from '../types/domain';
import { formatDate } from '../utils/format';

const icons: Record<NotificationType, IconName> = {
  comment: 'comment',
  discussion: 'comment',
  like: 'heart',
  follow: 'bookmark',
  pet_update: 'paw',
  help_offer: 'user',
};

/** Verbs for one person and for a group. */
const actions: Record<
  Exclude<NotificationType, 'pet_update'>,
  [one: string, many: string]
> = {
  comment: ['comentou em', 'comentaram em'],
  discussion: ['também comentou em', 'também comentaram em'],
  like: ['curtiu', 'curtiram'],
  follow: ['começou a seguir', 'começaram a seguir'],
  help_offer: ['quer ajudar', 'querem ajudar'],
};

const describe = ({
  type,
  actorName,
  actorsCount,
  pet,
  update,
}: AppNotification) => {
  if (type === 'pet_update') {
    return `${pet.name} tem uma novidade: ${update?.title ?? ''}`;
  }

  const others = actorsCount - 1;
  const people =
    others > 0
      ? `${actorName} e mais ${others} ${others === 1 ? 'pessoa' : 'pessoas'}`
      : (actorName ?? 'Alguém');
  const subject = update ? `“${update.title}”, de ${pet.name}` : pet.name;

  return `${people} ${actions[type][others > 0 ? 1 : 0]} ${subject}`;
};

const pathOf = ({ type, pet, update }: AppNotification) => {
  if (!update) {
    return `/pets/${pet.slug}`;
  }

  const comments = type === 'comment' || type === 'discussion';
  return `/pets/${pet.slug}?update=${update.id}${comments ? '&comments=1' : ''}`;
};

function NotificationItem({ item }: { item: AppNotification }) {
  return (
    <li
      className={`rounded-2xl border p-4 ${item.read ? 'border-line bg-card' : 'border-care bg-care-soft'}`}
    >
      <div className="flex gap-4">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-care text-white">
          <Icon name={icons[item.type]} />
        </span>
        <div className="min-w-0">
          <Link className="link font-semibold wrap-anywhere" to={pathOf(item)}>
            {describe(item)}
          </Link>
          {item.message ? (
            <>
              <p className="mt-2 wrap-anywhere whitespace-pre-line">
                {item.message}
              </p>
              <p className="mt-1 text-sm text-muted">
                Para combinar a ajuda, responda ao e-mail que enviamos.
              </p>
            </>
          ) : null}
          <p className="mt-1 text-sm text-muted">
            {item.read ? null : <strong>Nova · </strong>}
            {formatDate(item.updatedAt)}
          </p>
        </div>
      </div>
    </li>
  );
}

const load = (page: number) => notificationsService.list(page);

function NotificationList() {
  const list = usePagedList(load);
  const { items } = list;
  const sent = useRef(new Set<string>());

  // What was shown is read; the highlight stays until the person leaves.
  useEffect(() => {
    const shown = items
      .filter((item) => !item.read && !sent.current.has(item.id))
      .map((item) => item.id);

    if (shown.length) {
      shown.forEach((id) => sent.current.add(id));
      notificationsService.markRead(shown).catch(() => {
        shown.forEach((id) => sent.current.delete(id));
      });
    }
  }, [items]);

  if (list.loading) {
    return <LoadingState label="Carregando as notificações" />;
  }

  if (list.failed) {
    return (
      <EmptyState
        description="Verifique sua conexão e tente de novo."
        title="Não foi possível carregar as notificações"
      />
    );
  }

  if (!items.length) {
    return (
      <EmptyState
        description="Quando alguém curtir, comentar ou seguir um pet seu, você vê aqui."
        title="Nenhuma notificação por enquanto"
      />
    );
  }

  return (
    <>
      <ul className="space-y-3">
        {items.map((item) => (
          <NotificationItem key={item.id} item={item} />
        ))}
      </ul>
      <LoadMore label="Ver notificações anteriores" list={list} />
    </>
  );
}

export function NotificationsPage() {
  const signedIn = useAuthStore((state) => state.currentUser !== null);

  return (
    <div className="page max-w-4xl">
      <PageHeader title="Notificações">
        {signedIn ? (
          <Link className="link" to="/account#notifications">
            Escolher o que receber
          </Link>
        ) : null}
      </PageHeader>
      {signedIn ? (
        <NotificationList />
      ) : (
        <LoginPrompt
          description="Depois de entrar, você vê quem curtiu, comentou e ofereceu ajuda."
          title="Entre para ver suas notificações"
        />
      )}
    </div>
  );
}
