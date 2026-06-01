import { createServerClient, type CookieOptions } from '@supabase/ssr'
import { type NextRequest, NextResponse } from 'next/server'
import { sanitizeSessionCookie } from './lib/supabase/utils'

const DYNAMIC_PREFIXES = ['/checkout', '/admin', '/account', '/auth', '/api']

function isDynamicRoute(pathname: string): boolean {
  return DYNAMIC_PREFIXES.some(
    p => pathname === p || pathname.startsWith(`${p}/`)
  )
}

function buildCsp(opts: { nonce: string | null; isDev: boolean }): string {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL

  const baseScriptSrc = opts.nonce
    ? `'self' 'nonce-${opts.nonce}'`
    : `'self' 'unsafe-inline'`

  const evalDirective = opts.isDev ? " 'unsafe-eval'" : ''
  const vercelScripts =
    'https://va.vercel-scripts.com https://*.vercel-scripts.com'
  const turnstileOrigins = 'https://challenges.cloudflare.com'

  return [
    `default-src 'self'`,
    `script-src ${baseScriptSrc}${evalDirective} ${vercelScripts} ${turnstileOrigins}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob: ${supabaseUrl}`,
    `font-src 'self'`,
    `connect-src 'self' https://*.supabase.co wss://*.supabase.co https://vitals.vercel-insights.com ${turnstileOrigins}`,
    `frame-src ${turnstileOrigins}`,
    `frame-ancestors 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
  ].join('; ')
}

function applySecurityHeaders(response: NextResponse, csp: string): void {
  response.headers.set('Content-Security-Policy', csp)
  response.headers.set('X-Content-Type-Options', 'nosniff')
  response.headers.set('X-Frame-Options', 'DENY')
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin')
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=()'
  )
  response.headers.set(
    'Strict-Transport-Security',
    'max-age=63072000; includeSubDomains; preload'
  )
}

export async function proxy(request: NextRequest) {
  const isDynamic = isDynamicRoute(request.nextUrl.pathname)
  const isDev = process.env.NODE_ENV === 'development'
  const nonce = isDynamic ? crypto.randomUUID() : null

  const requestHeaders = new Headers(request.headers)
  if (nonce) requestHeaders.set('x-nonce', nonce)

  let response = NextResponse.next({ request: { headers: requestHeaders } })

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          const authCookies = cookiesToSet.filter(c =>
            c.name.includes('-auth-token')
          )
          const otherCookies = cookiesToSet.filter(
            c => !c.name.includes('-auth-token')
          )

          const cookieUpdates: {
            name: string
            value: string
            options: CookieOptions
            remove?: boolean
          }[] = []

          // 1. Evaluate and Stitch Auth Cookies
          const validAuthCookies = authCookies.filter(c => c.value !== '')

          if (validAuthCookies.length > 1) {
            validAuthCookies.sort((a, b) => {
              const aMatch = a.name.match(/\.(\d+)$/)
              const bMatch = b.name.match(/\.(\d+)$/)
              const aIdx = aMatch ? parseInt(aMatch[1], 10) : 0
              const bIdx = bMatch ? parseInt(bMatch[1], 10) : 0
              return aIdx - bIdx
            })
            const fullValue = validAuthCookies.map(c => c.value).join('')
            const cleanValue = sanitizeSessionCookie(fullValue)
            const baseName = validAuthCookies[0].name.replace(/\.\d+$/, '')

            cookieUpdates.push({
              name: baseName,
              value: cleanValue,
              options: validAuthCookies[0].options,
            })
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
          } else if (validAuthCookies.length === 1) {
            const cleanValue = sanitizeSessionCookie(validAuthCookies[0].value)
            const baseName = validAuthCookies[0].name.replace(/\.\d+$/, '')

            cookieUpdates.push({
              name: baseName,
              value: cleanValue,
              options: validAuthCookies[0].options,
            })

            if (validAuthCookies[0].name !== baseName) {
              cookieUpdates.push({
                name: validAuthCookies[0].name,
                value: '',
                options: { ...validAuthCookies[0].options, maxAge: 0 },
                remove: true,
              })
            }
          } else {
            authCookies.forEach(c => {
              cookieUpdates.push({
                name: c.name,
                value: '',
                options: { ...c.options, maxAge: 0 },
                remove: true,
              })
            })
          }

          otherCookies.forEach(c =>
            cookieUpdates.push({
              name: c.name,
              value: c.value,
              options: c.options,
            })
          )

          // 2. Apply to Request (so downstream server components have the right context)
          cookieUpdates.forEach(({ name, value, remove }) => {
            if (remove) {
              request.cookies.delete(name)
            } else {
              request.cookies.set(name, value)
            }
          })

          const cookieString = request.cookies
            .getAll()
            .map(c => `${c.name}=${c.value}`)
            .join('; ')
          requestHeaders.set('cookie', cookieString)

          // 3. Re-instantiate the response with updated headers
          response = NextResponse.next({
            request: { headers: requestHeaders },
          })

          // 4. Apply to Response (so the browser receives the correct headers)
          cookieUpdates.forEach(({ name, value, options }) => {
            response.cookies.set({ name, value, ...options })
          })
        },
      },
    }
  )

  await supabase.auth.getUser()

  applySecurityHeaders(response, buildCsp({ nonce, isDev }))

  return response
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
