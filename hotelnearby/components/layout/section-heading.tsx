import type { ReactNode } from 'react';
export function SectionHeading({ title, description, action, eyebrow }: { title: string; description?: string; action?: ReactNode; eyebrow?: string }) {
  return <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div className="max-w-2xl">{eyebrow && <p className="mb-2 text-sm font-semibold text-lagoon">{eyebrow}</p>}<h2 className="font-display text-2xl font-semibold tracking-tight text-ink sm:text-3xl">{title}</h2>{description && <p className="mt-2 text-base leading-7 text-ink/65">{description}</p>}</div>{action}</div>;
}
