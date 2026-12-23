import { Link } from 'react-router-dom';
import type { Fundraiser } from '../../types/domain';

/** Link to a fundraiser on another site. The app neither receives nor checks the money. */
export function FundraiserCard({
  fundraiser,
  petSlug,
}: {
  fundraiser: Fundraiser;
  petSlug?: string;
}) {
  return (
    <div className="mt-3 max-w-prose rounded-xl border border-line bg-card p-4">
      <a
        className="btn btn-act"
        href={fundraiser.url}
        rel="noopener noreferrer nofollow"
        target="_blank"
      >
        Abrir no {fundraiser.site}
        <span className="sr-only">(abre em nova aba)</span>
      </a>
      <p className="mt-3 text-sm text-muted">
        {fundraiser.publishedBy
          ? `Publicada por ${fundraiser.publishedBy}. `
          : ''}
        Vaquinha externa. O PetGuardian não recebe nem confere esse dinheiro.{' '}
        {petSlug ? (
          <Link className="link" to={`/reports?pet=${petSlug}`}>
            Denunciar
          </Link>
        ) : null}
      </p>
    </div>
  );
}
