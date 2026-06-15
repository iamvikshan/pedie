import type { Database } from '@app-types/database'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { processSupabaseCookies } from './cookies'

export async function createClient() {
  const cookieStore = await cookies()

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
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
            console.error('[Supabase setAll Error]:', error)
          }
        },
      },
    }
  )
}
