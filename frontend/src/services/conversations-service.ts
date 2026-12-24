import type { Page } from '../api/collection';
import { http } from '../api/http';
import { useNotificationStore } from '../context/notification-store';
import type {
  Conversation,
  ConversationSummary,
  PrivateMessage,
} from '../types/domain';

interface ApiSummary {
  id: number;
  with: string | null;
  offered_by_me: boolean;
  pet: { name: string; slug: string; hidden: boolean };
  last_message: { excerpt: string; mine: boolean; created_at: string } | null;
  unread: boolean;
}

interface ApiConversation extends ApiSummary {
  open: boolean;
  blocked_by_me: boolean;
}

interface ApiMessage {
  id: number;
  content: string;
  mine: boolean;
  created_at: string;
}

const mapSummary = (item: ApiSummary): ConversationSummary => ({
  id: String(item.id),
  with: item.with ?? 'Conta excluída',
  offeredByMe: item.offered_by_me,
  pet: item.pet,
  lastMessage: item.last_message
    ? {
        excerpt: item.last_message.excerpt,
        mine: item.last_message.mine,
        createdAt: item.last_message.created_at,
      }
    : undefined,
  unread: item.unread,
});

const mapConversation = (item: ApiConversation): Conversation => ({
  ...mapSummary(item),
  open: item.open,
  blockedByMe: item.blocked_by_me,
});

const mapMessage = (item: ApiMessage): PrivateMessage => ({
  id: String(item.id),
  content: item.content,
  mine: item.mine,
  createdAt: item.created_at,
});

type ConversationResponse = { result: ApiConversation };

export const conversationsService = {
  async list(page = 1): Promise<Page<ConversationSummary>> {
    const { data } = await http.get<{ result: Page<ApiSummary> }>(
      '/conversations',
      { params: { page } },
    );

    return { data: data.result.data.map(mapSummary), meta: data.result.meta };
  },

  async get(id: string) {
    const { data } = await http.get<ConversationResponse>(
      `/conversations/${id}`,
    );

    return mapConversation(data.result);
  },

  /** Newest first. */
  async messages(id: string, page = 1): Promise<Page<PrivateMessage>> {
    const { data } = await http.get<{ result: Page<ApiMessage> }>(
      `/conversations/${id}/messages`,
      { params: { page } },
    );

    return { data: data.result.data.map(mapMessage), meta: data.result.meta };
  },

  /** What arrived after a message, in order. */
  async messagesAfter(id: string, after: number) {
    const { data } = await http.get<{ result: Page<ApiMessage> }>(
      `/conversations/${id}/messages`,
      { params: { after } },
    );

    return data.result.data.map(mapMessage);
  },

  async send(id: string, content: string) {
    const { data } = await http.post<{ result: ApiMessage }>(
      `/conversations/${id}/messages`,
      { content },
    );

    return mapMessage(data.result);
  },

  async markRead(id: string, lastId: string) {
    const { data } = await http.post<{ result: { unread: number } }>(
      `/conversations/${id}/read`,
      { last_id: Number(lastId) },
    );
    useNotificationStore.getState().setUnread(data.result.unread);
  },

  async setBlocked(id: string, blocked: boolean) {
    const url = `/conversations/${id}/block`;
    const { data } = blocked
      ? await http.put<ConversationResponse>(url)
      : await http.delete<ConversationResponse>(url);

    return mapConversation(data.result);
  },
};
