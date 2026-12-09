import Link from 'next/link';
import { createClient } from '@/lib/supabase/server';
import { Logo } from '@/components/auth/logo';
import { PageContainer } from '@/components/layout/page-container';
import type { Json } from '@/lib/supabase/database.types';

type ContactSettings = { phone?: string; whatsapp?: string; email?: string; address?: string };
type SocialSettings = Record<string, string>;
function objectValue(value: Json | undefined): Record<string, Json> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, Json> : {};
}
function stringValue(value: Json | undefined): string { return typeof value === 'string' ? value : ''; }

export async function SiteFooter() {
  let towns: string[] = [];
  let contact: ContactSettings = {};
  let social: SocialSettings = {};
  try {
    const supabase = await createClient();
    const [{ data: locations }, { data: settings }] = await Promise.all([
      supabase.from('locations').select('name').eq('is_active', true).order('sort_order').limit(3),
      supabase.rpc('public_site_settings'),
    ]);
    towns = (locations ?? []).map((location: { name: string }) => location.name);
    const root = objectValue(settings as Json | undefined);
    const rawContact = objectValue(root.site_contact);
    contact = { phone: stringValue(rawContact.phone), whatsapp: stringValue(rawContact.whatsapp), email: stringValue(rawContact.email), address: stringValue(rawContact.address) };
    const rawSocial = objectValue(root.social_links);
    social = Object.fromEntries(Object.entries(rawSocial).filter(([, value]) => typeof value === 'string' && value.length > 0).map(([key, value]) => [key, value as string]));
  } catch { /* The footer hides unavailable database-managed details. */ }
  const socialLinks = Object.entries(social).filter(([, url]) => /^https:\/\//i.test(url));
  return <footer className="mt-20 border-t border-pine/10 bg-[#E9F1EE] py-12 sm:py-16">
    <PageContainer>
      <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1.2fr]">
        <div><Logo /><p className="mt-4 max-w-xs text-sm leading-6 text-ink/65">A simpler way to find a comfortable place to stay close to where life takes you.</p></div>
        <div><h2 className="font-display text-base font-semibold">Explore</h2><ul className="mt-4 space-y-2.5 text-sm text-ink/70">{[['About','/about'],['Pricing','/pricing'],['Contact','/contact'],['Privacy','/privacy'],['Terms','/terms']].map(([label, href]) => <li key={href}><Link className="hover:text-pine hover:underline" href={href}>{label}</Link></li>)}</ul></div>
        <div><h2 className="font-display text-base font-semibold">Launch towns</h2>{towns.length ? <ul className="mt-4 space-y-2.5 text-sm text-ink/70">{towns.map((town) => <li key={town}>{town}</li>)}</ul> : <p className="mt-4 text-sm text-ink/65">Locations will appear here soon.</p>}</div>
        <div><h2 className="font-display text-base font-semibold">Get in touch</h2><ul className="mt-4 space-y-2.5 break-words text-sm text-ink/70">{contact.phone && <li><a href={`tel:${contact.phone}`} className="hover:text-pine">{contact.phone}</a></li>}{contact.whatsapp && <li><a href={`https://wa.me/${contact.whatsapp.replace(/\D/g, '')}`} className="hover:text-pine">WhatsApp</a></li>}{contact.email && <li><a href={`mailto:${contact.email}`} className="hover:text-pine">{contact.email}</a></li>}{contact.address && <li>{contact.address}</li>}{socialLinks.map(([name, url]) => <li key={name}><a href={url} target="_blank" rel="noreferrer" className="capitalize hover:text-pine">{name}</a></li>)}</ul></div>
      </div>
      <div className="mt-10 border-t border-pine/10 pt-5 text-xs text-ink/65">© {new Date().getFullYear()} Hotelnearby. Helping guests find local stays and connect directly with accommodation providers.</div>
    </PageContainer>
  </footer>;
}
