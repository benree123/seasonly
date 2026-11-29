import { createClient } from "@supabase/supabase-js";

// Server-only Supabase client with the SECRET key. It bypasses Row Level Security,
// so it's only used for things users must never do themselves (like recording payments).
// Never import this file into a "use client" component.
export function createAdminClient() {
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) throw new Error("SUPABASE_SECRET_KEY is missing from .env.local");
  return createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
