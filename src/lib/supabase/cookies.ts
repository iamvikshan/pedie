import type { CookieOptions } from '@supabase/ssr'
import { sanitizeSessionCookie } from './utils'

export type CookieItem = {
  name: string
  value: string
  options: CookieOptions
}

export type ProcessedCookieUpdate = {
  name: string
  value: string
  options: CookieOptions
  remove?: boolean
}

export function processSupabaseCookies(cookiesToSet: CookieItem[]): {
  cookieUpdates: ProcessedCookieUpdate[]
  otherCookies: CookieItem[]
} {
  const authCookies = cookiesToSet.filter(c => c.name.includes('-auth-token'))
  const otherCookies = cookiesToSet.filter(c => !c.name.includes('-auth-token'))

  const validAuthCookies = authCookies.filter(c => c.value !== '')
  const cookieUpdates: ProcessedCookieUpdate[] = []

  if (validAuthCookies.length > 1) {
    // 1. Stitch chunks together
    validAuthCookies.sort((a, b) => {
      const aMatch = /\.(\d+)$/.exec(a.name)
      const bMatch = /\.(\d+)$/.exec(b.name)
      const aIdx = aMatch?.[1] ? parseInt(aMatch[1], 10) : 0
      const bIdx = bMatch?.[1] ? parseInt(bMatch[1], 10) : 0
      return aIdx - bIdx
    })
    const fullValue = validAuthCookies.map(c => c.value).join('')

    // 2. Sanitize
    const cleanValue = sanitizeSessionCookie(fullValue)
    const firstCookie = validAuthCookies[0]
    if (firstCookie) {
      const baseName = firstCookie.name.replace(/\.\d+$/, '')

      // 3. Save the single optimal cookie
      cookieUpdates.push({
        name: baseName,
        value: cleanValue,
        options: firstCookie.options,
      })

      // 4. Force browser to delete the chunked remnants
      validAuthCookies.forEach(c => {
        if (c.name !== baseName) {
          cookieUpdates.push({
            name: c.name,
            value: '',
            options: { ...c.options, maxAge: 0 },
            remove: true,
          })
        }
      })
    }
  } else if (validAuthCookies.length === 1) {
    const firstCookie = validAuthCookies[0]
    if (firstCookie) {
      const cleanValue = sanitizeSessionCookie(firstCookie.value)
      const baseName = firstCookie.name.replace(/\.\d+$/, '')

      cookieUpdates.push({
        name: baseName,
        value: cleanValue,
        options: firstCookie.options,
      })

      if (firstCookie.name !== baseName) {
        cookieUpdates.push({
          name: firstCookie.name,
          value: '',
          options: { ...firstCookie.options, maxAge: 0 },
          remove: true,
        })
      }
    }
  } else {
    // If there are no valid auth cookies, delete all
    authCookies.forEach(c => {
      cookieUpdates.push({
        name: c.name,
        value: '',
        options: { ...c.options, maxAge: 0 },
        remove: true,
      })
    })
  }

  return { cookieUpdates, otherCookies }
}
