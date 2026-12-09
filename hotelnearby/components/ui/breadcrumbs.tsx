import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
export function Breadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return <nav aria-label="Breadcrumb"><ol className="flex flex-wrap items-center gap-2 text-sm text-ink/65">{items.map((item, index) => <li key={`${item.label}-${index}`} className="inline-flex items-center gap-2">{index > 0 && <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />}{item.href && index !== items.length - 1 ? <Link href={item.href} className="hover:text-pine hover:underline">{item.label}</Link> : <span aria-current={index === items.length - 1 ? 'page' : undefined} className={index === items.length - 1 ? 'font-medium text-ink' : ''}>{item.label}</span>}</li>)}</ol></nav>;
}
