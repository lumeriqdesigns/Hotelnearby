import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function EmptyState({ icon: Icon, title, message, action, onAction }: { icon: LucideIcon; title: string; message: string; action: string; onAction: () => void }) {
  return <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-pine/20 bg-white/70 px-6 py-12 text-center">
    <span className="mb-4 rounded-2xl bg-mist p-4 text-pine"><Icon className="h-7 w-7" aria-hidden="true" /></span>
    <h3 className="font-display text-xl font-semibold">{title}</h3><p className="mt-2 max-w-md text-sm leading-6 text-ink/65">{message}</p>
    <Button className="mt-5" onClick={onAction}>{action}</Button>
  </div>;
}
export function ErrorState({ title = 'Something went wrong', message, action, onAction }: { title?: string; message: string; action: string; onAction: () => void }) {
  return <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-6"><h3 className="font-display text-lg font-semibold text-red-950">{title}</h3><p className="mt-1 text-sm text-red-900/80">{message}</p><Button variant="secondary" className="mt-4" onClick={onAction}>{action}</Button></div>;
}
