import type { Database } from "@app-types/supabase"
import { createServerClient } from "@supabase/ssr"
import type { NextRequest, NextResponse } from "next/server"
import { config } from "@/config"

/**
 * Supabase server client bound to a Next middleware request/response cookie
 * cycle. Reads request cookies and writes any refreshed session cookies onto the
 * provided response. This is the one sanctioned `@supabase/ssr` entry point for
 * the proxy (mirrors `@lib/supabase/server` for RSC/route handlers).
 */
export function createMiddlewareClient(
  request: NextRequest,
  response: NextResponse,
) {
  return createServerClient<Database>(
    config.supabaseUrl,
    config.supabaseAnonKey,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            response.cookies.set(name, value, options)
          })
        },
      },
    },
  )
}
