import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { publicEnv } from "@/lib/env";
import type { Database } from "@/types/database";

let publicClient: SupabaseClient<Database> | null = null;

// Cookie-less anon client for public catalogue reads. Safe inside 'use cache' (no request
// data); RLS applies as `anon`, so only published / active rows come back.
export function createPublicClient() {
  publicClient ??= createClient<Database>(
    publicEnv.NEXT_PUBLIC_SUPABASE_URL,
    publicEnv.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );
  return publicClient;
}
