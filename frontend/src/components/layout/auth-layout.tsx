import type { ReactNode } from 'react';
import { Icon, type IconName } from '../ui/icons';

const reasons: { icon: IconName; text: string }[] = [
  { icon: 'bookmark', text: 'Siga pets e receba as novidades deles' },
  { icon: 'heart', text: 'Apoie com um valor por mês e cancele quando quiser' },
  { icon: 'receipt', text: 'Confira as despesas publicadas' },
];

export function AuthLayout({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="page">
      <title>{`${title} | PetGuardian`}</title>
      <div className="mx-auto grid max-w-4xl overflow-hidden rounded-2xl border border-line bg-card md:grid-cols-[1fr_1.15fr]">
        <div className="hidden bg-care-deep p-8 text-white md:block">
          <p className="font-display text-3xl font-semibold">
            Alguém está esperando por você.
          </p>
          <ul className="mt-8 space-y-5">
            {reasons.map((reason) => (
              <li key={reason.text} className="flex gap-3">
                <Icon className="size-6 text-sun" name={reason.icon} />
                {reason.text}
              </li>
            ))}
          </ul>
        </div>
        <div className="p-6 sm:p-10">
          <h1 className="mb-6 text-4xl">{title}</h1>
          {children}
        </div>
      </div>
    </div>
  );
}
