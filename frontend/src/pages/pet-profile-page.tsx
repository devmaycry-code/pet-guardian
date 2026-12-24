import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { EmptyState, LoadingState } from '../components/ui/empty-state';
import { FormError } from '../components/ui/form-field';
import { HelpCard } from '../components/ui/help-card';
import { Icon } from '../components/ui/icons';
import { Ledger } from '../components/ui/ledger';
import { LetterCard } from '../components/ui/letter-card';
import { NeedCard } from '../components/ui/need-card';
import { Notice } from '../components/ui/notice';
import { PetPhoto } from '../components/ui/pet-photo';
import { Timeline } from '../components/ui/timeline';
import { TrustBadge } from '../components/ui/trust-badge';
import { useAuthStore } from '../context/auth-store';
import { usePaymentsEnabled } from '../context/runtime-store';
import { useRequest } from '../hooks/use-request';
import { dashboardService } from '../services/dashboard-service';
import { followService } from '../services/follow-service';
import { apiErrorMessage } from '../api/http';
import { notificationsService } from '../services/notifications-service';
import { petsService } from '../services/pets-service';
import type { TimelinePost } from '../types/domain';
import { canFollowPets, managesPet } from '../utils/access';
import { count } from '../utils/format';
import {
  petAnimal,
  petStatusLabel,
  sexLabels,
  sizeLabels,
} from '../data/labels';

