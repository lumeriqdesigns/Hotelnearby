import { requireAdmin } from '@/lib/admin/auth';
import { NextResponse } from 'next/server';
const csv=(v:unknown)=>`"${String(v??'').replace(/"/g,'""').replace(/^[=+@-]/,'\u0027$&')}"`;
export async function GET(){
  const {supabase}=await requireAdmin();
  const profiles=[] as Array<{id:string;email:string;full_name:string|null;phone:string|null;status:string;created_at:string}>;
  for(let page=0;page<100;page++){const {data,error}=await supabase.from('profiles').select('id,email,full_name,phone,status,created_at').eq('role','provider').order('created_at',{ascending:false}).range(page*1000,page*1000+999);if(error)return NextResponse.json({error:'Export failed.'},{status:500});profiles.push(...(data??[]));if((data??[]).length<1000)break;}
  const ids=profiles.map(x=>x.id);const [{data:businesses},{data:towns}]=await Promise.all([supabase.from('providers').select('id,business_name,is_verified').in('id',ids.length?ids:['00000000-0000-0000-0000-000000000000']),supabase.from('locations').select('id,name')]);
  const listingRows=[] as Array<{provider_id:string;location_id:string}>;
  for(let page=0;page<100;page++){const {data,error}=await supabase.from('listings').select('provider_id,location_id').in('provider_id',ids.length?ids:['00000000-0000-0000-0000-000000000000']).range(page*1000,page*1000+999);if(error)return NextResponse.json({error:'Export failed.'},{status:500});listingRows.push(...(data??[]));if((data??[]).length<1000)break;}
  const map=new Map((businesses??[]).map(x=>[x.id,x]));
  const body=[['Name','Email','Phone','Business','Town','Verified','Status','Joined'].map(csv).join(','),...profiles.map(p=>{const b=map.get(p.id);const townNames=listingRows.filter(l=>l.provider_id===p.id).map(l=>towns?.find(t=>t.id===l.location_id)?.name).filter(Boolean).filter((v,i,a)=>a.indexOf(v)===i).join('; ');return [p.full_name,p.email,p.phone,b?.business_name,townNames,b?.is_verified?'yes':'no',p.status,p.created_at].map(csv).join(',')})].join('\r\n');
  return new NextResponse(body,{headers:{'content-type':'text/csv; charset=utf-8','content-disposition':'attachment; filename="hotelnearby-providers.csv"','cache-control':'no-store'}});
}
