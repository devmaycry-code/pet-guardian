import type { ReactNode } from 'react';

export const fieldClassName =
  'h-12 w-full rounded-2xl border border-brand-line px-4 outline-none focus:border-brand-sage';

export const textareaClassName =
  'min-h-28 w-full rounded-2xl border border-brand-line px-4 py-3 outline-none focus:border-brand-sage';

export function FormField({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-2">
      <span className="text-sm font-semibold text-brand-ink">{label}</span>
      {children}
    </label>
  );
}

export function FormError({ message }: { message: string | null }) {
  return message ? (
    <p className="rounded-[1.5rem] bg-rose-50 p-4 text-sm leading-6 text-rose-700" role="alert">
      {message}
    </p>
  ) : null;
}