export function PetProfilePage() {
  const { slug = '' } = useParams();
  const [search] = useSearchParams();
  const updateId = search.get('update');
  const notificationId = search.get('notification');
  const paymentsEnabled = usePaymentsEnabled();
  const currentUser = useAuthStore((state) => state.currentUser);
  const [following, setFollowing] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [followError, setFollowError] = useState<string | null>(null);
  const {
    loading,
    data: profile,
    failed,
    reload,
  } = useRequest(useCallback(() => petsService.profile(slug), [slug]));
  const followedPetIds = currentUser?.followedPetIds ?? [];
  const signedIn = currentUser !== null;

  // Opened from a notification of the device, which the bell still counts as new.
  useEffect(() => {
    if (signedIn && notificationId) {
      notificationsService.markRead([notificationId]).catch(() => undefined);
    }
  }, [signedIn, notificationId]);

  if (loading) {
    return (
      <div className="page">
        <LoadingState label="Carregando a caderneta" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="page">
        <EmptyState
          description={
            failed
              ? 'Não foi possível carregar este perfil. Tente de novo em instantes.'
              : 'Este perfil saiu do ar ou o endereço está errado.'
          }
          title="Não encontramos este pet"
        >
          <Link className="btn btn-act" to="/pets">
            Ver todos os pets
          </Link>
        </EmptyState>
      </div>
    );
  }

  const { pet, organization, needs, timeline, letters, transparency } = profile;
  const isFollowing = followedPetIds.includes(pet.id);
  const receivesMoney = paymentsEnabled && !pet.tutor;
  const canDeletePosts =
    currentUser?.role === 'admin' || managesPet(currentUser, pet);
  const awaitingVerification = pet.trustLevel !== 'verified';

  const handleFollowToggle = async () => {
    setFollowing(true);
    setFollowError(null);

    try {
      await (isFollowing
        ? followService.unfollowPet(pet.id)
        : followService.followPet(pet.id));
    } catch (requestError) {
      setFollowError(
        apiErrorMessage(
          requestError,
          'Não foi possível atualizar. Tente de novo.',
        ),
      );
    } finally {
      setFollowing(false);
    }
  };

  const deletePost = async (post: TimelinePost) => {
    if (!window.confirm(`Excluir "${post.title}"? Não dá para desfazer.`)) {
      return;
    }
    setDeleteError(null);

    try {
      await dashboardService.removeTimelinePost(post);
      reload();
    } catch (requestError) {
      setDeleteError(
        apiErrorMessage(requestError, 'Não foi possível excluir agora.'),
      );
    }
  };

  const facts = [
    ['Animal', `${petAnimal(pet)}${pet.wild ? ' (silvestre)' : ''}`],
    ['Sexo', sexLabels[pet.sex]],
    ['Idade', pet.estimatedAge],
    ['Porte', sizeLabels[pet.size]],
    ['Cidade', `${pet.city}, ${pet.state}`],
    ['Situação', petStatusLabel(pet)],
  ];

  return (
    <div className="page">
      <title>{`${pet.name} | PetGuardian`}</title>
      {pet.hidden ? (
        <div className="mb-6">
          <Notice tone="warning">
            Este perfil está fora do ar. Só quem cuida do pet e a equipe podem
            vê-lo.
          </Notice>
        </div>
      ) : null}
      <section className="grid overflow-hidden rounded-2xl border border-line bg-card lg:grid-cols-2">
        <PetPhoto
          className="h-72 w-full sm:h-96 lg:h-full lg:max-h-[38rem]"
          eager
          pet={pet}
        />
        <div className="flex flex-col p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h1 className="text-5xl md:text-6xl">{pet.name}</h1>
            {pet.tutor ? (
              <span className="chip bg-paper text-muted ring-1 ring-line">
                <Icon className="size-4" name="home" />
                Perfil de tutor
              </span>
            ) : (
              <TrustBadge level={pet.trustLevel} owner />
            )}
          </div>
          <dl className="ruled order-last mt-4 lg:order-none">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-muted">{label}</dt>
                <dd className="text-right font-semibold">{value}</dd>
              </div>
            ))}
            <div>
              <dt className="text-muted">Quem cuida</dt>
              <dd className="text-right font-semibold">
                {organization ? (
                  <Link
                    className="link"
                    to={`/organizations/${organization.slug}`}
                  >
                    {organization.name}
                  </Link>
                ) : pet.tutor ? (
                  `${pet.tutor.name}, tutor(a)`
                ) : (
                  'Lar temporário'
                )}
              </dd>
            </div>
          </dl>

          <div className="mt-5 grid gap-3 sm:grid-cols-2">
            {!receivesMoney ? null : awaitingVerification ? (
              <button className="btn btn-act" disabled type="button">
                Apoiar {pet.name}
              </button>
            ) : (
              <Link className="btn btn-act" to={`/supports?pet=${pet.slug}`}>
                <Icon name="heart" />
                Apoiar {pet.name}
              </Link>
            )}
            {canFollowPets(currentUser) ? (
              <button
                aria-pressed={isFollowing}
                className="btn btn-quiet"
                disabled={following}
                onClick={() => {
                  void handleFollowToggle();
                }}
                type="button"
              >
                <Icon name="bookmark" />
                {isFollowing ? 'Seguindo' : 'Seguir'}
              </button>
            ) : (
              <Link
                className="btn btn-quiet"
                state={{ from: `/pets/${pet.slug}` }}
                to="/login"
              >
                <Icon name="bookmark" />
                Entrar para seguir
              </Link>
            )}
          </div>
          <div className="mt-3 space-y-3">
            {awaitingVerification && receivesMoney ? (
              <Notice>
                O apoio será liberado quando a equipe verificar quem cuida deste
                pet.
              </Notice>
            ) : null}
            <FormError message={followError} />
            <p className="text-sm text-muted">
              {pet.followerCount}{' '}
              {pet.followerCount === 1 ? 'pessoa segue' : 'pessoas seguem'}
              {receivesMoney
                ? ` · ${count(pet.sponsorCount, 'Pawdrinho', 'Pawdrinhos')}`
                : ''}
            </p>
          </div>
        </div>
      </section>

      {pet.help ? (
        <HelpCard help={pet.help} pet={pet} user={currentUser} />
      ) : null}

      <div className="mt-12 grid gap-12 lg:grid-cols-[1.45fr_1fr]">
        <div className="space-y-12">
          <section>
            <h2 className="text-3xl">A história de {pet.name}</h2>
            <div className="mt-3 max-w-prose space-y-3 text-lg">
              <p className="whitespace-pre-line">{pet.story}</p>
              {pet.summary !== pet.story ? (
                <p className="whitespace-pre-line">{pet.summary}</p>
              ) : null}
            </div>
          </section>

          {!receivesMoney ? null : (
            <section>
              <h2 className="mb-5 text-3xl">Do que precisa</h2>
              {needs.length ? (
                <div className="grid gap-4">
                  {needs.map((need) => (
                    <NeedCard key={need.id} need={need} />
                  ))}
                </div>
              ) : (
                <p className="text-muted">
                  Nenhuma necessidade aberta no momento.
                </p>
              )}
            </section>
          )}

          <section>
            <h2 className="mb-6 text-3xl">Jornada</h2>
            <FormError message={deleteError} />
            {timeline.length ? (
              <Timeline
                focus={
                  updateId
                    ? { postId: updateId, comments: search.has('comments') }
                    : undefined
                }
                petSlug={pet.slug}
                posts={timeline}
                onDelete={
                  canDeletePosts
                    ? (post) => {
                        void deletePost(post);
                      }
                    : undefined
                }
              />
            ) : (
              <p className="text-muted">
                A primeira atualização ainda não foi publicada. Siga {pet.name}{' '}
                para acompanhar.
              </p>
            )}
          </section>
        </div>

        <aside className="space-y-10">
          {!receivesMoney ? null : (
            <section className="panel">
              <h2 className="mb-4 text-2xl">Uso do dinheiro</h2>
              {transparency.length ? (
                <Ledger records={transparency} />
              ) : (
                <p className="text-muted">
                  Nenhuma despesa publicada até agora.
                </p>
              )}
            </section>
          )}

          {letters.length ? (
            <section>
              <h2 className="mb-4 text-2xl">Cartinhas</h2>
              <div className="grid gap-4">
                {letters.map((letter) => (
                  <LetterCard key={letter.id} letter={letter} />
                ))}
              </div>
            </section>
          ) : null}

          <section>
            <p className="text-muted">Algo neste perfil parece errado?</p>
            <Link
              className="btn btn-danger mt-2"
              to={`/reports?pet=${pet.slug}`}
            >
              <Icon name="flag" />
              Denunciar
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
