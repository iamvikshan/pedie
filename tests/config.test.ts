import { describe, expect, test } from 'bun:test'
import { SITE_NAME, URLS, SHEETS_TAB, getSiteUrl } from '@/config'

describe('Config', () => {
  test('SITE_NAME is Pedie', () => {
    expect(SITE_NAME).toBe('Pedie')
  })

  test('URLS contains social media links', () => {
    expect(URLS.social).toBeDefined()
    expect(URLS.social.x).toContain('thepedie')
    expect(URLS.social.youtube).toContain('thepedie')
    expect(URLS.social.instagram).toContain('thepedie')
    expect(URLS.social.tiktok).toContain('thepedie')
  })

  test('SHEETS_TAB has all required keys', () => {
    expect(SHEETS_TAB.listings).toBe('Listings')
    expect(SHEETS_TAB.brands).toBe('Brands')
    expect(SHEETS_TAB.categories).toBe('Categories')
    expect(SHEETS_TAB.products).toBe('Products')
    expect(SHEETS_TAB.promotions).toBe('Promotions')
  })

  test('SHEETS_TAB_NAME is no longer exported', async () => {
    const config = await import('@/config')
    expect('SHEETS_TAB_NAME' in config).toBe(false)
  })

  test('LISTING_ID_PREFIX is not exported', async () => {
    const config = await import('@/config')
    expect('LISTING_ID_PREFIX' in config).toBe(false)
  })

  test('getSiteUrl returns correct URL based on server environment', () => {
    // Temporarily remove window to simulate server-side execution
    const globalObj = globalThis as typeof globalThis & { window?: Window }
    const originalWindow = globalObj.window
    delete globalObj.window

    const originalVercelEnv = process.env.VERCEL_ENV
    const originalVercelUrl = process.env.VERCEL_URL
    const originalNextVercelEnv = process.env.NEXT_PUBLIC_VERCEL_ENV
    const originalNextVercelUrl = process.env.NEXT_PUBLIC_VERCEL_URL

    try {
      // Test dev env via VERCEL_ENV
      delete process.env.NEXT_PUBLIC_VERCEL_ENV
      delete process.env.NEXT_PUBLIC_VERCEL_URL
      process.env.VERCEL_ENV = 'development'
      delete process.env.VERCEL_URL
      expect(getSiteUrl()).toBe('http://localhost:3000')

      // Test prod env via VERCEL_ENV
      process.env.VERCEL_ENV = 'production'
      expect(getSiteUrl()).toBe('https://pedie.tech')

      // Test vercel preview env
      process.env.VERCEL_ENV = 'preview'
      process.env.VERCEL_URL = 'pedie-store-preview.vercel.app'
      expect(getSiteUrl()).toBe('https://pedie-store-preview.vercel.app')
    } finally {
      // Restore window
      globalObj.window = originalWindow

      // Clean up env
      if (originalVercelEnv !== undefined) {
        process.env.VERCEL_ENV = originalVercelEnv
      } else {
        delete process.env.VERCEL_ENV
      }

      if (originalVercelUrl !== undefined) {
        process.env.VERCEL_URL = originalVercelUrl
      } else {
        delete process.env.VERCEL_URL
      }

      if (originalNextVercelEnv !== undefined) {
        process.env.NEXT_PUBLIC_VERCEL_ENV = originalNextVercelEnv
      } else {
        delete process.env.NEXT_PUBLIC_VERCEL_ENV
      }

      if (originalNextVercelUrl !== undefined) {
        process.env.NEXT_PUBLIC_VERCEL_URL = originalNextVercelUrl
      } else {
        delete process.env.NEXT_PUBLIC_VERCEL_URL
      }
    }
  })

  test('getSiteUrl resolves based on window location when in browser', () => {
    // Mock window
    const globalWithWindow = globalThis as unknown as { window: unknown }
    const originalWindow = globalWithWindow.window

    // Test localhost window
    globalWithWindow.window = {
      location: {
        hostname: 'localhost',
        origin: 'http://localhost:3000',
        host: 'localhost:3000',
      },
    }

    expect(getSiteUrl()).toBe('http://localhost:3000')

    // Test preview window
    globalWithWindow.window = {
      location: {
        hostname: 'my-preview-branch.vercel.app',
        origin: 'https://my-preview-branch.vercel.app',
        host: 'my-preview-branch.vercel.app',
      },
    }

    expect(getSiteUrl()).toBe('https://my-preview-branch.vercel.app')

    // Test prod custom hostname
    globalWithWindow.window = {
      location: {
        hostname: 'pedie.tech',
        origin: 'https://pedie.tech',
        host: 'pedie.tech',
      },
    }

    expect(getSiteUrl()).toBe('https://pedie.tech')

    // Restore window
    globalWithWindow.window = originalWindow
  })
})
