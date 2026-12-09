import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const variants = { success: 'bg-emerald-50 text-emerald-800 ring-emerald-700/15', warning: 'bg-amber-50 text-amber-900 ring-amber-700/15', danger: 'bg-red-50 text-red-800 ring-red-700/15', neutral: 'bg-slate-100 text-slate-700 ring-slate-700/10', info: 'bg-teal-50 text-teal-900 ring-teal-700/15', featured: 'bg-[#E9B949] text-[#0B1F1C] ring-[#B78C22]/30' };
export function Badge({ variant = 'neutral', className, ...props }: HTMLAttributes<HTMLSpanElement> & { variant?: keyof typeof variants }) {
  return <span className={cn('inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset', variants[variant], className)} {...props} />;
}
