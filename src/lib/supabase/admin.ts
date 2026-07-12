import type { Database } from "@app-types/supabase"
import { createClient as createSupabaseClient } from "@supabase/supabase-js"
import { config } from "@/config"

export function createAdminClient() {
  const supabaseUrl = config.supabaseUrl
  const serviceRoleKey = process.env.SUPABASE_SECRET_KEY

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY")
  }

  return createSupabaseClient<Database>(supabaseUrl, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}
