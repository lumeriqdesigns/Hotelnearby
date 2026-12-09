'use server';

import { revalidatePublicContent } from '@/lib/public/revalidate';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { requireAdmin } from '@/lib/admin/auth';
import { sanitisePostHtml } from '@/lib/posts/sanitize';
import { postSchema } from '@/lib/posts/schemas';
import { publicEnv } from '@/lib/env';

function value(fd: FormData, key: string) { const v=fd.get(key); return typeof v==='string'?v:''; }
function parse(fd: FormData) {
  const rawPublished=value(fd,'published_at');
  return postSchema.parse({type:value(fd,'type'),title:value(fd,'title'),slug:value(fd,'slug'),excerpt:value(fd,'excerpt'),body:value(fd,'body'),cover_image_url:value(fd,'cover_image_url')||null,cover_image_alt:value(fd,'cover_image_alt'),category_id:value(fd,'category_id')||null,location_id:value(fd,'location_id')||null,tags:value(fd,'tags').split(',').map(x=>x.trim()).filter(Boolean),is_featured:fd.get('is_featured')==='on',seo_title:value(fd,'seo_title'),seo_description:value(fd,'seo_description'),status:value(fd,'status'),published_at:rawPublished?new Date(rawPublished).toISOString():null});
}
function assertPostCover(url:string|null|undefined){const prefix=`${publicEnv.NEXT_PUBLIC_SUPABASE_URL.replace(/\/$/,'')}/storage/v1/object/public/post-covers/`;if(url&&!url.startsWith(prefix))throw new Error('Cover images must be uploaded to the post-covers bucket.');}
function refresh(slug?:string,type?:string){revalidatePublicContent('posts');for(const p of ['/admin/posts','/blog','/journal','/'])revalidatePath(p);if(slug&&type)revalidatePath(`/${type}/${slug}`);}
export async function savePost(fd:FormData){
  const {supabase,user}=await requireAdmin();
  const {data:author}=await supabase.from('profiles').select('full_name').eq('id',user.id).maybeSingle();
  const id=value(fd,'id'); const parsed=parse(fd); assertPostCover(parsed.cover_image_url); const body=sanitisePostHtml(parsed.body);
  const payload={...parsed,body,excerpt:parsed.excerpt||null,cover_image_url:parsed.cover_image_url||null,cover_image_alt:parsed.cover_image_alt||null,category_id:parsed.category_id||null,location_id:parsed.location_id||null,seo_title:parsed.seo_title||null,seo_description:parsed.seo_description||null,author_id:user.id,author_name:author?.full_name||'Hotelnearby Editorial',published_at:parsed.published_at||null};
  const {data,error}=id?await supabase.from('posts').update(payload).eq('id',id).select('id,slug,type').single():await supabase.from('posts').insert(payload).select('id,slug,type').single();
  if(error) throw new Error(error.code==='23505'?'That slug is already in use for this content type.':error.message);
  refresh(data.slug,data.type); if(!id) redirect(`/admin/posts/${data.id}`);
  return {ok:true,updatedAt:new Date().toISOString()};
}
export async function autosavePost(fd:FormData){
  const {supabase,user}=await requireAdmin(); const {data:author}=await supabase.from('profiles').select('full_name').eq('id',user.id).maybeSingle(); const id=value(fd,'id'); if(!id) return {ok:false};
  assertPostCover(value(fd,'cover_image_url')||null); const body=sanitisePostHtml(value(fd,'body'));
  const published=value(fd,'published_at');const {error}=await supabase.from('posts').update({title:value(fd,'title').slice(0,160)||'Untitled draft',slug:value(fd,'slug').toLowerCase().replace(/[^a-z0-9-]/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'').slice(0,180)||`draft-${id.slice(0,8)}`,excerpt:value(fd,'excerpt').slice(0,320),body,cover_image_url:value(fd,'cover_image_url')||null,cover_image_alt:value(fd,'cover_image_alt')||null,category_id:value(fd,'category_id')||null,location_id:value(fd,'location_id')||null,tags:value(fd,'tags').split(',').map(x=>x.trim()).filter(Boolean),is_featured:fd.get('is_featured')==='on',seo_title:value(fd,'seo_title').slice(0,70),seo_description:value(fd,'seo_description').slice(0,170),published_at:published?new Date(published).toISOString():null,author_id:user.id,author_name:author?.full_name||'Hotelnearby Editorial'}).eq('id',id).eq('status','draft');
  if(error) return {ok:false,error:error.message}; return {ok:true,updatedAt:new Date().toISOString()};
}
export async function createDraft(type:'blog'|'journal') { const {supabase,user}=await requireAdmin(); const slug=`untitled-${Date.now()}`; const {data,error}=await supabase.from('posts').insert({type,title:'Untitled draft',slug,body:'',status:'draft',author_id:user.id}).select('id').single(); if(error||!data)throw new Error(error?.message||'Could not create draft'); redirect(`/admin/posts/${data.id}`); }
export async function bulkUpdatePosts(fd:FormData){const {supabase}=await requireAdmin();const ids=fd.getAll('post_ids').filter((x):x is string=>typeof x==='string');const status=value(fd,'bulk_action');if(!ids.length||!['published','archived'].includes(status))return;const {error}=await supabase.from('posts').update({status:status as 'published'|'archived'}).in('id',ids);if(error)throw new Error(error.message);revalidatePublicContent('posts');refresh();}
