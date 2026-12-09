'use client';

import Image from 'next/image';

import { useMemo, useState, useTransition } from 'react';
import { ArrowLeft, ArrowRight, Building2, CheckCircle2, ImagePlus, LoaderCircle, MapPin, UploadCloud } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { createClient } from '@/lib/supabase/client';
import { providerProfileSchema } from '@/lib/provider/schemas';
import { saveProviderProfile } from '@/app/provider/onboarding/actions';

type Town = { id: string; name: string; state: string };
type Values = { businessName: string; description: string; contactPhone: string; whatsappNumber: string; address: string; locationId: string };

async function compressWebp(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const maxSide = 1200;
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Your browser could not process this image.');
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  for (let quality = 0.86; quality >= 0.42; quality -= 0.08) {
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/webp', quality));
    if (blob && blob.size < 100 * 1024) return blob;
  }
  // Reduce dimensions once more before the final compression attempt.
  const smaller = document.createElement('canvas');
  smaller.width = Math.max(1, Math.round(canvas.width * 0.72));
  smaller.height = Math.max(1, Math.round(canvas.height * 0.72));
  smaller.getContext('2d')?.drawImage(canvas, 0, 0, smaller.width, smaller.height);
  const finalBlob = await new Promise<Blob | null>((resolve) => smaller.toBlob(resolve, 'image/webp', 0.42));
  if (!finalBlob || finalBlob.size >= 100 * 1024) throw new Error('Please choose a smaller image. The logo must be under 100 KB.');
  return finalBlob;
}

