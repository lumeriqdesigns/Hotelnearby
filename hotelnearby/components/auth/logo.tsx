import Link from 'next/link';

export function Logo({ light = false, compact = false }: { light?: boolean; compact?: boolean }) {
  return (
    <Link href="/" aria-label="Hotelnearby home" className={`inline-flex items-center gap-2.5 ${light ? 'text-white' : 'text-ink'}`}>
      <svg width={compact ? 25 : 28} height={compact ? 25 : 28} viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12Z" fill="#E9B949" />
        <path d="M8.5 12.5v-3.8l3.5-2.4 3.5 2.4v3.8h-2.4v-2.2h-2.2v2.2H8.5Z" fill="#0E3B35" />
      </svg>
      <span className="font-display text-xl font-semibold tracking-tight">Hotelnearby</span>
    </Link>
  );
}
