import { useEffect, useState } from 'react';
import { apiErrorMessage } from '../api/http';
import { pushService, type PushState } from '../services/push-service';

/** State of the notifications on this device; `null` while it is checked. */
export function usePush() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    void pushService
      .state()
      .catch(() => 'unsupported' as const)
      .then((current) => {
        if (!cancelled) {
          setState(current);
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const change = async (action: () => Promise<PushState>) => {
    setBusy(true);
    setError(null);

    try {
      setState(await action());
    } catch (requestError) {
      setError(
        apiErrorMessage(
          requestError,
          'Não foi possível mudar os avisos deste aparelho. Tente de novo.',
        ),
      );
    } finally {
      setBusy(false);
    }
  };

  return {
    state,
    busy,
    error,
    enable: () => change(() => pushService.enable()),
    disable: () => change(() => pushService.disable()),
  };
}
