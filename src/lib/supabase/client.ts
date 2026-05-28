import type { Database } from '@app-types/database'
import { createBrowserClient } from '@supabase/ssr'
import { sanitizeSessionCookie } from './utils'

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name) {
          if (typeof document === 'undefined') return undefined
          const value = `; ${document.cookie}`
          const parts = value.split(`; ${name}=`)
          if (parts.length === 2) return parts.pop()?.split(';').shift()
          return undefined
        },
        set(name, value, options) {
          const cleanValue = sanitizeSessionCookie(value)

          let cookieStr = `${encodeURIComponent(name)}=${encodeURIComponent(cleanValue)}`

          if (options) {
            if (options.maxAge) cookieStr += `; Max-Age=${options.maxAge}`
            if (options.domain) cookieStr += `; Domain=${options.domain}`
            if (options.path) cookieStr += `; Path=${options.path}`
            if (options.secure) cookieStr += `; Secure`
            // Note: httpOnly cannot be set via document.cookie (browser security restriction)
            if (options.sameSite) cookieStr += `; SameSite=${options.sameSite}`
          }

          if (typeof document !== 'undefined') {
            document.cookie = cookieStr
          }
        },
        remove(name, options) {
          let cookieStr = `${encodeURIComponent(name)}=; Max-Age=0`
          if (options) {
            if (options.domain) cookieStr += `; Domain=${options.domain}`
            if (options.path) cookieStr += `; Path=${options.path}`
          }
          if (typeof document !== 'undefined') {
            document.cookie = cookieStr
          }
        },
      },
    }
  )
}
