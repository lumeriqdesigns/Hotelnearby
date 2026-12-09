'use client';

import Image from 'next/image';

import { useMemo, useRef, useState } from 'react';
import { MessageCircle, Send, RotateCw, Hotel } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { sendEnquiry } from '@/app/(site)/accommodations/[slug]/actions';

type ListingCard = { id: string; title: string; slug: string; town: string; type: string; price_from_naira: number | null; price_to_naira: number | null; amenities: string[]; cover_image_url: string | null };
type Message = { role: 'user' | 'assistant'; content: string; listings?: ListingCard[]; error?: boolean };
const starters = ['Cheap hotels in Ilorin', 'Hotels with generator in Offa', 'How do I list my hotel?'];
const money = (amount: number | null) => amount == null ? 'Contact for price' : `₦${amount.toLocaleString('en-NG')}`;

function EnquiryDialog({ listing, request, open, onOpenChange }: { listing: ListingCard | null; request: string; open: boolean; onOpenChange: (open: boolean) => void }) {
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  async function submit(form: FormData) {
    if (!listing) return;
    setBusy(true); setNotice('');
    const result = await sendEnquiry({ listingId: listing.id, visitorName: String(form.get('name') || ''), phone: String(form.get('phone') || ''), email: String(form.get('email') || ''), message: String(form.get('message') || ''), checkIn: String(form.get('checkIn') || ''), checkOut: String(form.get('checkOut') || ''), guests: form.get('guests') ? Number(form.get('guests')) : undefined, consent: form.get('consent') === 'on', website: String(form.get('website') || '') });
    setBusy(false);
    if (result.ok) setNotice('Your enquiry has been sent. The hotel will contact you. This is not a confirmed booking.');
    else setNotice(result.error || 'We could not send your enquiry. Please try again.');
  }
  return <Dialog open={open} onOpenChange={onOpenChange}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-t-3xl border-pine/15 bg-white p-5 sm:max-w-lg sm:rounded-3xl sm:p-7">
      <DialogTitle className="pr-8 font-display text-2xl text-ink">Contact {listing?.title ?? 'this hotel'}</DialogTitle>
      <DialogDescription>Send your question directly to the property. Confirm rates and availability with the hotel.</DialogDescription>
      {notice ? <div role="status" className="rounded-2xl bg-mist p-4 text-sm leading-6 text-pine">{notice}<button type="button" className="mt-3 block font-semibold underline" onClick={() => onOpenChange(false)}>Close</button></div> : <form action={submit} className="grid gap-3">
        <label className="text-sm">Your name<input required name="name" minLength={2} maxLength={100} className="mt-1 w-full rounded-xl border border-pine/15 px-3 py-2.5" /></label>
        <div className="grid gap-3 sm:grid-cols-2"><label className="text-sm">Phone<input name="phone" type="tel" maxLength={20} className="mt-1 w-full rounded-xl border border-pine/15 px-3 py-2.5" /></label><label className="text-sm">Email<input name="email" type="email" maxLength={254} className="mt-1 w-full rounded-xl border border-pine/15 px-3 py-2.5" /></label></div>
        <p className="-mt-2 text-xs text-ink/65">Provide at least a phone number or email address.</p>
        <label className="text-sm">Your message<textarea required name="message" minLength={5} maxLength={1000} defaultValue={request} rows={4} className="mt-1 w-full rounded-xl border border-pine/15 px-3 py-2.5" /></label>
        <div className="grid gap-3 sm:grid-cols-3"><label className="text-sm">Check-in<input name="checkIn" type="date" className="mt-1 w-full rounded-xl border border-pine/15 px-2 py-2.5" /></label><label className="text-sm">Check-out<input name="checkOut" type="date" className="mt-1 w-full rounded-xl border border-pine/15 px-2 py-2.5" /></label><label className="text-sm">Guests<input name="guests" type="number" min="1" max="50" className="mt-1 w-full rounded-xl border border-pine/15 px-2 py-2.5" /></label></div>
        <label className="hidden" aria-hidden="true">Website<input tabIndex={-1} autoComplete="off" name="website" /></label>
        <label className="flex items-start gap-2 text-xs leading-5 text-ink/65"><input required name="consent" type="checkbox" className="mt-1" />I agree that my details can be shared with this property to respond to my enquiry. See the <a href="/privacy" className="font-semibold text-lagoon underline">Privacy Policy</a>.</label>
        <button disabled={busy} className="rounded-xl bg-pine px-5 py-3 text-sm font-semibold text-white disabled:opacity-60">{busy ? 'Sending…' : 'Send enquiry'}</button>
      </form>}
    </DialogContent>
  </Dialog>;
}

