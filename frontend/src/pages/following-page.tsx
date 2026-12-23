import { Link } from 'react-router-dom';
import { PageHeader } from '../components/layout/page-header';
import { EmptyState, LoadingState } from '../components/ui/empty-state';
import { LoadMore } from '../components/ui/load-more';
import { LoginPrompt } from '../components/ui/login-prompt';
import { Notice } from '../components/ui/notice';
import { PetPhoto } from '../components/ui/pet-photo';
import { Timeline } from '../components/ui/timeline';
import { useAuthStore } from '../context/auth-store';
import { usePagedList } from '../hooks/use-paged-list';
import { feedService } from '../services/feed-service';
import { petsService } from '../services/pets-service';

const loadFeed = (page: number) => feedService.list(page);
const loadPets = (page: number) => petsService.followed(page);

function Feed() {
  const feed = usePagedList(loadFeed);
  const pets = usePagedList(loadPets);

  if (pets.loading) {
    return <LoadingState label="Carregando seus pets" />;
  }

  if (pets.failed) {
    return (
      <EmptyState
        description="Verifique sua conexão e tente de novo."
        title="Não foi possível carregar seus pets"
      />
    );
  }

  if (!pets.items.length) {
    return (
      <EmptyState
        description="Abra a caderneta de um pet e toque em Seguir. As novidades dele aparecem aqui."
        title="Você ainda não segue nenhum pet"
      >
        <Link className="btn btn-act" to="/pets">
          Conhecer os pets
        </Link>
      </EmptyState>
    );
  }

  return (
    <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr]">
      <section className="order-2 min-w-0 lg:order-1">
        <h2 className="mb-6 text-3xl">Novidades</h2>
        {feed.loading ? (
          <div className="skeleton h-64" />
        ) : feed.failed ? (
          <Notice tone="error">
            Não foi possível carregar as novidades. Tente de novo em instantes.
          </Notice>
        ) : feed.items.length ? (
          <Timeline posts={feed.items} />
        ) : (
          <p className="text-muted">Nenhuma novidade por enquanto.</p>
        )}
        <LoadMore label="Ver mais novidades" list={feed} />
      </section>
      <section className="order-1 min-w-0 lg:order-2">
        <h2 className="mb-4 text-2xl">Seus pets</h2>
        <ul className="flex gap-3 overflow-x-auto pb-2 lg:grid lg:overflow-visible">
          {pets.items.map((pet) => (
            <li key={pet.id} className="shrink-0">
              <Link
                className="flex items-center gap-4 rounded-2xl border border-line bg-card p-3 pr-5 transition-colors hover:border-care"
                to={`/pets/${pet.slug}`}
              >
                <PetPhoto className="size-16 rounded-xl" pet={pet} />
                <span>
                  <span className="block font-display text-xl font-semibold">
                    {pet.name}
                  </span>
                  <span className="text-sm text-muted">
                    {pet.city}, {pet.state}
                  </span>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <LoadMore label="Ver mais pets seguidos" list={pets} />
        <Link className="link mt-4 inline-block" to="/pets">
          Encontrar mais pets
        </Link>
      </section>
    </div>
  );
}

export function FollowingPage() {
  const signedIn = useAuthStore((state) => state.currentUser !== null);

  return (
    <div className="page">
      <PageHeader
        description="As novidades dos pets que você acompanha."
        title="Seguindo"
      />
      {signedIn ? (
        <Feed />
      ) : (
        <LoginPrompt
          description="Siga quantos pets quiser e veja as atualizações deles em um só lugar."
          title="Entre para montar seu feed"
        />
      )}
    </div>
  );
}
