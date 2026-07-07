import type { Database } from "@app-types/supabase"
import { createServerClient } from "@supabase/ssr"
import { cookies } from "next/headers"
import { processSupabaseCookies } from "./cookies"

export async function createClient() {
  const cookieStore = await cookies()
  const sessionId = cookieStore.get("store_session")?.value

  const headers: Record<string, string> = {}
  if (sessionId) {
    headers["x-store-session"] = sessionId
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

  if (!url || !key) {
    throw new Error("Missing Supabase configuration environment variables.")
  }

  return createServerClient<Database>(url, key, {
    global: { headers },
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          const { cookieUpdates, otherCookies } =
            processSupabaseCookies(cookiesToSet)

          cookieUpdates.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options)
          })

          otherCookies.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options)
          })
        } catch (error) {
          console.error("[Supabase setAll Error]:", error)
        }
      },
    },
  })
}
