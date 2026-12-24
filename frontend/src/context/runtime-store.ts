import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface RuntimeState {
  environment: string;
  paymentsEnabled: boolean;
  paymentSimulationEnabled: boolean;
  stripeTestMode: boolean;
  /** Null while the API has no keys to send notifications to devices. */
  pushPublicKey: string | null;
  /** Who answers for the site and how to reach them. */
  legal: { responsible: string | null; email: string | null };
  setRuntime: (payload: {
    environment: string;
    paymentsEnabled: boolean;
    paymentSimulationEnabled: boolean;
    stripeTestMode: boolean;
    pushPublicKey: string | null;
    legal: { responsible: string | null; email: string | null };
  }) => void;
}

export const useRuntimeStore = create<RuntimeState>()(
  persist(
    (set) => ({
      environment: 'local',
      paymentsEnabled: false,
      paymentSimulationEnabled: false,
      stripeTestMode: false,
      pushPublicKey: null,
      legal: { responsible: null, email: null },
      setRuntime: (payload) =>
        set({
          environment: payload.environment,
          paymentsEnabled: payload.paymentsEnabled,
          paymentSimulationEnabled: payload.paymentSimulationEnabled,
          stripeTestMode: payload.stripeTestMode,
          pushPublicKey: payload.pushPublicKey,
          legal: payload.legal,
        }),
    }),
    {
      name: 'petguardian-runtime',
      partialize: (state) => ({
        environment: state.environment,
        paymentsEnabled: state.paymentsEnabled,
        paymentSimulationEnabled: state.paymentSimulationEnabled,
        stripeTestMode: state.stripeTestMode,
        pushPublicKey: state.pushPublicKey,
        legal: state.legal,
      }),
    },
  ),
);

/** The app does not handle money unless the API says so. */
export const usePaymentsEnabled = () => useRuntimeStore((state) => state.paymentsEnabled);
