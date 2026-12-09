import type { Metadata } from 'next';
import { BreadcrumbJsonLd } from '@/components/public/breadcrumb-jsonld';
import Link from 'next/link';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { PageContainer } from '@/components/layout/page-container';
import { SectionHeading } from '@/components/layout/section-heading';
import { GlassCard } from '@/components/ui/glass-card';
import { ContactForm } from '@/components/public/contact-form';
import { createPublicClient } from '@/lib/supabase/public';
import type { Json } from '@/lib/supabase/database.types';

export const revalidate = 60;
export const metadata: Metadata = {
  title: 'Contact Hotelnearby',
  description: 'Get help with finding accommodation, listing a property or using Hotelnearby.',
  alternates: { canonical: '/contact' },
  openGraph: { title: 'Contact Hotelnearby', description: 'Questions about finding a stay or listing your property? Send us a message.', url: '/contact', type: 'website', images: [{ url: '/og?title=Contact%20Hotelnearby&description=Questions%20about%20finding%20a%20stay%20or%20listing%20your%20property?%20Send%20us%20a%20message.', width: 1200, height: 630, alt: 'Contact Hotelnearby' }] },
  twitter: { card: 'summary_large_image', title: 'Contact Hotelnearby', description: 'Questions about finding a stay or listing your property? Send us a message.', images: ['/og?title=Contact%20Hotelnearby&description=Questions%20about%20finding%20a%20stay%20or%20listing%20your%20property'] },
};

type ContactDetails = { phone?: string; whatsapp?: string; email?: string; address?: string };
function asObject(value: Json | undefined): Record<string, Json> { return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, Json> : {}; }
function asString(value: Json | undefined): string { return typeof value === 'string' ? value.trim() : ''; }

export default async function ContactPage() {
  const supabase = createPublicClient();
  const { data } = await supabase.rpc('public_site_settings');
  const settings = asObject(data as Json | undefined);
  const raw = asObject(settings.site_contact);
  const contact: ContactDetails = { phone: asString(raw.phone), whatsapp: asString(raw.whatsapp), email: asString(raw.email), address: asString(raw.address) };
  const visible = Object.values(contact).some(Boolean);
  return <> <BreadcrumbJsonLd items={[{ name: 'Home', path: '/' }, { name: 'Contact', path: '/contact' }]} /> <PageContainer className="py-14 sm:py-20">
    <div className="max-w-3xl"><p className="text-sm font-semibold text-lagoon">Contact</p><h1 className="mt-3 font-display text-4xl font-semibold tracking-tight text-ink sm:text-5xl">How can we help?</h1><p className="mt-5 text-lg leading-8 text-ink/65">Have a question about finding accommodation, listing your property or using Hotelnearby? Send us a message and our team will get back to you.</p></div>
    <div className="mt-10 grid gap-7 lg:grid-cols-[1.15fr_.85fr]">
      <GlassCard className="rounded-3xl p-6 sm:p-8"><h2 className="mb-6 font-display text-2xl font-semibold text-ink">Send us a message</h2><ContactForm/></GlassCard>
      <aside className="space-y-5"><div className="rounded-3xl bg-mist p-6 sm:p-7"><h2 className="font-display text-2xl font-semibold text-ink">Other ways to reach us</h2>{visible ? <div className="mt-6 space-y-5">{contact.phone && <div className="flex gap-3"><Phone className="mt-0.5 h-5 w-5 shrink-0 text-lagoon"/><div><p className="text-xs font-semibold uppercase tracking-wide text-ink/65">Phone</p><a href={`tel:${contact.phone}`} className="mt-1 block break-all text-sm font-medium text-ink hover:text-lagoon">{contact.phone}</a></div></div>}{contact.whatsapp && <div className="flex gap-3"><MessageCircle className="mt-0.5 h-5 w-5 shrink-0 text-lagoon"/><div><p className="text-xs font-semibold uppercase tracking-wide text-ink/65">WhatsApp</p><a href={`https://wa.me/${contact.whatsapp.replace(/\D/g, '')}`} target="_blank" rel="noopener noreferrer" className="mt-1 block text-sm font-medium text-ink hover:text-lagoon">Message us on WhatsApp</a></div></div>}{contact.email && <div className="flex gap-3"><Mail className="mt-0.5 h-5 w-5 shrink-0 text-lagoon"/><div><p className="text-xs font-semibold uppercase tracking-wide text-ink/65">Email</p><a href={`mailto:${contact.email}`} className="mt-1 block break-all text-sm font-medium text-ink hover:text-lagoon">{contact.email}</a></div></div>}{contact.address && <div className="flex gap-3"><MapPin className="mt-0.5 h-5 w-5 shrink-0 text-lagoon"/><div><p className="text-xs font-semibold uppercase tracking-wide text-ink/65">Address</p><p className="mt-1 text-sm leading-6 text-ink">{contact.address}</p></div></div>}</div> : <p className="mt-4 text-sm leading-6 text-ink/65">Our direct contact details will appear here when they have been added.</p>}</div>
      <div className="rounded-3xl border border-pine/10 bg-white p-6"><h2 className="font-display text-xl font-semibold text-ink">Looking for a quick answer?</h2><p className="mt-2 text-sm leading-6 text-ink/65">You may find what you need on our frequently asked questions section.</p><Link href="/#faq" className="mt-4 inline-flex text-sm font-semibold text-lagoon underline underline-offset-4">Visit the FAQ</Link></div>
    </aside></div>
  </PageContainer> </>;
}
