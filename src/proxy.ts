import { createServerClient } from '@supabase/ssr'
import { type NextRequest, NextResponse } from 'next/server'

/**
 * Routes that require nonce-based CSP because they stream dynamic
 * inline scripts.
 * Note: Avoid putting '/' here, as it will force a nonce on every page
 * and break Next.js HMR and Vercel Analytics.
 */
const DYNAMIC_PREFIXES = ['/checkout', '/admin', '/account', '/auth', '/api']

function isDynamicRoute(pathname: string): boolean {
  return DYNAMIC_PREFIXES.some(
    p => pathname === p || pathname.startsWith(`${p}/`)
  )
}

function buildCsp(opts: { nonce: string | null; isDev: boolean }): string {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL

  // If  have a nonce, use it. Otherwise,  MUST allow 'unsafe-inline'
  // so Next.js can hydrate React and connect to Supabase.
  const baseScriptSrc = opts.nonce
    ? `'self' 'nonce-${opts.nonce}'`
    : `'self' 'unsafe-inline'`

  const evalDirective = opts.isDev ? " 'unsafe-eval'" : ''

  //  MUST explicitly allow Vercel's script domains to execute code.
  const vercelScripts =
    'https://va.vercel-scripts.com https://*.vercel-scripts.com'
  const turnstileOrigins = 'https://challenges.cloudflare.com'

  return [
    `default-src 'self'`,
    // Inject Vercel domains into script-src
    `script-src ${baseScriptSrc}${evalDirective} ${vercelScripts} ${turnstileOrigins}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob: ${supabaseUrl} https://*.googleusercontent.com https://lh3.googleusercontent.com`,
    `font-src 'self'`,
    // connect-src still needs vitals for telemetry data transmission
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

  // Forward nonce to downstream pages via request headers when present
  // Standard Next.js convention uses 'x-nonce'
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
            request.cookies.set(name, value)
          )

          // Rebuild Cookie header string from request cookies so downstream routes receive them
          const cookieString = request.cookies
            .getAll()
            .map(c => `${c.name}=${c.value}`)
            .join('; ')
          requestHeaders.set('cookie', cookieString)

          response = NextResponse.next({
            request: { headers: requestHeaders },
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Refresh session - IMPORTANT: don't remove this
  const {
    data: { user },
  } = await supabase.auth.getUser()

  // Centralized high-performance /admin dynamic route guarding
  if (request.nextUrl.pathname.startsWith('/admin')) {
    if (!user) {
      return NextResponse.redirect(new URL('/auth', request.url))
    }

    let role =
      (user.app_metadata?.role as string | undefined) ||
      (user.user_metadata?.role as string | undefined)

    if (!role) {
      const { data: profile, error: profileError } = await supabase
        .from('profiles')
        .select('role')
        .eq('id', user.id)
        .single()

      if (profileError) {
        console.error(
          'Edge Middleware: Error fetching profiles role:',
          profileError.message
        )
      }
      role = (profile?.role as string | undefined) || 'customer'
    }

    if (role === 'customer') {
      return NextResponse.redirect(new URL('/account', request.url))
    }

    if (
      role === 'support' &&
      !request.nextUrl.pathname.startsWith('/admin/orders') &&
      !request.nextUrl.pathname.startsWith('/admin/customers') &&
      !request.nextUrl.pathname.startsWith('/admin/reviews')
    ) {
      return NextResponse.redirect(new URL('/admin/orders', request.url))
    }

    if (
      role === 'editor' &&
      !request.nextUrl.pathname.startsWith('/admin/products') &&
      !request.nextUrl.pathname.startsWith('/admin/listings') &&
      !request.nextUrl.pathname.startsWith('/admin/categories')
    ) {
      return NextResponse.redirect(new URL('/admin/products', request.url))
    }
  }

  applySecurityHeaders(response, buildCsp({ nonce, isDev }))

  return response
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for:
     * - _next/static (static files)
     * - _next/image (image optimization)
     * - favicon.ico (favicon)
     * - public files with extensions
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
}
