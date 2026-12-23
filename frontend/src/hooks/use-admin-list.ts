import { useState } from 'react';
import type { Page } from '../api/collection';
import { apiErrorMessage } from '../api/http';
import { useRequest } from './use-request';

/** Paginated admin list that reloads after each action. */
export function useAdminList<T>(load: () => Promise<Page<T>>) {
  const { loading, data: page, reload } = useRequest(load);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setActionError(null);
    try {
      await action();
      reload();
    } catch (error) {
      setActionError(
        apiErrorMessage(error, 'Não foi possível concluir a ação.'),
      );
    } finally {
      setBusy(false);
    }
  };

  return { loading, page, actionError, busy, run };
}
