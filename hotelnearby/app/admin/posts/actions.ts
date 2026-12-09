'use server';

import { revalidatePublicContent } from '@/lib/public/revalidate';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin/auth';
import { sanitisePostHtml } from '@/lib/posts/sanitize';
import { postSchema } from '@/lib/posts/schemas';
import { publicEnv } from '@/lib/env';
import { z } from 'zod';

function value(fd: FormData, key: string) { const v=fd.get(key); return typeof v==='string'?v:''; }
function parse(fd: FormData) {
  const rawPublished=value(fd,'published_at');
  const publishedAt = rawPublished ? new Date(rawPublished) : null;
  if (publishedAt && !Number.isFinite(publishedAt.getTime())) throw new Error('Enter a valid publication date.');
  return postSchema.parse({type:value(fd,'type'),title:value(fd,'title'),slug:value(fd,'slug'),excerpt:value(fd,'excerpt'),body:value(fd,'body'),cover_image_url:value(fd,'cover_image_url')||null,cover_image_alt:value(fd,'cover_image_alt'),category_id:value(fd,'category_id')||null,location_id:value(fd,'location_id')||null,tags:value(fd,'tags').split(',').map(x=>x.trim()).filter(Boolean),is_featured:fd.get('is_featured')==='on',seo_title:value(fd,'seo_title'),seo_description:value(fd,'seo_description'),status:value(fd,'status'),published_at:publishedAt?publishedAt.toISOString():null});
}
function assertPostCover(url:string|null|undefined){const prefix=`${publicEnv.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/,'')}/storage/v1/object/public/post-covers/`;if(url&&!url.startsWith(prefix))throw new Error('Cover images must be uploaded to the post-covers bucket.');}
function refresh(slug?:string,type?:string){revalidatePublicContent('posts');for(const p of ['/admin/posts','/blog','/journal','/'])revalidatePath(p);if(slug&&type)revalidatePath(`/${type}/${slug}`);}
export async function savePost(fd:FormData){
  const {supabase,user}=await requireAdmin();
  const {data:author}=await supabase.from('profiles').select('full_name').eq('id',user.id).maybeSingle();
  const rawId=value(fd,'id'); const id=rawId ? z.string().uuid().parse(rawId) : ''; const parsed=parse(fd); assertPostCover(parsed.cover_image_url); const body=sanitisePostHtml(parsed.body);
  const payload={...parsed,body,excerpt:parsed.excerpt||null,cover_image_url:parsed.cover_image_url||null,cover_image_alt:parsed.cover_image_alt||null,category_id:parsed.category_id||null,location_id:parsed.location_id||null,seo_title:parsed.seo_title||null,seo_description:parsed.seo_description||null,author_id:user.id,author_name:author?.full_name||'Hotelnearby Editorial',published_at:parsed.published_at||null};
  const {data,error}=id?await supabase.from('posts').update(payload).eq('id',id).select('id,slug,type').single():await supabase.from('posts').insert(payload).select('id,slug,type').single();
  if(error) throw new Error(error.code==='23505'?'That slug is already in use for this content type.':error.message);
  refresh(data.slug,data.type); if(!id) redirect(`/admin/posts/${data.id}`);
  return {ok:true,updatedAt:new Date().toISOString()};
}
export async function autosavePost(fd:FormData){
  const {supabase,user}=await requireAdmin();
  const idResult=z.string().uuid().safeParse(value(fd,'id'));
  if(!idResult.success) return {ok:false,error:'Invalid draft identifier.'};
  const parsed = postSchema.safeParse({
    type:value(fd,'type'), title:value(fd,'title')||'Untitled draft', slug:value(fd,'slug')||`draft-${idResult.data.slice(0,8)}`,
    excerpt:value(fd,'excerpt'), body:value(fd,'body'), cover_image_url:value(fd,'cover_image_url')||null,
    cover_image_alt:value(fd,'cover_image_alt'), category_id:value(fd,'category_id')||null, location_id:value(fd,'location_id')||null,
    tags:value(fd,'tags').split(',').map(x=>x.trim()).filter(Boolean), is_featured:fd.get('is_featured')==='on',
    seo_title:value(fd,'seo_title'), seo_description:value(fd,'seo_description'), status:'draft',
    published_at:null,
  });
  if(!parsed.success) return {ok:false,error:'Please correct the draft fields before saving.'};
  assertPostCover(parsed.data.cover_image_url);
  const body=sanitisePostHtml(parsed.data.body);
  const {data:author}=await supabase.from('profiles').select('full_name').eq('id',user.id).maybeSingle();
  const {error}=await supabase.from('posts').update({...parsed.data,body,excerpt:parsed.data.excerpt||null,cover_image_url:parsed.data.cover_image_url||null,cover_image_alt:parsed.data.cover_image_alt||null,category_id:parsed.data.category_id||null,location_id:parsed.data.location_id||null,seo_title:parsed.data.seo_title||null,seo_description:parsed.data.seo_description||null,author_id:user.id,author_name:author?.full_name||'Hotelnearby Editorial'}).eq('id',idResult.data).eq('status','draft');
  if(error) return {ok:false,error:'Could not save this draft.'};
  return {ok:true,updatedAt:new Date().toISOString()};
}
export async function createDraft(type:'blog'|'journal') { const {supabase,user}=await requireAdmin(); const parsedType=z.enum(['blog','journal']).safeParse(type); if(!parsedType.success) throw new Error('Choose a valid content type.'); const slug=`untitled-${Date.now()}`; const {data,error}=await supabase.from('posts').insert({type:parsedType.data,title:'Untitled draft',slug,body:'',status:'draft',author_id:user.id}).select('id').single(); if(error||!data)throw new Error(error?.message||'Could not create draft'); redirect(`/admin/posts/${data.id}`); }
export async function bulkUpdatePosts(fd:FormData){const {supabase}=await requireAdmin();const parsed=z.object({ids:z.array(z.string().uuid()).min(1).max(100),status:z.enum(['published','archived'])}).safeParse({ids:fd.getAll('post_ids'),status:value(fd,'bulk_action')});if(!parsed.success)return;const {ids,status}=parsed.data;const {error}=await supabase.from('posts').update({status}).in('id',ids);if(error)throw new Error(error.message);revalidatePublicContent('posts');refresh();}
