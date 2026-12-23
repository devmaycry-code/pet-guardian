import { Link } from 'react-router-dom';
import { Icon, type IconName } from '../components/ui/icons';
import { Ledger } from '../components/ui/ledger';
import { Notice } from '../components/ui/notice';
import { PageHeader } from '../components/layout/page-header';
import { TrustBadge } from '../components/ui/trust-badge';
import { usePetStore } from '../context/pet-store';
import { useRequest } from '../hooks/use-request';
import { transparencyService } from '../services/transparency-service';
import { formatCurrency } from '../utils/format';

const protections: { icon: IconName; title: string; text: string }[] = [
  {
    icon: 'shield',
    title: 'Verificação antes do apoio',
    text: 'ONGs e lares só recebem depois que a nossa equipe analisa o perfil.',
  },
  {
    icon: 'receipt',
    title: 'Histórico público',
    text: 'Necessidades, atualizações e despesas ficam no perfil de cada pet.',
  },
  {
    icon: 'flag',
    title: 'Denúncias com consequência',
    text: 'Uma denúncia procedente reduz a pontuação de quem cuida e pode bloquear novos apoios.',
  },
];

const loadRecords = () => transparencyService.list();
const loadSummary = () => transparencyService.summary();

export function TransparencyPage() {
  const { organizations } = usePetStore();
  const { loading, data, failed } = useRequest(loadRecords);
  const { data: summary, failed: summaryFailed } = useRequest(loadSummary);
  const remoteRecords = data ?? [];
  const total = (format: (values: NonNullable<typeof summary>) => string) =>
    summary ? format(summary) : summaryFailed ? 'Indisponível' : '...';

  return (
    <div className="page">
      <PageHeader
        description="Todo valor publicado por ONGs e lares temporários fica aberto para qualquer pessoa conferir."
        title="Para onde vai o dinheiro"
      />

      <dl className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-3">
        {[
          [
            'Arrecadado para necessidades',
            total((values) => formatCurrency(values.raised_total)),
          ],
          [
            'Despesas publicadas',
            total((values) => formatCurrency(values.spent_total)),
          ],
          [
            'ONGs verificadas',
            total((values) => String(values.verified_organizations)),
          ],
        ].map(([label, value]) => (
          <div
            key={label}
            className="flex flex-col-reverse justify-end bg-card p-5 sm:p-6"
          >
            <dt className="text-muted">{label}</dt>
            <dd className="font-display text-3xl font-semibold tabular-nums md:text-4xl">
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <div className="mt-12 grid gap-12 lg:grid-cols-[1.5fr_1fr]">
        <section>
          <h2 className="mb-5 text-3xl">Despesas recentes</h2>
          {loading ? (
            <div className="skeleton h-64" />
          ) : failed ? (
            <Notice tone="error">
              Não foi possível carregar as despesas. Tente de novo em instantes.
            </Notice>
          ) : remoteRecords.length ? (
            <div className="panel">
              <Ledger records={remoteRecords} />
            </div>
          ) : (
            <p className="text-muted">Nenhuma despesa publicada até agora.</p>
          )}
        </section>

        <section>
          <h2 className="mb-5 text-3xl">Como protegemos você</h2>
          <ul className="space-y-5">
            {protections.map(({ icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-trust-soft text-trust">
                  <Icon name={icon} />
                </span>
                <div>
                  <h3 className="text-lg">{title}</h3>
                  <p className="text-muted">{text}</p>
                </div>
              </li>
            ))}
          </ul>
          <Link className="btn btn-quiet mt-6" to="/reports">
            Fazer uma denúncia
          </Link>
        </section>
      </div>

      <section className="mt-14">
        <h2 className="mb-5 text-3xl">ONGs na plataforma</h2>
        <ul className="divide-y divide-line border-y border-line">
          {organizations.map((organization) => (
            <li
              key={organization.id}
              className="grid gap-2 py-5 sm:grid-cols-[1fr_auto] sm:items-center sm:gap-6"
            >
              <div>
                <Link
                  className="link font-display text-xl"
                  to={`/organizations/${organization.slug}`}
                >
                  {organization.name}
                </Link>
                <p className="text-muted">
                  {organization.city}, {organization.state} · Nota de
                  transparência {organization.transparencyScore} de 100
                </p>
              </div>
              <TrustBadge level={organization.trustLevel} />
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