export function OnboardingForm({ towns, initial, existingLogo, mode = 'onboarding' }: { towns: Town[]; initial: Values; existingLogo?: string | null; mode?: 'onboarding' | 'edit' }) {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState<Values>(initial);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(existingLogo ?? null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, startTransition] = useTransition();
  const supabase = useMemo(() => createClient(), []);

  const set = (key: keyof Values, value: string) => setValues((current) => ({ ...current, [key]: value }));
  const validateStep = () => {
    const candidate = providerProfileSchema.safeParse({ ...values, logoPath: '' });
    const keys = step === 0 ? ['businessName', 'description'] : step === 1 ? ['contactPhone', 'whatsappNumber', 'address', 'locationId'] : [];
    const next: Record<string, string> = {};
    if (!candidate.success) candidate.error.issues.forEach((issue) => {
      const key = String(issue.path[0]);
      if (keys.includes(key) && !next[key]) next[key] = issue.message;
    });
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleFile = (selected: File | undefined) => {
    if (!selected) return;
    if (!selected.type.startsWith('image/')) { toast.error('Choose an image file.'); return; }
    setFile(selected);
    setPreview(URL.createObjectURL(selected));
  };

  const submit = () => {
    const candidate = providerProfileSchema.safeParse({ ...values, logoPath: '' });
    if (!candidate.success) {
      const next: Record<string, string> = {};
      candidate.error.issues.forEach((issue) => { next[String(issue.path[0])] = issue.message; });
      setErrors(next); setStep(next.businessName || next.description ? 0 : 1); return;
    }
    startTransition(async () => {
      let uploadedPath = '';
      try {
        if (file) {
          const { data: { user } } = await supabase.auth.getUser();
          if (!user) throw new Error('Your session has expired. Please sign in again.');
          const blob = await compressWebp(file);
          uploadedPath = `${user.id}/${crypto.randomUUID()}.webp`;
          const { error } = await supabase.storage.from('provider-logos').upload(uploadedPath, blob, { contentType: 'image/webp', upsert: false, cacheControl: '3600' });
          if (error) throw new Error(error.message);
        }
        const result = await saveProviderProfile({ ...values, logoPath: uploadedPath });
        if (!result.ok) {
          if (uploadedPath) await supabase.storage.from('provider-logos').remove([uploadedPath]);
          setErrors(result.fieldErrors ?? {});
          toast.error(result.error);
          return;
        }
        toast.success(mode === 'edit' ? 'Business profile updated.' : 'Business profile saved.');
        window.location.assign('/provider');
      } catch (error) {
        if (uploadedPath) await supabase.storage.from('provider-logos').remove([uploadedPath]);
        toast.error(error instanceof Error ? error.message : 'We could not save your profile.');
      }
    });
  };

  const titles = ['Your business', 'How guests can reach you', 'Add your logo'];
  return <div className="space-y-6">
    <div className="flex items-center gap-2" aria-label={`Step ${step + 1} of 3`}>
      {titles.map((title, index) => <div key={title} className="flex min-w-0 flex-1 items-center gap-2">
        <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-sm font-bold ${index <= step ? 'bg-pine text-white' : 'bg-pine/8 text-pine/50'}`}>{index < step ? <CheckCircle2 className="h-4 w-4" /> : index + 1}</span>
        <span className={`hidden truncate text-xs font-medium sm:block ${index === step ? 'text-pine' : 'text-ink/65'}`}>{title}</span>
        {index < 2 && <span className="h-px flex-1 bg-pine/10" />}
      </div>)}
    </div>

    {step === 0 && <section className="space-y-4">
      <div className="flex items-center gap-3"><span className="rounded-xl bg-mist p-3 text-pine"><Building2 className="h-5 w-5" /></span><div><h2 className="font-display text-xl font-semibold text-ink">Tell us about your business</h2><p className="text-sm text-ink/65">A short introduction helps guests understand what you offer.</p></div></div>
      <FormField label="Business name" htmlFor="businessName" required error={errors.businessName}><Input id="businessName" value={values.businessName} onChange={(e) => set('businessName', e.target.value)} maxLength={120} placeholder="e.g. Palmview Hotel" /></FormField>
      <FormField label="Short description" htmlFor="description" hint="Optional. Up to 2,000 characters." error={errors.description}><Textarea id="description" value={values.description} onChange={(e) => set('description', e.target.value)} maxLength={2000} rows={4} placeholder="Tell guests what makes your place comfortable and welcoming." /></FormField>
    </section>}

    {step === 1 && <section className="space-y-4">
      <div className="flex items-center gap-3"><span className="rounded-xl bg-mist p-3 text-pine"><MapPin className="h-5 w-5" /></span><div><h2 className="font-display text-xl font-semibold text-ink">Help guests reach you</h2><p className="text-sm text-ink/65">Use Nigerian mobile numbers. We store them in international format.</p></div></div>
      <FormField label="Contact phone" htmlFor="contactPhone" required hint="e.g. 0803 123 4567" error={errors.contactPhone}><Input id="contactPhone" value={values.contactPhone} onChange={(e) => set('contactPhone', e.target.value)} inputMode="tel" placeholder="0803 123 4567" /></FormField>
      <FormField label="WhatsApp number" htmlFor="whatsappNumber" hint="Leave blank to use your contact phone." error={errors.whatsappNumber}><Input id="whatsappNumber" value={values.whatsappNumber} onChange={(e) => set('whatsappNumber', e.target.value)} inputMode="tel" placeholder="0803 123 4567" /></FormField>
      <FormField label="Business address" htmlFor="address" required error={errors.address}><Input id="address" value={values.address} onChange={(e) => set('address', e.target.value)} placeholder="Street, area or landmark" /></FormField>
      <FormField label="Town" htmlFor="locationId" required error={errors.locationId}><select id="locationId" value={values.locationId} onChange={(e) => set('locationId', e.target.value)} className="h-11 w-full rounded-lg border border-pine/15 bg-white px-3 text-sm text-ink focus:outline-none focus:ring-2 focus:ring-lagoon"> <option value="">Choose a town</option>{towns.map((town) => <option key={town.id} value={town.id}>{town.name}, {town.state}</option>)}</select></FormField>
    </section>}

    {step === 2 && <section className="space-y-4">
      <div className="flex items-center gap-3"><span className="rounded-xl bg-mist p-3 text-pine"><ImagePlus className="h-5 w-5" /></span><div><h2 className="font-display text-xl font-semibold text-ink">Add a business logo</h2><p className="text-sm text-ink/65">Optional. We resize it to WebP under 100 KB.</p></div></div>
      <label className="flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-pine/25 bg-mist/60 p-7 text-center hover:bg-mist">
        {preview ? <Image src={preview} alt="Business logo preview" width={112} height={112} unoptimized className="h-28 w-28 rounded-2xl border border-pine/10 bg-white object-contain p-2" /> : <span className="rounded-xl bg-white p-4 text-pine"><UploadCloud className="h-7 w-7" /></span>}
        <span className="text-sm font-semibold text-pine">{file ? file.name : preview ? 'Choose a different logo' : 'Choose a logo image'}</span>
        <span className="text-xs text-ink/65">PNG, JPEG or WebP · maximum 100 KB after resizing</span>
        <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => handleFile(e.target.files?.[0])} />
      </label>
      <p className="text-xs leading-5 text-ink/65">You can skip this step and add a logo later from your business profile.</p>
    </section>}

    <div className="flex items-center justify-between border-t border-pine/10 pt-5">
      <Button variant="ghost" onClick={() => setStep((current) => Math.max(0, current - 1))} disabled={step === 0 || busy}><ArrowLeft className="h-4 w-4" /> Back</Button>
      {step < 2 ? <Button onClick={() => { if (validateStep()) setStep((current) => current + 1); }}>Continue <ArrowRight className="h-4 w-4" /></Button> : <Button onClick={submit} loading={busy}>{mode === 'edit' ? 'Save changes' : 'Finish setup'}</Button>}
    </div>
  </div>;
}
