import { redirect } from 'next/navigation';
import { OnboardingForm } from '@/components/provider/onboarding-form';
import { Badge } from '@/components/ui/badge';
import { createClient } from '@/lib/supabase/server';

export default async function ProviderProfilePage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const [{ data: provider }, { data: towns }] = await Promise.all([
    supabase.from('providers').select('*').eq('id', user.id).maybeSingle(),
    supabase.from('locations').select('id,name,state').eq('is_active', true).order('sort_order'),
  ]);
  if (!provider) redirect('/provider/onboarding');
  return <div className="mx-auto max-w-3xl space-y-6">
    <div><div className="flex flex-wrap items-center gap-3"><h1 className="font-display text-3xl font-semibold tracking-tight text-ink">Business profile</h1>{provider.is_verified && <Badge variant="success">Verified</Badge>}</div><p className="mt-2 text-sm text-ink/65">Keep your business information up to date for guests.</p></div>
    <div className="rounded-3xl border border-pine/10 bg-white p-5 sm:p-8"><OnboardingForm mode="edit" towns={towns ?? []} existingLogo={provider.logo_url} initial={{businessName: provider.business_name, description: provider.description ?? '', contactPhone: provider.contact_phone ?? '', whatsappNumber: provider.whatsapp_number ?? '', address: provider.address ?? '', locationId: provider.location_id ?? ''}} /></div>
  </div>;
}
