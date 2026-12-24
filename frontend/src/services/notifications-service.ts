import type { Page } from '../api/collection';
import { http } from '../api/http';
import { mapApiUserToLocalUser } from '../api/mappers';
import { useAuthStore } from '../context/auth-store';
import { useNotificationStore } from '../context/notification-store';
import type { AppNotification, NotificationType } from '../types/domain';

interface ApiNotification {
  id: number;
  type: NotificationType;
  actor_name: string | null;
  actors_count: number;
  pet: { name: string; slug: string };
  update: { id: number; title: string } | null;
  conversation_id: number | null;
  message: string | null;
  read: boolean;
  updated_at: string;
}

type UnreadResponse = { result: { unread: number } };

export const notificationsService = {
  async list(page = 1): Promise<Page<AppNotification>> {
    const { data } = await http.get<{ result: Page<ApiNotification> }>(
      '/notifications',
      { params: { page } },
    );

    return {
      data: data.result.data.map((item) => ({
        id: String(item.id),
        type: item.type,
        actorName: item.actor_name ?? undefined,
        actorsCount: item.actors_count,
        pet: item.pet,
        update: item.update
          ? { id: String(item.update.id), title: item.update.title }
          : undefined,
        conversationId: item.conversation_id
          ? String(item.conversation_id)
          : undefined,
        message: item.message ?? undefined,
        read: item.read,
        updatedAt: item.updated_at,
      })),
      meta: data.result.meta,
    };
  },

  async refreshUnread() {
    const { data } = await http.get<UnreadResponse>('/notifications/unread-count');
    useNotificationStore.getState().setUnread(data.result.unread);
  },

  async markRead(ids: string[]) {
    const { data } = await http.post<UnreadResponse>('/notifications/read', {
      ids: ids.map(Number),
    });
    useNotificationStore.getState().setUnread(data.result.unread);
  },

  async setMuted(muted: NotificationType[]) {
    const { data } = await http.patch<{
      result: Parameters<typeof mapApiUserToLocalUser>[0];
    }>('/notifications/preferences', { muted });
    const { currentUser, setCurrentUser } = useAuthStore.getState();
    setCurrentUser(mapApiUserToLocalUser(data.result, currentUser));
  },
};
