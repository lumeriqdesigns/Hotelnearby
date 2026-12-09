'use server';

import 'server-only';
import { after } from 'next/server';
import { processOutbox } from '@/lib/email/process-outbox';
import { enquirySchema } from '@/lib/public/schemas';
import { headers } from 'next/headers';
import { createClient as createAnonClient } from '@supabase/supabase-js';
import { publicEnv } from '@/lib/env';
import { createAdminClient } from '@/lib/supabase/admin';
import { getClientIp, ipHash } from '@/lib/privacy';
import { rateLimit } from '@/lib/rate-limit';
import { RATE_LIMIT_POLICY } from '@/lib/security/rate-limit-policy';
import { fail, ok, type ActionResult } from '@/lib/result';

export async function sendEnquiry(input:unknown):Promise<ActionResult<{sent:true}>>{
 if(typeof input==='object'&&input!==null&&'website' in input&&typeof (input as {website?:unknown}).website==='string'&&(input as {website:string}).website.trim())return ok({sent:true});
 const parsed=enquirySchema.safeParse(input); if(!parsed.success)return fail('Please check the enquiry details and try again.',Object.fromEntries(parsed.error.issues.map(i=>[String(i.path[0]),i.message])));
 const v=parsed.data;
 const requestHeaders=await headers(); const ip=getClientIp(requestHeaders); if(!ip)return fail('We could not verify this request. Please try again later.');
 if(!(await rateLimit('enquiry',ipHash(ip),RATE_LIMIT_POLICY.enquiry.windowSeconds,RATE_LIMIT_POLICY.enquiry.max)))return fail('You have reached the enquiry limit. Please try again later.');
 const admin=createAdminClient(); const {data:listing}=await admin.from('listings').select('id,status,is_paused,provider_id').eq('id',v.listingId).maybeSingle();
 if(!listing||listing.status!=='approved'||listing.is_paused)return fail('This accommodation is not currently accepting enquiries.');
 const {data:access}=await admin.rpc('provider_has_active_access',{p_provider:listing.provider_id}); if(access!==true)return fail('This accommodation is not currently accepting enquiries.');
 const anon=createAnonClient(publicEnv.NEXT_PUBLIC_SUPABASE_URL,publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});
 const {error}=await anon.from('enquiries').insert({listing_id:v.listingId,provider_id:listing.provider_id,visitor_name:v.visitorName,visitor_phone:v.phone||null,visitor_email:v.email||null,message:v.message,check_in:v.checkIn||null,check_out:v.checkOut||null,guests:v.guests||null,consent:true});
 if(error)return fail(error.message.includes('contact_required')?'Please provide a phone number or email address.':'We could not send your enquiry. Please try again.');
 // The database trigger has already queued new_enquiry; do not insert a second row.
 // after() keeps Resend work outside the visitor-facing response.
 after(async () => { try { await processOutbox(10); } catch { /* The scheduled outbox sweep will retry. */ } });
 return ok({sent:true});
}
