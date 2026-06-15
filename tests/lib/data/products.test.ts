/* eslint-disable @typescript-eslint/no-explicit-any */
import { describe, expect, mock, test } from 'bun:test'
import { readFileSync } from 'fs'
import { resolve } from 'path'

// Mock the server client — must handle both categories and listings query patterns
const createMockQueryBuilder = (data: any, error: any = null) => {
  const builder: any = {
    select: () => builder,
    eq: () => builder,
    neq: () => builder,
    in: () => builder,
    not: () => builder,
    or: () => builder,
    order: () => builder,
    limit: () => builder,
    single: () =>
      Promise.resolve({ data: Array.isArray(data) ? data[0] : data, error }),
    maybeSingle: () =>
      Promise.resolve({ data: Array.isArray(data) ? data[0] : data, error }),
    then: (resolveFn: any) => Promise.resolve({ data, error }).then(resolveFn),
  }
  return builder
}

mock.module('@lib/supabase/server', () => ({
  createClient: mock(() =>
    Promise.resolve({
      from: mock(table => {
        if (table === 'categories') {
          return createMockQueryBuilder([
            { id: 'cat-1', name: 'Phones', slug: 'phones', parent_id: null },
          ])
        }
        // listings table
        const mockData = [
          {
            id: '1',
            sku: 'L1',
            price_kes: 50000,
            sale_price_kes: null,
            product: { name: 'Phone A', brand: { name: 'Apple' } },
          },
          {
            id: '2',
            sku: 'L2',
            price_kes: 40000,
            sale_price_kes: null,
            product: { name: 'Phone B', brand: { name: 'Samsung' } },
          },
        ]
        return createMockQueryBuilder(mockData)
      }),
    })
  ),
}))

import {
  getFeaturedListings,
  getLatestListings,
  getListingsByCategory,
} from '../../../src/lib/data/products'

describe('Products Data Functions', () => {
  const SOURCE = readFileSync(resolve('src/lib/data/products.ts'), 'utf-8')

  test('getFeaturedListings returns listings', async () => {
    const listings = await getFeaturedListings()
    expect(Array.isArray(listings)).toBe(true)
    expect(listings.length).toBe(2)
    expect(listings[0]?.sku).toBe('L1')
  })

  test('getLatestListings returns listings', async () => {
    const listings = await getLatestListings()
    expect(Array.isArray(listings)).toBe(true)
    expect(listings.length).toBe(2)
    expect(listings[0]?.sku).toBe('L1')
  })

  test('getListingsByCategory returns listings', async () => {
    const listings = await getListingsByCategory('phones')
    expect(Array.isArray(listings)).toBe(true)
    expect(listings.length).toBe(2)
    expect(listings[0]?.sku).toBe('L1')
  })

  test('getRelatedListings uses active status filter', () => {
    expect(SOURCE).toContain(".eq('status', 'active')")
  })
})
