import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL?.trim();
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim();
export const supabase = url && key ? createClient(url, key) : null;

export function database() {
  if (!supabase) {
    throw new Error(
      "Supabase is not configured. Add the project URL and publishable key to your environment.",
    );
  }
  return supabase;
}
