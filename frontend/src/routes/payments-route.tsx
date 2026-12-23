import type { ReactNode } from 'react';
import { usePaymentsEnabled } from '../context/runtime-store';
import { NotFoundPage } from '../pages/not-found-page';

/** Money pages only exist while the API has payments switched on. */
export function PaymentsRoute({ children }: { children: ReactNode }) {
  return usePaymentsEnabled() ? children : <NotFoundPage />;
}
