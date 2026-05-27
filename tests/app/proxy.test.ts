import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { readFileSync } from 'fs'

// Mock @supabase/ssr so proxy() can run without network.
let mockUser: {
  id: string
  app_metadata?: { role?: string }
  user_metadata?: { role?: string }
} | null = null

mock.module('@supabase/ssr', () => ({
  createServerClient: () => ({
    auth: {
      getUser: async () => ({ data: { user: mockUser }, error: null }),
    },
  }),
}))

// Import AFTER the mock is registered.
const { config, proxy } = await import('@/proxy')

describe('proxy module', () => {
  test('exports proxy function', () => {
    expect(typeof proxy).toBe('function')
  })

  test('exports config with matcher', () => {
    expect(config).toBeDefined()
    expect(Array.isArray(config.matcher)).toBe(true)
    expect(config.matcher.length).toBeGreaterThan(0)
  })

  test('matcher excludes static files', () => {
    const pattern = config.matcher[0]
    expect(pattern).toContain('_next/static')
    expect(pattern).toContain('_next/image')
    expect(pattern).toContain('favicon.ico')
  })
})

describe('proxy CSP source', () => {
  const proxySource = readFileSync('src/proxy.ts', 'utf8')

  test('does not set deprecated X-XSS-Protection header', () => {
    expect(proxySource).not.toContain('X-XSS-Protection')
  })

  test('sets enforcing CSP and HSTS headers', () => {
    expect(proxySource).toContain('Content-Security-Policy')
    expect(proxySource).toContain("frame-ancestors 'none'")
    expect(proxySource).toContain('script-src')
    expect(proxySource).toContain('challenges.cloudflare.com')
    expect(proxySource).toContain('Strict-Transport-Security')
    expect(proxySource).toContain('max-age=63072000')
  })

  test('always emits default-src self', () => {
    expect(proxySource).toContain("default-src 'self'")
  })

  test('classifies dynamic routes that need nonces', () => {
    expect(proxySource).toContain('/checkout')
    expect(proxySource).toContain('/admin')
    expect(proxySource).toContain('/account')
    expect(proxySource).toContain('/auth')
    expect(proxySource).toContain('/api')
  })

  test('adds unsafe-eval only in development on the dynamic branch', () => {
    expect(proxySource).toContain("'unsafe-eval'")
    expect(proxySource).toContain('development')
  })
})

/**
 * Behavioural assertions: actually invoke proxy() against fake requests
 * and inspect the headers it sets.
 */
function makeRequest(pathname: string) {
  const url = new URL(`http://localhost${pathname}`)
  return {
    url: url.toString(),
    nextUrl: url,
    cookies: {
      getAll: () => [],
      set: () => undefined,
    },
    headers: new Headers(),
  } as unknown as Parameters<typeof proxy>[0]
}

describe('proxy CSP behaviour', () => {
  beforeEach(() => {
    mockUser = null
  })

  test('static route gets CSP without a nonce', async () => {
    const res = await proxy(makeRequest('/'))
    const csp = res.headers.get('Content-Security-Policy') ?? ''
    expect(csp).toContain("default-src 'self'")
    expect(csp).toContain("script-src 'self'")
    expect(csp).not.toContain('nonce-')
  })

  test('dynamic /admin route gets nonce-based CSP', async () => {
    mockUser = {
      id: 'admin-user',
      app_metadata: { role: 'admin' },
    }

    const res = await proxy(makeRequest('/admin/dashboard'))
    const csp = res.headers.get('Content-Security-Policy') ?? ''
    expect(csp).toContain("default-src 'self'")
    expect(csp).toMatch(/script-src 'self' 'nonce-[^']+'/)
  })

  test('dynamic /api route gets nonce-based CSP', async () => {
    const res = await proxy(makeRequest('/api/orders'))
    const csp = res.headers.get('Content-Security-Policy') ?? ''
    expect(csp).toMatch(/'nonce-[^']+'/)
  })

  test('dynamic /auth route allows turnstile origins', async () => {
    const res = await proxy(makeRequest('/auth/signin'))
    const csp = res.headers.get('Content-Security-Policy') ?? ''
    expect(csp).toContain('https://challenges.cloudflare.com')
  })
})
