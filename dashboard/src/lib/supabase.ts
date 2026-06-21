import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const anon = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

// ponytail: single shared client; null when env is unset so the UI can fall
// back to fixtures instead of crashing during a pre-backend demo.
export const supabase = url && anon ? createClient(url, anon) : null;

export const hasSupabase = !!supabase;
