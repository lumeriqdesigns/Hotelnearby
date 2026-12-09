import { requireAdmin } from '@/lib/admin/auth';
import { NextResponse } from 'next/server';
const csv=(v:unknown)=>`"${String(v??'').replace(/"/g,'""').replace(/^[=+@-]/,'\u0027$&')}"`;
export async function GET(){
  const {supabase}=await requireAdmin();
  const rows=[] as Array<{id:string;provider_id:string;subscription_id:string|null;paystack_reference:string;amount_kobo:number;currency:string;status:string;paid_at:string|null;created_at:string;paystack_transaction_id:number|null;flagged_reason:string|null}>;
  for(let page=0;page<100;page++){const {data,error}=await supabase.from('payments').select('id,provider_id,subscription_id,paystack_reference,amount_kobo,currency,status,paid_at,created_at,paystack_transaction_id,flagged_reason').order('created_at',{ascending:false}).range(page*1000,page*1000+999);if(error)return NextResponse.json({error:'Export failed.'},{status:500});rows.push(...(data??[]));if((data??[]).length<1000)break;}
  const body=[['Payment ID','Provider ID','Subscription ID','Reference','Amount kobo','Currency','Status','Paid at','Created at','Paystack transaction ID','Flagged reason'].map(csv).join(','),...rows.map(p=>[p.id,p.provider_id,p.subscription_id,p.paystack_reference,p.amount_kobo,p.currency,p.status,p.paid_at,p.created_at,p.paystack_transaction_id,p.flagged_reason].map(csv).join(','))].join('\r\n');
  return new NextResponse(body,{headers:{'content-type':'text/csv; charset=utf-8','content-disposition':'attachment; filename="hotelnearby-payments.csv"','cache-control':'no-store'}});
}
