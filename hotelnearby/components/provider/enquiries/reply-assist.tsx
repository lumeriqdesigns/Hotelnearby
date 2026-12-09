'use client';
import { useState } from 'react';
import { AIAssist } from '@/components/ai/AIAssist';
export function EnquiryReplyAssist({ enquiry, listing }: { enquiry: { guest: string; message: string; checkIn: string | null; checkOut: string | null; guests: number | null }; listing: string }) {
 const [reply, setReply] = useState('');
 const content = JSON.stringify({ guestName: enquiry.guest, listing, enquiry: enquiry.message, checkIn: enquiry.checkIn, checkOut: enquiry.checkOut, guests: enquiry.guests });
 return <div className="rounded-xl border border-lagoon/20 bg-mist/50 p-3"><p className="mb-2 text-xs font-semibold text-pine">Draft a reply to this enquiry</p><AIAssist feature="provider_enquiry_reply" label="Write reply with AI" content={content} onAccept={setReply}/>{reply&&<textarea aria-label="Edit AI reply before sending" value={reply} onChange={e=>setReply(e.target.value)} rows={5} className="mt-3 w-full rounded-lg border border-pine/15 bg-white p-3 text-sm leading-6"/>}<p className="mt-2 text-[11px] text-ink/65">Check the reply and fill in [YOUR PRICE] and [AVAILABLE DATES] before sending. AI does not send messages.</p></div>;
}
