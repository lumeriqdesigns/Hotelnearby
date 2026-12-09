import { redirect } from 'next/navigation';
import { OnboardingForm } from '@/components/provider/onboarding-form';
import { createClient } from '@/lib/supabase/server';

export default async function ProviderOnboardingPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  const [{ data: provider }, { data: profile }, { data: towns }] = await Promise.all([
    supabase.from('providers').select('id').eq('id', user.id).maybeSingle(),
    supabase.from('profiles').select('full_name,phone').eq('id', user.id).maybeSingle(),
    supabase.from('locations').select('id,name,state').eq('is_active', true).order('sort_order'),
  ]);
  if (provider) redirect('/provider');
  const metadata = user.user_metadata ?? {};
  return <div className="mx-auto flex min-h-dvh max-w-3xl items-center px-4 py-8 sm:px-6">
    <div className="w-full rounded-3xl border border-pine/10 bg-white p-5 shadow-[0_20px_60px_rgba(11,31,28,0.06)] sm:p-8">
      <div className="mb-7"><p className="text-sm font-semibold text-lagoon">Welcome to Hotelnearby</p><h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink">Set up your business profile</h1><p className="mt-2 max-w-xl text-sm leading-6 text-ink/65">A few details help guests recognise your property and contact you. You can update these details any time.</p></div>
      <OnboardingForm towns={towns ?? []} initial={{
        businessName: typeof metadata.business_name === 'string' ? metadata.business_name : '',
        description: '',
        contactPhone: profile?.phone ?? (typeof metadata.phone === 'string' ? metadata.phone : ''),
        whatsappNumber: '', address: '', locationId: '',
      }} />
    </div>
  </div>;
}
