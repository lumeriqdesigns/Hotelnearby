import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export function GlassCard({ variant = 'on-light', className, ...props }: HTMLAttributes<HTMLDivElement> & { variant?: 'on-photo' | 'on-light' }) {
  return <div data-glass={variant === 'on-photo' ? 'photo' : 'light'} className={cn('rounded-2xl border backdrop-blur-xl', variant === 'on-photo' ? 'border-white/25 bg-pine/90 text-white shadow-[0_16px_48px_-24px_rgba(0,0,0,.55)]' : 'border-white/80 bg-white/65 text-ink shadow-[0_16px_44px_-28px_rgba(14,59,53,.28)]', className)} {...props} />;
}
