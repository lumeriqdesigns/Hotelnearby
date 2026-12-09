import 'server-only';
import { createClient as createSupabaseClient } from '@supabase/supabase-js';
import { publicEnv } from '@/lib/env';
import type { Database } from '@/lib/supabase/database.types';
/** A stateless anon-key client for public routes. It deliberately ignores visitor auth cookies so provider/admin RLS cannot expose private listings. */
export function createPublicClient(){return createSupabaseClient<Database>(publicEnv.NEXT_PUBLIC_SUPABASE_URL,publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false}});}
