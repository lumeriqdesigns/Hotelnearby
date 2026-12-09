export function PriceTag({ amountKobo, from = false, perNight = false, className }: { amountKobo: number; from?: boolean; perNight?: boolean; className?: string }) {
  const amount = new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(amountKobo / 100);
  return <span className={className}>{from && <span className="mr-1 text-sm font-normal text-ink/65">From</span>}<strong className="font-display text-xl font-semibold">{amount}</strong>{perNight && <span className="ml-1 text-sm font-normal text-ink/65">per night</span>}</span>;
}
