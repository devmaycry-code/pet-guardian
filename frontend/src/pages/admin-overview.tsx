import { Link } from 'react-router-dom';
import { EmptyState, LoadingState } from '../components/ui/empty-state';
import { useRequest } from '../hooks/use-request';
import { adminService, type AdminOverview } from '../services/admin-service';
import { count } from '../utils/format';

const pendingItems: {
  key: keyof AdminOverview['pending'];
  to: string;
  one: string;
  many: string;
}[] = [
  {
    key: 'open_reports',
    to: '/admin/reports',
    one: 'denúncia aberta',
    many: 'denúncias abertas',
  },
  {
    key: 'reviewing_reports',
    to: '/admin/reports?status=REVIEWING',
    one: 'denúncia em análise',
    many: 'denúncias em análise',
  },
  {
    key: 'organizations',
    to: '/admin/responsibles',
    one: 'ONG para verificar',
    many: 'ONGs para verificar',
  },
  {
    key: 'temporary_homes',
    to: '/admin/responsibles?type=temporary_home',
    one: 'lar temporário para verificar',
    many: 'lares temporários para verificar',
  },
];

const totalLabels: Record<keyof AdminOverview['totals'], string> = {
  users: 'Contas',
  pets: 'Pets',
  help_requests: 'Pedidos de ajuda',
};

const loadOverview = () => adminService.overview();

export function OverviewPanel() {
  const { data, failed } = useRequest(loadOverview);

  if (failed) {
    return (
      <EmptyState
        description="Verifique sua conexão e recarregue a página."
        title="Não foi possível carregar os números"
      />
    );
  }

  if (!data) {
    return <LoadingState label="Carregando os números" />;
  }

  const waiting = pendingItems.filter(({ key }) => data.pending[key] > 0);

  return (
    <div className="space-y-10">
      <section>
        <h2 className="text-2xl">Esperando a equipe</h2>
        {waiting.length ? (
          <ul className="mt-4 divide-y divide-line panel py-0 sm:py-0">
            {waiting.map(({ key, to, one, many }) => (
              <li key={key}>
                <Link className="link flex min-h-14 items-center" to={to}>
                  {count(data.pending[key], one, many)}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-3 text-muted">
            Tudo em dia. Nenhuma denúncia ou verificação pendente.
          </p>
        )}
      </section>
      <section>
        <h2 className="text-2xl">No site</h2>
        <dl className="mt-4 grid gap-4 sm:grid-cols-3">
          {(Object.keys(totalLabels) as (keyof AdminOverview['totals'])[]).map(
            (key) => (
              <div key={key} className="panel">
                <dt className="text-muted">{totalLabels[key]}</dt>
                <dd className="mt-1 text-4xl font-semibold">
                  {data.totals[key].total}
                </dd>
                <dd className="mt-1 text-sm text-muted">
                  +{data.totals[key].recent} em 7 dias
                  {key === 'help_requests'
                    ? ` · ${count(data.open_help_requests, 'aberto', 'abertos')} agora`
                    : ''}
                </dd>
              </div>
            ),
          )}
        </dl>
      </section>
    </div>
  );
}
