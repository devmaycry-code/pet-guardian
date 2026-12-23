import { useCallback, useEffect, useState } from 'react';

/**
 * Fetches data on mount and again when `load` changes or `reload` is called.
 * `load` must be stable (useCallback or a function outside the component).
 * While fetching again, `data` keeps the previous result.
 */
export function useRequest<T>(load: () => Promise<T>) {
  const [version, setVersion] = useState(0);
  const [result, setResult] = useState<{
    load: () => Promise<T>;
    data: T | null;
    failed: boolean;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;

    load()
      .then((data) => {
        if (!cancelled) {
          setResult({ load, data, failed: false });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setResult({ load, data: null, failed: true });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [load, version]);

  const reload = useCallback(() => setVersion((current) => current + 1), []);

  return {
    loading: result?.load !== load,
    data: result?.data ?? null,
    failed: result?.failed ?? false,
    reload,
  };
}
