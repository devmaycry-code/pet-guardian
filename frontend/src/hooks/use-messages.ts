import { useCallback, useEffect, useRef, useState } from 'react';
import { conversationsService } from '../services/conversations-service';
import type { PrivateMessage } from '../types/domain';
import { usePagedList } from './use-paged-list';

const REFRESH_EVERY = 5_000;

/** Messages of a conversation in reading order, kept up to date while the tab is visible. */
export function useMessages(conversationId: string) {
  const list = usePagedList(
    useCallback(
      (page) => conversationsService.messages(conversationId, page),
      [conversationId],
    ),
  );
  const [added, setAdded] = useState<PrivateMessage[]>([]);
  // Last message received from the list. Sending does not move it, because the
  // other person may have written just before.
  const cursor = useRef(0);
  const { items, loading, failed } = list;

  useEffect(() => {
    cursor.current = Math.max(
      cursor.current,
      ...items.map((item) => Number(item.id)),
    );
  }, [items]);

  useEffect(() => {
    if (loading || failed) {
      return;
    }

    let cancelled = false;
    let busy = false;
    const refresh = async () => {
      if (busy || document.visibilityState !== 'visible') {
        return;
      }
      busy = true;

      try {
        const news = await conversationsService.messagesAfter(
          conversationId,
          cursor.current,
        );
        if (!cancelled && news.length) {
          cursor.current = Number(news[news.length - 1].id);
          setAdded((current) => [...current, ...news]);
        }
      } catch {
        // The next refresh tries again.
      } finally {
        busy = false;
      }
    };
    const onVisible = () => {
      void refresh();
    };
    const timer = setInterval(onVisible, REFRESH_EVERY);
    document.addEventListener('visibilitychange', onVisible);

    return () => {
      cancelled = true;
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [conversationId, loading, failed]);

  const byId = new Map([...items, ...added].map((item) => [item.id, item]));

  return {
    list,
    messages: [...byId.values()].sort((a, b) => Number(a.id) - Number(b.id)),
    add: (message: PrivateMessage) =>
      setAdded((current) => [...current, message]),
  };
}
