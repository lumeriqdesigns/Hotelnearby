import { notFound } from 'next/navigation';
import { requireAdmin } from '@/lib/admin/auth';
import { AdminPage } from '../../components';
import { PostEditor } from '@/components/admin/posts/post-editor';
export const dynamic='force-dynamic';
export default async function EditPostPage({params}:{params:Promise<{id:string}>}){const {id}=await params;const {supabase}=await requireAdmin();const [{data:post},{data:categories},{data:towns}]=await Promise.all([supabase.from('posts').select('*').eq('id',id).maybeSingle(),supabase.from('categories').select('id,name').order('name'),supabase.from('locations').select('id,name').order('name')]);if(!post)notFound();return <AdminPage title="Edit post" description="Write, schedule and preview this story."><PostEditor post={post} categories={categories||[]} towns={towns||[]}/></AdminPage>}
