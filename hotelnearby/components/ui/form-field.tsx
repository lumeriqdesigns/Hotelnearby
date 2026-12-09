import type { ReactNode } from 'react';

export function FormField({ label, htmlFor, hint, error, required, children }: { label: string; htmlFor?: string; hint?: string; error?: string; required?: boolean; children: ReactNode }) {
  return <div className="grid gap-1.5">
    <label htmlFor={htmlFor} className="text-sm font-semibold text-ink">{label}{required && <span className="ml-1 text-red-600" aria-hidden="true">*</span>}{required && <span className="sr-only"> required</span>}</label>
    {children}
    {error ? <p className="text-sm text-red-700" role="alert">{error}</p> : hint ? <p className="text-sm text-ink/65">{hint}</p> : null}
  </div>;
}
