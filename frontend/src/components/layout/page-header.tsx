import type { ReactNode } from 'react';

export function PageHeader({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <header className="mb-8 flex flex-col gap-5 md:mb-10 md:flex-row md:items-end md:justify-between">
      <title>{`${title} | PetGuardian`}</title>
      <div className="max-w-2xl">
        <h1 className="text-4xl md:text-5xl">{title}</h1>
        {description ? (
          <p className="mt-3 text-lg text-muted">{description}</p>
        ) : null}
      </div>
      {children}
    </header>
  );
}
