import { Link } from 'react-router-dom';
import { LetterCard } from '../components/ui/letter-card';
import { NeedCard } from '../components/ui/need-card';
import { PetCard } from '../components/ui/pet-card';
import { PetPhoto } from '../components/ui/pet-photo';
import { ProgressBar } from '../components/ui/progress-bar';
import { TrustBadge } from '../components/ui/trust-badge';
import { usePetStore } from '../context/pet-store';
import type { Need, NeedPriority, Pet } from '../types/domain';
import { formatCurrency } from '../utils/format';
import { petAnimal, sexLabels } from '../data/labels';

const priorityOrder: Record<NeedPriority, number> = {
  critical: 0,
  high: 1,
  medium: 2,
  low: 3,
};

const steps = [
  {
    title: 'Siga',
    text: 'Escolha um pet e receba as novidades dele no seu feed. Não custa nada.',
  },
  {
    title: 'Apoie',
    text: 'Vire Pawdrinho com um valor por mês. Dá para pausar ou cancelar quando quiser.',
  },
  {
    title: 'Confira',
    text: 'Veja as despesas publicadas e a evolução do pet, da chegada ao novo lar.',
  },
];

function FeaturedRecord({ pet, need }: { pet: Pet; need?: Need }) {
  return (
    <article className="overflow-hidden rounded-2xl bg-card text-ink">
      <PetPhoto className="h-56 w-full sm:h-64" eager pet={pet} />
      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-3xl">{pet.name}</h2>
          <TrustBadge level={pet.trustLevel} owner />
        </div>
        <p className="text-muted">
          {[
            petAnimal(pet),
            pet.sex === 'unknown' ? null : sexLabels[pet.sex].toLowerCase(),
            pet.estimatedAge,
          ]
            .filter(Boolean)
            .join(', ')}{' '}
          · {pet.city}, {pet.state}
        </p>
        {need ? (
          <div className="mt-4 border-t border-line pt-4">
            <p className="font-semibold">Precisa agora: {need.title}</p>
            <div className="mt-2 space-y-1.5">
              <ProgressBar
                label={`Arrecadado para ${need.title}`}
                total={need.estimatedAmount}
                value={need.collectedAmount}
              />
              <p className="text-sm text-muted tabular-nums">
                {formatCurrency(need.collectedAmount)} de{' '}
                {formatCurrency(need.estimatedAmount)}
              </p>
            </div>
          </div>
        ) : null}
        <Link className="btn btn-quiet mt-5 w-full" to={`/pets/${pet.slug}`}>
          Abrir a caderneta de {pet.name}
        </Link>
      </div>
    </article>
  );
}

export function HomePage() {
  const { organizations, pets, needs, petLetters } = usePetStore();
  const petById = new Map(pets.map((pet) => [pet.id, pet]));

  const openNeeds = needs
    .filter(
      (need) => need.status === 'open' || need.status === 'partially_funded',
    )
    .filter((need) => petById.has(need.petId))
    .sort((a, b) => priorityOrder[a.priority] - priorityOrder[b.priority]);
  const highlightedPets = [...pets]
    .filter(
      (pet) =>
        !pet.tutor && pet.status !== 'adopted' && pet.status !== 'memorial',
    )
    .sort(
      (a, b) => priorityOrder[a.urgencyLevel] - priorityOrder[b.urgencyLevel],
    )
    .slice(0, 6);
  const featuredNeed = openNeeds.at(0);
  const featuredPet = featuredNeed
    ? petById.get(featuredNeed.petId)
    : highlightedPets.at(0);
  const verifiedOrganizations = organizations
    .filter((organization) => organization.trustLevel === 'verified')
    .slice(0, 3);

  return (
    <>
      <title>PetGuardian: acompanhe e apoie animais resgatados</title>
      <section className="bg-care-deep text-white">
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 pt-8 pb-14 sm:px-6 lg:grid-cols-[1.15fr_1fr] lg:gap-16 lg:pt-14 lg:pb-20">
          <div>
            <h1 className="text-5xl font-bold sm:text-6xl lg:text-7xl">
              Cuide de um pet resgatado{' '}
              <span className="text-sun">até o novo lar.</span>
            </h1>
            <p className="mt-5 max-w-lg text-lg text-white/85">
              Siga a recuperação, apoie todo mês se puder e veja em que o
              dinheiro foi usado.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link className="btn btn-act min-h-13 text-lg" to="/pets">
                Conhecer os pets
              </Link>
              <Link
                className="btn min-h-13 border-white/45 text-lg hover:bg-white/12"
                to="/transparency"
              >
                Ver o uso do dinheiro
              </Link>
            </div>
          </div>
          {featuredPet ? (
            <FeaturedRecord need={featuredNeed} pet={featuredPet} />
          ) : null}
        </div>
      </section>

      <div className="page space-y-16 md:space-y-24">
        <section>
          <h2 className="text-3xl md:text-4xl">Como funciona</h2>
          <ol className="mt-6 grid gap-6 md:grid-cols-3 md:gap-8">
            {steps.map((step, index) => (
              <li key={step.title} className="border-t-4 border-care pt-4">
                <h3 className="text-2xl">
                  <span className="text-care">{index + 1}.</span> {step.title}
                </h3>
                <p className="mt-1 text-muted">{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        {highlightedPets.length ? (
          <section>
            <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
              <h2 className="text-3xl md:text-4xl">
                Quem está esperando companhia
              </h2>
              <Link className="link" to="/pets">
                Ver todos os pets
              </Link>
            </div>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {highlightedPets.map((pet) => (
                <PetCard key={pet.id} pet={pet} />
              ))}
            </div>
          </section>
        ) : null}

        {openNeeds.length ? (
          <section>
            <h2 className="mb-6 text-3xl md:text-4xl">O que falta para eles</h2>
            <div className="grid gap-5 lg:grid-cols-2">
              {openNeeds.slice(0, 4).map((need) => (
                <NeedCard
                  key={need.id}
                  need={need}
                  pet={petById.get(need.petId)}
                />
              ))}
            </div>
          </section>
        ) : null}

        {petLetters.length ? (
          <section>
            <h2 className="text-3xl md:text-4xl">Cartinhas</h2>
            <p className="mt-2 mb-6 max-w-xl text-muted">
              Quando algo importante acontece, como uma vacina ou uma adoção, o
              pet escreve para quem acompanha.
            </p>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {petLetters.slice(0, 3).map((letter) => (
                <LetterCard
                  key={letter.id}
                  letter={letter}
                  pet={petById.get(letter.petId)}
                />
              ))}
            </div>
          </section>
        ) : null}

        <section className="grid gap-8 lg:grid-cols-[1.4fr_1fr]">
          {verifiedOrganizations.length ? (
            <div>
              <h2 className="text-3xl md:text-4xl">
                ONGs que a equipe já verificou
              </h2>
              <ul className="mt-5 divide-y divide-line border-y border-line">
                {verifiedOrganizations.map((organization) => (
                  <li
                    key={organization.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-4"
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
            </div>
          ) : null}
          <div className="self-start rounded-2xl bg-sun p-6 text-care-deep sm:p-8">
            <h2 className="text-3xl">Você cuida de animais?</h2>
            <p className="mt-2">
              Cadastre sua ONG ou seu lar temporário, publique a rotina dos pets
              e receba apoio depois da verificação.
            </p>
            <Link
              className="btn mt-5 bg-care-deep text-white hover:bg-care"
              to="/register"
            >
              Cadastrar minha ONG ou lar
            </Link>
          </div>
        </section>
      </div>
    </>
  );
}
