import { useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { EmptyState, LoadingState } from '../components/ui/empty-state';
import { Icon } from '../components/ui/icons';
import { Notice } from '../components/ui/notice';
import { PetCard } from '../components/ui/pet-card';
import { TrustBadge } from '../components/ui/trust-badge';
import { usePaymentsEnabled } from '../context/runtime-store';
import { useRequest } from '../hooks/use-request';
import { organizationsService } from '../services/organizations-service';

export function OrganizationPage() {
  const { slug = '' } = useParams();
  const paymentsEnabled = usePaymentsEnabled();
  const { loading, data: profile } = useRequest(
    useCallback(() => organizationsService.show(slug), [slug]),
  );

  if (loading) {
    return (
      <div className="page">
        <LoadingState label="Carregando a ONG" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="page">
        <EmptyState
          description="Este perfil saiu do ar ou o endereço está errado."
          title="Não encontramos esta ONG"
        >
          <Link className="btn btn-act" to="/organizations">
            Ver todas as ONGs
          </Link>
        </EmptyState>
      </div>
    );
  }

  const { organization, pets } = profile;
  const verified = organization.trustLevel === 'verified';

  return (
    <div className="page">
      <title>{`${organization.name} | PetGuardian`}</title>
      <section className="grid gap-8 lg:grid-cols-[1.5fr_1fr] lg:items-start">
        <div>
          <TrustBadge level={organization.trustLevel} />
          <h1 className="mt-3 text-4xl md:text-6xl">{organization.name}</h1>
          <p className="mt-4 max-w-prose text-lg whitespace-pre-line">
            {organization.description}
          </p>
        </div>
        <div className="panel">
          <dl className="ruled">
            <div>
              <dt className="text-muted">Cidade</dt>
              <dd className="text-right font-semibold">
                {organization.city}, {organization.state}
              </dd>
            </div>
            <div>
              <dt className="text-muted">Pets sob cuidado</dt>
              <dd className="font-semibold">{pets.length}</dd>
            </div>
            {paymentsEnabled ? (
              <div>
                <dt className="text-muted">Nota de transparência</dt>
                <dd className="font-semibold">
                  {organization.transparencyScore} de 100
                </dd>
              </div>
            ) : null}
          </dl>
          {!paymentsEnabled ? null : verified ? (
            <Link
              className="btn btn-act mt-4 w-full"
              to={`/supports?organization=${organization.slug}`}
            >
              <Icon name="heart" />
              Apoiar esta ONG
            </Link>
          ) : (
            <div className="mt-4">
              <Notice>
                O apoio será liberado quando a equipe verificar esta ONG.
              </Notice>
            </div>
          )}
        </div>
      </section>

      <section className="mt-12">
        <h2 className="mb-6 text-3xl">Pets que ela cuida</h2>
        {pets.length ? (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {pets.map((pet) => (
              <PetCard key={pet.id} pet={pet} />
            ))}
          </div>
        ) : (
          <p className="text-muted">Nenhum pet publicado até agora.</p>
        )}
      </section>
    </div>
  );
}
