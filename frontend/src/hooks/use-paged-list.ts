import { useCallback, useEffect, useState } from 'react';
import type { Page } from '../api/collection';

interface PagedState<T> {
  load: (page: number) => Promise<Page<T>>;
  items: T[];
  page: number;
  lastPage: number;
  total: number;
  failed: boolean;
  more: 'idle' | 'loading' | 'failed';
}

/**
 * Accumulates the pages of a list. `load` must be stable; when it changes
 * (a new filter) the list restarts and late answers of the old one are ignored.
 * While restarting, `items` keeps the previous result.
 */
export function usePagedList<T extends { id: string }>(
  load: (page: number) => Promise<Page<T>>,
) {
  const [state, setState] = useState<PagedState<T> | null>(null);

  useEffect(() => {
    let cancelled = false;

    load(1)
      .then(({ data, meta }) => {
        if (!cancelled) {
          setState({
            load,
            items: data,
            page: 1,
            lastPage: meta.last_page,
            total: meta.total,
            failed: false,
            more: 'idle',
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setState({
            load,
            items: [],
            page: 0,
            lastPage: 0,
            total: 0,
            failed: true,
            more: 'idle',
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [load]);

  const page = state?.page ?? 0;
  const loadMore = useCallback(async () => {
    const update = (change: (current: PagedState<T>) => PagedState<T>) =>
      setState((current) =>
        current?.load === load ? change(current) : current,
      );

    update((current) => ({ ...current, more: 'loading' }));

    try {
      const { data, meta } = await load(page + 1);
      update((current) => {
        // Items published meanwhile push older ones to the next page.
        const known = new Set(current.items.map((item) => item.id));
        return {
          ...current,
          items: [...current.items, ...data.filter(({ id }) => !known.has(id))],
          page: meta.current_page,
          lastPage: meta.last_page,
          total: meta.total,
          more: 'idle',
        };
      });
    } catch {
      update((current) => ({ ...current, more: 'failed' }));
    }
  }, [load, page]);

  return {
    loading: state?.load !== load,
    ready: state !== null,
    items: state?.items ?? [],
    total: state?.total ?? 0,
    failed: state?.failed ?? false,
    hasMore: state !== null && state.page < state.lastPage,
    more: state?.more ?? 'idle',
    loadMore,
  };
}
