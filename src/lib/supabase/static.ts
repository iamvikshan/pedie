import { createClient } from "@supabase/supabase-js"
import type { Database } from "@app-types/supabase"
import { config } from "@/config"

export function createStaticClient() {
  return createClient<Database>(config.supabaseUrl, config.supabaseAnonKey)
}
