import { beforeEach, describe, expect, mock, test } from 'bun:test'
import { readFileSync } from 'fs'
import { resolve } from 'path'
import type { SortOption } from '@app-types/ui/filters'

const searchSource = readFileSync(resolve('src/lib/data/search.ts'), 'utf-8')

const mockListings = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    sku: 'PD-0001',
    product_id: '22222222-2222-4222-8222-222222222222',
    storage: '128GB',
    color: 'Black',
    color_family: 'black',
    color_hex: '#000000',
    condition: 'excellent' as const,
    battery_health: 92,
    retail_price: 45000,
    sale_price: null,
    checkout_price: 45000,
    is_sale: false,
    discount_pct: 0,
    save_w_pedie_pct: 0,
    featured_deal: true,
    featured_override: null,
    gross_margin_pct: null,
    landed_cost: null,
    msrp: null,
    source: 'swappa',
    source_url: null,
    images: null,
    includes: null,
    admin_notes: null,
    quantity: 1,
    status: 'active' as const,
    listing_type: 'standard' as const,
    notes: null,
    created_at: '2025-06-01T00:00:00Z',
    updated_at: '2025-06-01T00:00:00Z',
    product: {
      id: '22222222-2222-4222-8222-222222222222',
      name: 'iPhone 13',
      slug: 'apple-iphone-13',
      brand_id: '33333333-3333-4333-8333-333333333333',
      description: null,
      specs: null,
      key_features: null,
      image: null,
      is_active: true,
      average_rating: null,
      review_count: 0,
      created_at: '2025-06-01T00:00:00Z',
      updated_at: '2025-06-01T00:00:00Z',
      fts: null,
      brand: {
        id: '33333333-3333-4333-8333-333333333333',
        name: 'Apple',
        slug: 'apple',
        logo: null,
        website: null,
        is_active: true,
        sort_order: 1,
        created_at: '2025-06-01T00:00:00Z',
        updated_at: '2025-06-01T00:00:00Z',
      },
    },
  },
]

function chainable(resolveValue: {
  data: unknown
  error: unknown
  count?: number | null
}) {
  const chain: Record<string, unknown> = {
    select: mock(() => chain),
    eq: mock(() => chain),
    neq: mock(() => chain),
    in: mock(() => chain),
    gte: mock(() => chain),
    lte: mock(() => chain),
    order: mock((...args: unknown[]) => {
      lastOrderArgs = args
      return chain
    }),
    limit: mock(() => chain),
    range: mock(() => chain),
    single: mock(() => Promise.resolve(resolveValue)),
    textSearch: mock(() => chain),
    then: (resolve: (val: unknown) => void) => {
      resolve(resolveValue)
    },
  }
  return chain
}

let fromHandler: (table: string) => unknown
let lastOrderArgs: unknown[] | null = null

await mock.module('@lib/supabase/server', () => ({
  createClient: mock(() =>
    Promise.resolve({
      from: mock((table: string) => fromHandler(table)),
    })
  ),
}))

import { searchListings } from '@data/search'

describe('Search Data Functions', () => {
  describe('searchListings', () => {
    beforeEach(() => {
      lastOrderArgs = null
      fromHandler = (table: string) => {
        if (table === 'products') {
          return chainable({
            data: [{ id: '22222222-2222-4222-8222-222222222222' }],
            error: null,
          })
        }
        // listings table
        return chainable({
          data: mockListings,
          error: null,
          count: 1,
        })
      }
    })

    test('returns paginated search results', async () => {
      const result = await searchListings('iPhone', {}, 'newest', {
        page: 1,
        perPage: 10,
      })
      expect(result.data).toBeArray()
      expect(result.page).toBe(1)
      expect(result.perPage).toBe(10)
    })

    test('returns empty results when no products match query', async () => {
      fromHandler = (table: string) => {
        if (table === 'products') {
          return chainable({ data: [], error: null })
        }
        return chainable({ data: [], error: null, count: 0 })
      }

      const result = await searchListings('nonexistent', {}, 'newest', {
        page: 1,
        perPage: 10,
      })
      expect(result.data).toEqual([])
      expect(result.total).toBe(0)
    })

    test('returns empty results on product search error', async () => {
      fromHandler = (table: string) => {
        if (table === 'products') {
          return chainable({ data: null, error: { message: 'FTS error' } })
        }
        return chainable({ data: [], error: null })
      }

      const result = await searchListings('broken', {}, 'newest', {
        page: 1,
        perPage: 10,
      })
      expect(result.data).toEqual([])
      expect(result.total).toBe(0)
    })

    test('applies filters to search results', async () => {
      const result = await searchListings(
        'iPhone',
        {
          condition: ['excellent'],
          priceMin: 30000,
          priceMax: 60000,
        },
        'newest',
        { page: 1, perPage: 10 }
      )
      expect(result.data).toBeArray()
    })

    test('applies price-asc ordering when requested', async () => {
      await searchListings('iPhone', {}, 'price-asc' satisfies SortOption, {
        page: 1,
        perPage: 10,
      })

      expect(lastOrderArgs).toEqual(['retail_price', { ascending: true }])
    })

    test('uses default pagination when not provided', async () => {
      const result = await searchListings('iPhone')
      expect(result.page).toBe(1)
      expect(result.perPage).toBe(20)
    })

    test('handles listing query error', async () => {
      fromHandler = (table: string) => {
        if (table === 'products') {
          return chainable({
            data: [{ id: '22222222-2222-4222-8222-222222222222' }],
            error: null,
          })
        }
        return chainable({
          data: null,
          error: { message: 'DB error' },
          count: null,
        })
      }

      const result = await searchListings('iPhone', {}, 'newest', {
        page: 1,
        perPage: 10,
      })
      expect(result.data).toEqual([])
      expect(result.total).toBe(0)
    })
  })

  test('exports getSearchSuggestions function', async () => {
    const mod = await import('@data/search')
    expect(mod.getSearchSuggestions).toBeDefined()
    expect(typeof mod.getSearchSuggestions).toBe('function')
  })

  test('exports getAvailableFilters function', async () => {
    const mod = await import('@data/search')
    expect(mod.getAvailableFilters).toBeDefined()
    expect(typeof mod.getAvailableFilters).toBe('function')
  })

  test('exports SearchSuggestion type', () => {
    expect(searchSource).toContain('SearchSuggestion')
    expect(searchSource).toContain('getSearchSuggestions')
    expect(searchSource).toContain('getAvailableFilters')
  })
})
