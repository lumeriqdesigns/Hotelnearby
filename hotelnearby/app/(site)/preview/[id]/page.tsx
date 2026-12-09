import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { requireAdmin } from '@/lib/admin/auth';
import { ArticleView } from '@/components/public/posts/article-view';
import { PageContainer } from '@/components/layout/page-container';
import { sanitisePostHtml } from '@/lib/posts/sanitize';
import { publicEnv } from '@/lib/env';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Article preview | Hotelnearby',robots:{index:false,follow:false}};
export default async function PostPreviewPage({params}:{params:Promise<{id:string}>}){
 const {id}=await params;const {supabase}=await requireAdmin();
 const {data:post}=await supabase.from('posts').select('*,categories(name,slug),locations(id,name,slug)').eq('id',id).maybeSingle();if(!post)notFound();
 let relatedQuery=supabase.from('posts').select('id,type,title,slug,excerpt,cover_image_url,published_at,categories(name,slug),locations(id,name,slug)').eq('type',post.type).eq('status','published').lte('published_at',new Date().toISOString()).neq('id',post.id).order('published_at',{ascending:false}).limit(3);
 if(post.location_id&&post.category_id)relatedQuery=relatedQuery.or(`location_id.eq.${post.location_id},category_id.eq.${post.category_id}`);else if(post.location_id)relatedQuery=relatedQuery.eq('location_id',post.location_id);else if(post.category_id)relatedQuery=relatedQuery.eq('category_id',post.category_id);
 const [{data:related},{data:hotels}]=await Promise.all([relatedQuery,post.location_id?supabase.from('listings').select('id,title,slug,cover_image_url,price_from_kobo,type').eq('location_id',post.location_id).eq('status','approved').eq('is_paused',false).order('is_featured',{ascending:false}).order('rank',{ascending:false}).limit(3):Promise.resolve({data:[]})]);
 return <PageContainer className="py-10 sm:py-14"><div className="mb-5 rounded-xl border border-saffron/40 bg-saffron/15 px-4 py-3 text-sm font-semibold text-ink">Preview only · This draft is not publicly accessible.</div><ArticleView post={{...post,body:sanitisePostHtml(post.body),author:{full_name:post.author_name}} as any} related={related as any} hotels={hotels||[]} shareUrl={`${publicEnv.NEXT_PUBLIC_SITE_URL.replace(/\/$/,'')}/${post.type}/${post.slug}`}/></PageContainer>
}
