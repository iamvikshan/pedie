import type { Database } from '@app-types/database'
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import { sanitizeSessionCookie } from './utils'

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
            const authCookies = cookiesToSet.filter(c =>
              c.name.includes('-auth-token')
            )
            const otherCookies = cookiesToSet.filter(
              c => !c.name.includes('-auth-token')
            )

            const validAuthCookies = authCookies.filter(c => c.value !== '')

            if (validAuthCookies.length > 1) {
              // 1. Stitch chunks together
              validAuthCookies.sort((a, b) => {
                const aMatch = a.name.match(/\.(\d+)$/)
                const bMatch = b.name.match(/\.(\d+)$/)
                const aIdx = aMatch ? parseInt(aMatch[1], 10) : 0
                const bIdx = bMatch ? parseInt(bMatch[1], 10) : 0
                return aIdx - bIdx
              })
              const fullValue = validAuthCookies.map(c => c.value).join('')

              // 2. Sanitize
              const cleanValue = sanitizeSessionCookie(fullValue)
              const baseName = validAuthCookies[0].name.replace(/\.\d+$/, '')

              // 3. Save the single optimal cookie
              cookieStore.set(baseName, cleanValue, validAuthCookies[0].options)

              // 4. Force browser to delete the chunked remnants
              validAuthCookies.forEach(c => {
                if (c.name !== baseName) {
                  cookieStore.set({
                    name: c.name,
                    value: '',
                    ...c.options,
                    maxAge: 0,
                  })
                }
              })
            } else if (validAuthCookies.length === 1) {
              const cleanValue = sanitizeSessionCookie(
                validAuthCookies[0].value
              )
              const baseName = validAuthCookies[0].name.replace(/\.\d+$/, '')

              cookieStore.set(baseName, cleanValue, validAuthCookies[0].options)

              if (validAuthCookies[0].name !== baseName) {
                cookieStore.set({
                  name: validAuthCookies[0].name,
                  value: '',
                  ...validAuthCookies[0].options,
                  maxAge: 0,
                })
              }
            } else {
              // If there are no valid auth cookies, delete all
              authCookies.forEach(c => {
                cookieStore.set({
                  name: c.name,
                  value: '',
                  ...c.options,
                  maxAge: 0,
                })
              })
            }

            // Write non-auth cookies normally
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
