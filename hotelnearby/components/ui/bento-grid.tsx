import type { HTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export function BentoGrid({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn('grid grid-cols-1 gap-3 sm:grid-cols-6 lg:grid-cols-12 lg:gap-4', className)} {...props} />;
}
