import { Link } from 'react-router-dom';
import { usePaymentsEnabled } from '../../context/runtime-store';
import type { Pet } from '../../types/domain';
import {
  helpLabels,
  needPriorityLabels,
  petAnimal,
  petStatusLabel,
} from '../../data/labels';
import { Icon } from './icons';
import { PetPhoto } from './pet-photo';

export function PetCard({ pet }: { pet: Pet }) {
  const paymentsEnabled = usePaymentsEnabled();
  const urgent = pet.urgencyLevel === 'high' || pet.urgencyLevel === 'critical';

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-card transition-colors focus-within:border-care hover:border-care">
      <div className="relative">
        <PetPhoto className="aspect-[4/3] w-full" pet={pet} />
        {pet.help ? (
          <span className="chip absolute top-3 left-3 bg-act text-white">
            {helpLabels[pet.help.type]}
          </span>
        ) : urgent ? (
          <span className="chip absolute top-3 left-3 bg-act text-white">
            Urgência {needPriorityLabels[pet.urgencyLevel].toLowerCase()}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col p-5">
        <h3 className="text-2xl">
          {/* The link covers the whole card without repeating the target to screen readers. */}
          <Link
            className="after:absolute after:inset-0 group-hover:text-care"
            to={`/pets/${pet.slug}`}
          >
            {pet.name}
          </Link>
        </h3>
        <p className="text-sm text-muted">
          {petAnimal(pet)} · {pet.estimatedAge} · {pet.city}, {pet.state}
        </p>
        <p className="mt-3 line-clamp-3 flex-1">{pet.summary}</p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3 text-sm">
          <span className="font-semibold text-care">{petStatusLabel(pet)}</span>
          <span className="flex items-center gap-3 text-muted tabular-nums">
            <span className="flex items-center gap-1" title="Pessoas seguindo">
              <Icon className="size-4" name="bookmark" />
              {pet.followerCount}
              <span className="sr-only">seguidores</span>
            </span>
            {pet.tutor || !paymentsEnabled ? null : (
              <span className="flex items-center gap-1" title="Pawdrinhos">
                <Icon className="size-4" name="heart" />
                {pet.sponsorCount}
                <span className="sr-only">Pawdrinhos</span>
              </span>
            )}
          </span>
        </div>
      </div>
    </article>
  );
}
