import { create } from 'zustand';
import { persist } from 'zustand/middleware';

interface RuntimeState {
  environment: string;
  paymentsEnabled: boolean;
  paymentSimulationEnabled: boolean;
  stripeTestMode: boolean;
  setRuntime: (payload: {
    environment: string;
    paymentsEnabled: boolean;
    paymentSimulationEnabled: boolean;
    stripeTestMode: boolean;
  }) => void;
}

export const useRuntimeStore = create<RuntimeState>()(
  persist(
    (set) => ({
      environment: 'local',
      paymentsEnabled: false,
      paymentSimulationEnabled: false,
      stripeTestMode: false,
      setRuntime: (payload) =>
        set({
          environment: payload.environment,
          paymentsEnabled: payload.paymentsEnabled,
          paymentSimulationEnabled: payload.paymentSimulationEnabled,
          stripeTestMode: payload.stripeTestMode,
        }),
    }),
    {
      name: 'petguardian-runtime',
      partialize: (state) => ({
        environment: state.environment,
        paymentsEnabled: state.paymentsEnabled,
        paymentSimulationEnabled: state.paymentSimulationEnabled,
        stripeTestMode: state.stripeTestMode,
      }),
    },
  ),
);

/** The app does not handle money unless the API says so. */
export const usePaymentsEnabled = () => useRuntimeStore((state) => state.paymentsEnabled);
