import { Link } from 'react-router-dom';
import { PageHeader } from '../components/layout/page-header';
import { TrustBadge } from '../components/ui/trust-badge';
import { usePetStore } from '../context/pet-store';

export function OrganizationsPage() {
  const organizations = usePetStore((state) => state.organizations);

  return (
    <div className="page max-w-4xl">
      <title>ONGs | PetGuardian</title>
      <PageHeader
        description="Conheça quem resgata e cuida. O selo mostra os perfis que a nossa equipe já conferiu."
        title="ONGs"
      />
      {organizations.length ? (
        <ul className="divide-y divide-line border-y border-line">
          {organizations.map((organization) => (
            <li
              key={organization.id}
              className="flex flex-wrap items-center justify-between gap-3 py-5"
            >
              <div>
                <Link
                  className="link font-display text-xl"
                  to={`/organizations/${organization.slug}`}
                >
                  {organization.name}
                </Link>
                <p className="text-muted">
                  {organization.city}, {organization.state}
                </p>
              </div>
              <TrustBadge level={organization.trustLevel} />
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted">Nenhuma ONG cadastrada até agora.</p>
      )}
    </div>
  );
}
