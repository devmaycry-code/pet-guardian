import { useRuntimeStore } from '../context/runtime-store';
import { publicHttp } from '../api/http';

type ApiEnvelope<T> = {
  result?: T;
};

type ApiRuntime = {
  environment?: string;
  payments_enabled?: boolean;
  payment_simulation_enabled?: boolean;
  stripe_test_mode?: boolean;
  push_public_key?: string | null;
  legal?: { responsible: string | null; email: string | null };
};

export const runtimeService = {
  async load() {
    try {
      const response = await publicHttp.get<ApiEnvelope<ApiRuntime>>('/runtime');
      const payload = response.data?.result;

      if (payload) {
        useRuntimeStore.getState().setRuntime({
          environment: payload.environment ?? 'local',
          paymentsEnabled: Boolean(payload.payments_enabled),
          paymentSimulationEnabled: Boolean(payload.payment_simulation_enabled),
          stripeTestMode: Boolean(payload.stripe_test_mode),
          pushPublicKey: payload.push_public_key ?? null,
          legal: payload.legal ?? { responsible: null, email: null },
        });
      }
    } catch {
      // Keep default local runtime flags.
    }
  },
};
