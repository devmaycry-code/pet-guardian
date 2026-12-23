import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { EmptyState } from '../components/ui/empty-state';
import { LoginPrompt } from '../components/ui/login-prompt';
import { PageHeader } from '../components/layout/page-header';
import { PetPhoto } from '../components/ui/pet-photo';
import { Timeline } from '../components/ui/timeline';
import { useAuthStore } from '../context/auth-store';
import { usePetStore } from '../context/pet-store';
import { petsService } from '../services/pets-service';
import type { TimelinePost } from '../types/domain';

export function FollowingPage() {
  const currentUser = useAuthStore((state) => state.currentUser);
  const { pets, timelinePosts } = usePetStore();
  const [remoteFeed, setRemoteFeed] = useState<TimelinePost[] | null>(null);
  const followedPetSlugs = useMemo(
    () =>
      currentUser
        ? pets
            .filter((pet) => currentUser.followedPetIds.includes(pet.id))
            .map((pet) => pet.slug)
        : [],
    [currentUser, pets],
  );

  const followedPets = currentUser
    ? pets.filter((pet) => currentUser.followedPetIds.includes(pet.id))
    : [];
  const followedIds = new Set(followedPets.map((pet) => pet.id));
  const localFeed = timelinePosts
    .filter((post) => followedIds.has(post.petId))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  useEffect(() => {
    if (!currentUser || followedPetSlugs.length === 0) {
      return;
    }

    let cancelled = false;

    void Promise.all(
      followedPetSlugs.map(async (slug) => {
        const profile = await petsService.profile(slug);
        return profile?.timeline ?? [];
      }),
    ).then((entries) => {
      if (cancelled) {
        return;
      }

      const mergedFeed = entries
        .flat()
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

      setRemoteFeed(mergedFeed.length ? mergedFeed : null);
    });

    return () => {
      cancelled = true;
    };
  }, [currentUser, followedPetSlugs]);

  const feed = currentUser ? (remoteFeed ?? localFeed) : [];

  return (
    <div className="page">
      <PageHeader
        description="As novidades dos pets que você acompanha."
        title="Seguindo"
      />
      {!currentUser ? (
        <LoginPrompt
          description="Siga quantos pets quiser e veja as atualizações deles em um só lugar."
          title="Entre para montar seu feed"
        />
      ) : followedPets.length === 0 ? (
        <EmptyState
          description="Abra a caderneta de um pet e toque em Seguir. As novidades dele aparecem aqui."
          title="Você ainda não segue nenhum pet"
        >
          <Link className="btn btn-act" to="/pets">
            Conhecer os pets
          </Link>
        </EmptyState>
      ) : (
        <div className="grid gap-10 lg:grid-cols-[1.5fr_1fr]">
          <section className="order-2 lg:order-1">
            <h2 className="mb-6 text-3xl">Novidades</h2>
            {feed.length ? (
              <Timeline pets={followedPets} posts={feed} />
            ) : (
              <p className="text-muted">Nenhuma novidade por enquanto.</p>
            )}
          </section>
          <section className="order-1 lg:order-2">
            <h2 className="mb-4 text-2xl">Seus pets</h2>
            <ul className="flex gap-3 overflow-x-auto pb-2 lg:grid lg:overflow-visible">
              {followedPets.map((pet) => (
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
            <Link className="link mt-4 inline-block" to="/pets">
              Encontrar mais pets
            </Link>
          </section>
        </div>
      )}
    </div>
  );
}
