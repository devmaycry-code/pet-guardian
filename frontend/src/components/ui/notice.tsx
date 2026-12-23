import type { ReactNode } from 'react';

const tones = {
  info: 'bg-trust-soft text-trust',
  success: 'bg-care-soft text-care-deep',
  warning: 'bg-act-soft text-act-strong',
  error: 'bg-danger-soft text-danger',
};

export function Notice({
  tone = 'info',
  children,
}: {
  tone?: keyof typeof tones;
  children: ReactNode;
}) {
  return (
    <p
      className={`rounded-xl px-4 py-3 font-medium ${tones[tone]}`}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      {children}
    </p>
  );
}
