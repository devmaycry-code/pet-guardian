import { useEffect, useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { FormError, FormField } from '../components/ui/form-field';
import { LoginPrompt } from '../components/ui/login-prompt';
import { Notice } from '../components/ui/notice';
import { PetPicker } from '../components/ui/pet-picker';
import { PageHeader } from '../components/layout/page-header';
import { useAuthStore } from '../context/auth-store';
import { usePetStore } from '../context/pet-store';
import { useRuntimeStore } from '../context/runtime-store';
import { runtimeService } from '../services/runtime-service';
import { usePetChoice } from '../hooks/use-pet-choice';
import { useSupports } from '../hooks/use-supports';
import {
  sponsorshipService,
  type SupportView,
} from '../services/sponsorship-service';
import { formatCurrency, formatDate } from '../utils/format';

type TargetType = 'pet' | 'organization';

const paymentMethodLabels: Record<string, string> = {
  card: 'Cartão',
  pix: 'Pix',
  simulation_card: 'Simulação',
};

const supportStatus: Record<
  SupportView['status'],
  { label: string; tone: string }
> = {
  pending_checkout: {
    label: 'Aguardando pagamento',
    tone: 'bg-trust-soft text-trust',
  },
  active: { label: 'Ativo', tone: 'bg-care-soft text-care-deep' },
  paused: { label: 'Pausado', tone: 'bg-paper text-muted ring-1 ring-line' },
  payment_failed: {
    label: 'Pagamento recusado',
    tone: 'bg-danger-soft text-danger',
  },
  canceled: {
    label: 'Cancelado',
    tone: 'bg-paper text-muted ring-1 ring-line',
  },
};

export function SupportsPage() {
  const currentUser = useAuthStore((state) => state.currentUser);
  const signedIn = currentUser !== null;
  const testEnvironment = useRuntimeStore(
    (state) => state.paymentSimulationEnabled || state.stripeTestMode,
  );
  const { pets, organizations } = usePetStore();
  const [searchParams] = useSearchParams();
  const {
    supports,
    transactions,
    loading,
    submitting,
    submitError,
    actionError,
    busySupportId,
    createSupport,
    changeSupport,
  } = useSupports(signedIn);
  const organizationSlug = searchParams.get('organization');
  const [targetType, setTargetType] = useState<TargetType>(
    organizationSlug ? 'organization' : 'pet',
  );
  const petChoice = usePetChoice();
  // An unknown address in the link leaves the field empty, never another target.
  const [chosenOrganizationId, setOrganizationId] = useState<string>();
  const organizationId =
    chosenOrganizationId ??
    organizations.find((entry) => entry.slug === organizationSlug)?.id ??
    '';
  const targetId =
    targetType === 'pet'
      ? petChoice.pet && !petChoice.pet.tutor
        ? petChoice.pet.id
        : ''
      : organizationId;
  const [monthlyAmount, setMonthlyAmount] = useState('50');
  const checkoutResult = searchParams.get('checkout');

  useEffect(() => {
    void runtimeService.load();
  }, []);

  const resolveTargetLabel = (target: {
    targetType: TargetType;
    targetId: string;
    targetName?: string;
  }) => {
    if (target.targetName) {
      return target.targetName;
    }

    const known = (target.targetType === 'pet' ? pets : organizations).find(
      (entry) => entry.id === target.targetId,
    );

    return (
      known?.name ??
      `${target.targetType === 'pet' ? 'Pet' : 'ONG'} #${target.targetId}`
    );
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void createSupport({
      targetType,
      targetId,
      monthlyAmount: Number(monthlyAmount),
    });
  };

  const handleCancel = (support: SupportView) => {
    if (
      window.confirm(
        `Cancelar o apoio para ${resolveTargetLabel(support)}? As cobranças param e este apoio não pode ser reativado.`,
      )
    ) {
      void changeSupport(support.id, () =>
        sponsorshipService.cancelSupport(support.id),
      );
    }
  };

  return (
    <div className="page">
      <PageHeader
        description="Um valor por mês para um pet ou uma ONG. Você pausa ou cancela quando quiser."
        title="Apoios"
      />

      {checkoutResult || testEnvironment ? (
        <div className="mb-6 space-y-3">
          {checkoutResult === 'success' ? (
            <Notice tone="success">
              Checkout concluído. O apoio fica ativo assim que o pagamento for
              confirmado.
            </Notice>
          ) : checkoutResult === 'cancelled' ? (
            <Notice tone="warning">
              Checkout interrompido. Nada foi cobrado.
            </Notice>
          ) : null}
          {testEnvironment ? (
            <Notice>
              Ambiente de teste: os apoios criados aqui são só para
              demonstração.
            </Notice>
          ) : null}
        </div>
      ) : null}

      {!currentUser ? (
        <LoginPrompt
          description="Com uma conta, você escolhe quem apoiar e acompanha cada cobrança."
          title="Entre para apoiar"
        />
      ) : (
        <div className="grid items-start gap-10 lg:grid-cols-[1fr_1.25fr]">
          <form
            className="panel space-y-5"
            onSubmit={(event) => {
              void handleSubmit(event);
            }}
          >
            <h2 className="text-2xl">Novo apoio</h2>
            <div
              aria-label="Quem você quer apoiar"
              className="flex rounded-xl border border-[#8fa497] p-1"
              role="group"
            >
              {(['pet', 'organization'] as const).map((value) => (
                <button
                  key={value}
                  aria-pressed={targetType === value}
                  className={`min-h-10 flex-1 rounded-lg px-4 font-semibold transition-colors ${
                    targetType === value
                      ? 'bg-care text-white'
                      : 'hover:bg-care-soft'
                  }`}
                  onClick={() => setTargetType(value)}
                  type="button"
                >
                  {value === 'pet' ? 'Um pet' : 'Uma ONG'}
                </button>
              ))}
            </div>
            {targetType === 'pet' ? (
              <>
                <PetPicker {...petChoice} supportable />
                {petChoice.pet?.tutor ? (
                  <Notice tone="warning">
                    {petChoice.pet.name} vive com a própria família e não recebe
                    dinheiro. Veja na caderneta se há um pedido de ajuda.
                  </Notice>
                ) : null}
              </>
            ) : (
              <FormField label="ONG">
                <select
                  className="field"
                  value={organizationId}
                  onChange={(event) => setOrganizationId(event.target.value)}
                  required
                >
                  <option value="">Escolha a ONG</option>
                  {organizations.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.name}
                    </option>
                  ))}
                </select>
              </FormField>
            )}
            <div>
              <FormField label="Valor por mês (R$)">
                <input
                  className="field font-display text-2xl font-semibold tabular-nums"
                  inputMode="decimal"
                  min="1"
                  step="0.01"
                  type="number"
                  value={monthlyAmount}
                  onChange={(event) => setMonthlyAmount(event.target.value)}
                  required
                />
              </FormField>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {['20', '50', '100', '200'].map((amount) => (
                  <button
                    key={amount}
                    aria-pressed={monthlyAmount === amount}
                    className="btn btn-quiet px-2 aria-pressed:border-care aria-pressed:bg-care-soft"
                    onClick={() => setMonthlyAmount(amount)}
                    type="button"
                  >
                    R$ {amount}
                  </button>
                ))}
              </div>
            </div>
            <FormError message={submitError} />
            <button
              className="btn btn-act w-full"
              disabled={submitting || !targetId}
              type="submit"
            >
              {submitting ? 'Preparando...' : 'Apoiar todo mês'}
            </button>
            <p className="text-sm text-muted">
              A cobrança se repete todo mês até você pausar ou cancelar. O apoio
              fica ativo depois que o pagamento for confirmado.
            </p>
          </form>

          <div className="space-y-12">
            <section>
              <h2 className="mb-4 text-3xl">Seus apoios</h2>
              <div className="space-y-4">
                <FormError message={actionError} />
                {loading ? (
                  <div className="skeleton h-36" />
                ) : supports.length === 0 ? (
                  <p className="text-muted">
                    Você ainda não apoia ninguém. Comece pelo formulário.
                  </p>
                ) : (
                  supports.map((support) => (
                    <article key={support.id} className="panel">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div>
                          <h3 className="text-xl">
                            {resolveTargetLabel(support)}
                          </h3>
                          <p className="text-muted tabular-nums">
                            {formatCurrency(support.monthlyAmount)} por mês
                            {support.status === 'active'
                              ? ` · próxima cobrança em ${formatDate(support.nextBillingAt)}`
                              : ''}
                          </p>
                        </div>
                        <span
                          className={`chip ${supportStatus[support.status].tone}`}
                        >
                          {supportStatus[support.status].label}
                        </span>
                      </div>
                      {support.status !== 'canceled' ? (
                        <div className="mt-4 flex flex-wrap gap-2">
                          {support.status === 'active' ? (
                            <button
                              className="btn btn-quiet"
                              disabled={busySupportId !== null}
                              onClick={() => {
                                void changeSupport(support.id, () =>
                                  sponsorshipService.pauseSupport(support.id),
                                );
                              }}
                              type="button"
                            >
                              Pausar
                            </button>
                          ) : support.status === 'paused' ? (
                            <button
                              className="btn btn-care"
                              disabled={busySupportId !== null}
                              onClick={() => {
                                void changeSupport(support.id, () =>
                                  sponsorshipService.resumeSupport(support.id),
                                );
                              }}
                              type="button"
                            >
                              Retomar
                            </button>
                          ) : null}
                          <button
                            className="btn btn-danger"
                            disabled={busySupportId !== null}
                            onClick={() => handleCancel(support)}
                            type="button"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : null}
                    </article>
                  ))
                )}
              </div>
            </section>

            <section>
              <h2 className="mb-4 text-3xl">Pagamentos</h2>
              {loading ? (
                <div className="skeleton h-28" />
              ) : transactions.length === 0 ? (
                <p className="text-muted">Nenhum pagamento até agora.</p>
              ) : (
                <ul className="divide-y divide-line border-y border-line">
                  {transactions.map((transaction) => (
                    <li
                      key={transaction.id}
                      className="flex items-start justify-between gap-4 py-4"
                    >
                      <div>
                        <p className="font-semibold">
                          {resolveTargetLabel(transaction)}
                        </p>
                        <p className="text-sm text-muted">
                          {transaction.sponsorshipId
                            ? 'Apoio mensal'
                            : 'Doação avulsa'}{' '}
                          ·{' '}
                          {paymentMethodLabels[transaction.paymentMethod] ??
                            transaction.paymentMethod}{' '}
                          · {formatDate(transaction.createdAt)}
                          {transaction.status === 'pending'
                            ? ' · pendente'
                            : ''}
                        </p>
                      </div>
                      <p className="shrink-0 font-display text-lg font-semibold tabular-nums">
                        {formatCurrency(transaction.amount)}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
              <Link className="link mt-5 inline-block" to="/transparency">
                Ver como o dinheiro é usado
              </Link>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}
