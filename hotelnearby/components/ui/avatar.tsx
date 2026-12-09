import Image from 'next/image';
import { cn } from '@/lib/utils';
export function Avatar({ src, name, size = 'md' }: { src?: string | null; name: string; size?: 'sm' | 'md' | 'lg' }) {
  const dimensions = { sm: 'h-8 w-8 text-xs', md: 'h-10 w-10 text-sm', lg: 'h-14 w-14 text-lg' };
  return <span className={cn('relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-mist font-semibold text-pine', dimensions[size])}>
    {src ? <Image src={src} alt={name} fill sizes="56px" className="object-cover" /> : name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join('')}
  </span>;
}