export function HotelnearbyChat() {
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [typing, setTyping] = useState(false);
  const [retryText, setRetryText] = useState('');
  const [enquiryListing, setEnquiryListing] = useState<ListingCard | null>(null);
  const [enquiryOpen, setEnquiryOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const starterVisible = messages.length === 0;
  const lastRequest = useMemo(() => messages.filter((message) => message.role === 'user').at(-1)?.content ?? '', [messages]);

  async function ask(text: string, retry = false) {
    const clean = text.trim().slice(0, 500);
    if (!clean || typing) return;
    const next = retry ? messages.slice(0, -1) : [...messages, { role: 'user' as const, content: clean }];
    setMessages(next);
    setInput(''); setRetryText(''); setTyping(true);
    try {
      const response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: next.slice(-8).map(({ role, content }) => ({ role, content })) }) });
      const data = await response.json() as { ok?: boolean; text?: string; listings?: ListingCard[]; error?: string };
      if (!response.ok || !data.ok || !data.text) throw new Error(data.error || 'The assistant is temporarily unavailable.');
      const finalText = data.text;
      setMessages((current) => [...current, { role: 'assistant', content: '', listings: data.listings ?? [] }]);
      for (let i = 0; i < finalText.length; i += 8) {
        const partial = finalText.slice(0, i + 8);
        setMessages((current) => { const copy = [...current]; const last = copy[copy.length - 1]; if (last?.role === 'assistant') copy[copy.length - 1] = { ...last, content: partial }; return copy; });
        await new Promise((resolve) => setTimeout(resolve, 16));
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Please try again.';
      setRetryText(clean);
      setMessages((current) => [...current, { role: 'assistant', content: message, error: true }]);
    } finally {
      setTyping(false);
      requestAnimationFrame(() => scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' }));
    }
  }

  return <>
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild><button type="button" aria-label="Open Hotelnearby assistant" className="fixed bottom-5 right-5 z-40 flex h-14 items-center gap-2 rounded-full border border-white/30 bg-pine/90 px-5 text-sm font-semibold text-white shadow-xl shadow-pine/20 backdrop-blur-xl transition hover:-translate-y-0.5 hover:bg-pine focus:outline-none focus:ring-4 focus:ring-lagoon/30"><MessageCircle className="h-5 w-5"/><span>Ask Hotelnearby</span></button></DialogTrigger>
      <DialogContent className="fixed bottom-0 left-0 top-auto flex h-[min(82dvh,720px)] w-full max-w-none translate-x-0 translate-y-0 flex-col gap-0 overflow-hidden rounded-t-3xl border-pine/15 bg-[#F8FBF9]/95 p-0 shadow-2xl backdrop-blur-2xl sm:bottom-24 sm:left-auto sm:right-5 sm:top-auto sm:h-[min(680px,calc(100dvh-8rem))] sm:w-[410px] sm:translate-x-0 sm:translate-y-0 sm:rounded-3xl">
        <header className="shrink-0 border-b border-pine/10 bg-white/75 px-5 py-4 pr-14 backdrop-blur"><div className="flex items-center gap-3"><span className="grid h-10 w-10 place-items-center rounded-2xl bg-mist text-pine"><Hotel className="h-5 w-5"/></span><div><DialogTitle className="font-display text-lg font-semibold text-ink">Hotelnearby assistant</DialogTitle><p className="text-xs text-ink/65">Here to help you find a stay</p></div></div><DialogDescription className="mt-2 text-xs text-ink/65">Answers may contain mistakes. Check details with the hotel.</DialogDescription></header>
        <div ref={scrollRef} className="min-h-0 flex-1 space-y-4 overflow-y-auto px-4 py-4" aria-live="polite" aria-relevant="additions text">
          {starterVisible && <div className="pt-4"><p className="mb-3 text-center text-sm text-ink/65">What can I help you find?</p><div className="grid gap-2">{starters.map((starter) => <button key={starter} type="button" onClick={() => ask(starter)} className="rounded-2xl border border-pine/10 bg-white px-4 py-3 text-left text-sm font-medium text-ink shadow-sm transition hover:border-lagoon/40 hover:bg-mist/60">{starter}</button>)}</div></div>}
          {messages.map((message, index) => <div key={`${index}-${message.role}`} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}><div role={message.error ? 'alert' : undefined} className={`max-w-[90%] rounded-2xl px-4 py-3 text-sm leading-6 ${message.role === 'user' ? 'rounded-br-md bg-pine text-white' : message.error ? 'rounded-bl-md border border-red-200 bg-red-50 text-red-800' : 'rounded-bl-md border border-pine/10 bg-white text-ink shadow-sm'}`}><p className="whitespace-pre-wrap">{message.content}</p>
            {message.error && retryText && index === messages.length - 1 && <button type="button" onClick={() => ask(retryText, true)} className="mt-2 inline-flex items-center gap-2 font-semibold underline"><RotateCw className="h-3.5 w-3.5"/>Try again</button>}
            {message.listings?.map((listing) => <article key={listing.id} className="mt-3 overflow-hidden rounded-xl border border-pine/10 bg-white text-ink"><a href={`/accommodations/${listing.slug}`} className="block">{listing.cover_image_url ? <div className="relative h-28 w-full"><Image src={listing.cover_image_url} alt={`${listing.title} accommodation`} fill sizes="(max-width:640px) 80vw, 320px" className="object-cover"/></div> : <div className="grid h-20 place-items-center bg-mist text-pine"><Hotel className="h-7 w-7"/></div>}<div className="p-3"><p className="font-semibold leading-5">{listing.title}</p><p className="mt-1 text-xs capitalize text-ink/65">{listing.town} · {listing.type}</p><p className="mt-2 text-sm font-semibold text-pine">{money(listing.price_from_naira)}{listing.price_from_naira != null ? ' / night' : ''}{listing.price_to_naira != null && listing.price_to_naira !== listing.price_from_naira ? ` · up to ${money(listing.price_to_naira)}` : ''}</p></div></a><div className="px-3 pb-3"><button type="button" onClick={() => { setEnquiryListing(listing); setEnquiryOpen(true); }} className="w-full rounded-lg bg-pine px-3 py-2 text-xs font-semibold text-white">Contact this hotel</button></div></article>)}
          </div></div>)}
          {typing && <div className="flex items-center gap-2 text-xs text-ink/65"><span className="flex gap-1"><i className="h-1.5 w-1.5 animate-bounce rounded-full bg-lagoon"/><i className="h-1.5 w-1.5 animate-bounce rounded-full bg-lagoon [animation-delay:120ms]"/><i className="h-1.5 w-1.5 animate-bounce rounded-full bg-lagoon [animation-delay:240ms]"/></span>Hotelnearby is typing…</div>}
        </div>
        <form onSubmit={(event) => { event.preventDefault(); void ask(input); }} className="flex shrink-0 items-end gap-2 border-t border-pine/10 bg-white/85 p-3 backdrop-blur"><label className="sr-only" htmlFor="hotelnearby-chat-input">Your message</label><textarea id="hotelnearby-chat-input" value={input} onChange={(event) => setInput(event.target.value.slice(0, 500))} onKeyDown={(event) => { if (event.key === 'Enter' && !event.shiftKey) { event.preventDefault(); void ask(input); } }} rows={1} maxLength={500} placeholder="Ask about hotels or listing…" className="max-h-28 min-h-11 flex-1 resize-y rounded-2xl border border-pine/15 bg-mist/40 px-3 py-3 text-sm text-ink outline-none focus:border-lagoon"/><button type="submit" disabled={!input.trim() || typing} aria-label="Send message" className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-pine text-white disabled:opacity-40"><Send className="h-4 w-4"/></button></form>
      </DialogContent>
    </Dialog>
    <EnquiryDialog listing={enquiryListing} request={lastRequest ? `Hello, I found ${enquiryListing?.title} on Hotelnearby. ${lastRequest}` : `Hello, I would like to enquire about ${enquiryListing?.title}.`} open={enquiryOpen} onOpenChange={setEnquiryOpen}/>
  </>;
}
