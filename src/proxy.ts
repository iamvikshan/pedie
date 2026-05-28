import { createServerClient } from '@supabase/ssr'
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
    `img-src 'self' data: blob: ${supabaseUrl} https://*.googleusercontent.com https://lh3.googleusercontent.com`,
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
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, sanitizeSessionCookie(value))
          )

          const cookieString = request.cookies
            .getAll()
            .map(c => `${c.name}=${c.value}`)
            .join('; ')
          requestHeaders.set('cookie', cookieString)

          response = NextResponse.next({
            request: { headers: requestHeaders },
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, sanitizeSessionCookie(value), options)
          )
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
