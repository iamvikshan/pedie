import type { Database } from "@app-types/supabase"
import { createBrowserClient } from "@supabase/ssr"
import { config } from "@/config"
import { sanitizeSessionCookie } from "./utils"

export function createClient() {
  const url = config.supabaseUrl
  const key = config.supabaseAnonKey

  return createBrowserClient<Database>(url, key, {
    cookies: {
      getAll() {
        if (typeof document === "undefined") return []
        const cookies = document.cookie.split("; ")
        return cookies.map(cookie => {
          const [name, ...valueParts] = cookie.split("=")
          const rawName = name ?? ""
          const rawValue = valueParts.join("=")
          try {
            return {
              name: decodeURIComponent(rawName),
              value: decodeURIComponent(rawValue),
            }
          } catch (error) {
            // INTENTIONAL: malformed cookie URI component falls back to raw string.
            console.warn("Failed to decode cookie component", { error })
            return {
              name: rawName,
              value: rawValue,
            }
          }
        })
      },
      setAll(cookiesToSet) {
        if (typeof document === "undefined") return
        for (const { name, value, options } of cookiesToSet) {
          const cleanValue = sanitizeSessionCookie(value)
          let cookieStr = `${encodeURIComponent(name)}=${encodeURIComponent(cleanValue)}`

          if (options.maxAge !== undefined) {
            cookieStr += `; Max-Age=${options.maxAge}`
          }
          if (options.expires) {
            const expiresStr =
              options.expires instanceof Date
                ? options.expires.toUTCString()
                : new Date(options.expires).toUTCString()
            cookieStr += `; Expires=${expiresStr}`
          }
          if (options.domain) cookieStr += `; Domain=${options.domain}`
          if (options.path) cookieStr += `; Path=${options.path}`
          if (options.secure) cookieStr += `; Secure`
          if (options.sameSite) cookieStr += `; SameSite=${options.sameSite}`

          document.cookie = cookieStr
        }
      },
    },
  })
}
