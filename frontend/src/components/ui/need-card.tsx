import { Link } from 'react-router-dom';
import type { Need, Pet } from '../../types/domain';
import { formatCurrency } from '../../utils/format';
import { needPriorityLabels, needStatusLabels } from '../../data/labels';
import { PetPhoto } from './pet-photo';
import { ProgressBar } from './progress-bar';

export function NeedCard({ need, pet }: { need: Need; pet?: Pet }) {
  const urgent = need.priority === 'high' || need.priority === 'critical';
  const missing = Math.max(0, need.estimatedAmount - need.collectedAmount);

  return (
    <article className="panel flex flex-col gap-4 sm:flex-row sm:gap-5">
      {pet ? (
        <Link className="shrink-0" to={`/pets/${pet.slug}`}>
          <PetPhoto className="h-36 w-full rounded-xl sm:size-28" pet={pet} />
        </Link>
      ) : null}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
          <h3 className="text-xl">
            {need.title}
            {pet ? (
              <>
                {' '}
                <Link
                  className="link font-sans text-base"
                  to={`/pets/${pet.slug}`}
                >
                  para {pet.name}
                </Link>
              </>
            ) : null}
          </h3>
          <span
            className={`chip ${urgent ? 'bg-act-soft text-act-strong' : 'bg-care-soft text-care-deep'}`}
          >
            {urgent
              ? `Prioridade ${needPriorityLabels[need.priority].toLowerCase()}`
              : needStatusLabels[need.status]}
          </span>
        </div>
        <p className="mt-1 text-muted">{need.description}</p>
        <div className="mt-4 space-y-2">
          <ProgressBar
            label={`Arrecadado para ${need.title}`}
            total={need.estimatedAmount}
            value={need.collectedAmount}
          />
          <p className="flex flex-wrap justify-between gap-x-4 text-sm tabular-nums">
            <span>
              <strong>{formatCurrency(need.collectedAmount)}</strong> de{' '}
              {formatCurrency(need.estimatedAmount)}
            </span>
            <span className="font-semibold text-care">
              {missing > 0
                ? `Faltam ${formatCurrency(missing)}`
                : 'Meta alcançada'}
            </span>
          </p>
        </div>
      </div>
    </article>
  );
}
