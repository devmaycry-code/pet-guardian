import type { ReactNode } from 'react';
import { useRuntimeStore } from '../../context/runtime-store';
import { PageHeader } from './page-header';

/** Long text for reading, such as the terms and the privacy policy. */
export function TextPage({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <article className="page max-w-3xl">
      <PageHeader description={`Atualizado em ${updated}.`} title={title} />
      <div className="space-y-4 [&_h2]:mt-10 [&_h2]:text-2xl [&_li]:mt-2 [&_ul]:list-disc [&_ul]:pl-6">
        {children}
      </div>
    </article>
  );
}

/** Who answers for the site, set in the API because each installation has its own. */
export function LegalContact() {
  const { responsible, email } = useRuntimeStore((state) => state.legal);

  return (
    <p className="wrap-anywhere">
      Responsável: <strong>{responsible ?? 'ainda não informado'}</strong>.
      Contato:{' '}
      {email ? (
        <a className="link" href={`mailto:${email}`}>
          {email}
        </a>
      ) : (
        <strong>ainda não informado</strong>
      )}
      .
    </p>
  );
}
