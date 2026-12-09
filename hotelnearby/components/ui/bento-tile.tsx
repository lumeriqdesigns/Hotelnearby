import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const sizes = { hero: 'rounded-3xl sm:col-span-4 lg:col-span-7 lg:row-span-2 min-h-[300px] lg:min-h-[420px]', wide: 'sm:col-span-6 lg:col-span-5 min-h-[190px]', tall: 'sm:col-span-2 sm:row-span-2 lg:col-span-3 min-h-[280px]', small: 'rounded-xl sm:col-span-3 lg:col-span-3 min-h-[160px]' };
export function BentoTile({ size = 'small', className, ...props }: HTMLAttributes<HTMLDivElement> & { size?: keyof typeof sizes }) {
  return <div className={cn('overflow-hidden rounded-2xl border border-pine/10 bg-white p-5 shadow-[0_10px_32px_-26px_rgba(14,59,53,.35)]', sizes[size], className)} {...props} />;
}
