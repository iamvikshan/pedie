import { describe, expect, test } from 'bun:test'
import type { Category, Listing } from '@app-types/product'
import {
  breadcrumbJsonLd,
  collectionJsonLd,
  organizationJsonLd,
  productJsonLd,
} from '@lib/seo/structuredData'
import { SITE_URL } from '@/config'

const mockListing: Listing = {
  id: '1',
  sku: 'PD-ABC12',
  product_id: 'p1',
  storage: '256GB',
  color: 'Black',
  color_family: null,
  color_hex: null,
  condition: 'excellent' as const,
  battery_health: 92,
  retail_price: 58000,
  sale_price: null,
  checkout_price: 58000,
  msrp: null,
  discount_pct: 0,
  save_w_pedie_pct: 0,
  is_sale: false,
  featured_deal: false,
  featured_override: null,
  landed_cost: 52000,
  gross_margin_pct: 10.34,
  source: 'reebelo',
  source_url: null,
  images: ['https://example.com/img1.jpg'],
  listing_type: 'standard' as const,
  includes: null,
  admin_notes: null,
  quantity: 1,
  status: 'active' as const,
  notes: null,
  created_at: '2025-01-01T00:00:00Z',
  updated_at: '2025-01-01T00:00:00Z',
  product: {
    id: 'p1',
    name: 'iPhone 13 Pro',
    slug: 'apple-iphone-13-pro',
    brand_id: 'b1',
    description: 'A great phone',
    specs: null,
    image: 'https://example.com/product1.jpg',
    is_active: true,
    average_rating: null,
    review_count: null,
    created_at: '2025-01-01T00:00:00Z',
    updated_at: '2025-01-01T00:00:00Z',
    fts: null,
    brand: {
      id: 'b1',
      name: 'Apple',
      slug: 'apple',
      logo: null,
      website: null,
      is_active: true,
      sort_order: 1,
      created_at: '2025-01-01T00:00:00Z',
      updated_at: '2025-01-01T00:00:00Z',
    },
  },
}

describe('structured data edge cases', () => {
  test('productJsonLd with empty images arrays', () => {
    const listing = {
      ...mockListing,
      images: [] as string[],
      product: { ...mockListing.product, image: null },
    }
    const result = productJsonLd(listing)
    expect(result.image).toContain('products/apple/default-0.webp')
  })

  test('productJsonLd serializes to valid JSON', () => {
    const result = productJsonLd(mockListing)
    const json = JSON.stringify(result)
    expect(() => {
      JSON.parse(json)
    }).not.toThrow()
  })

  test('organizationJsonLd serializes to valid JSON', () => {
    const result = organizationJsonLd()
    const json = JSON.stringify(result)
    expect(() => {
      JSON.parse(json)
    }).not.toThrow()
  })

  test('breadcrumbJsonLd with single item', () => {
    const result = breadcrumbJsonLd([
      { name: 'Home', url: 'https://pedie.tech' },
    ])
    expect(result.itemListElement).toHaveLength(1)
    expect(result.itemListElement[0]?.position).toBe(1)
  })

  test('collectionJsonLd with zero items', () => {
    const category: Category = {
      id: 'c1',
      name: 'Empty Category',
      slug: 'empty',
      description: null,
      image: null,
      is_active: true,
      parent_id: null,
      sort_order: 1,
      created_at: '2025-01-01T00:00:00Z',
      updated_at: '2025-01-01T00:00:00Z',
    }
    const result = collectionJsonLd(category, 0)
    expect(result.numberOfItems).toBe(0)
    expect(result.description).toBe('Browse Empty Category at Pedie')
  })

  test('productJsonLd with premium condition returns RefurbishedCondition', () => {
    const premiumListing = { ...mockListing, condition: 'premium' as const }
    const result = productJsonLd(premiumListing)
    expect(result.offers.itemCondition).toBe(
      'https://schema.org/RefurbishedCondition'
    )
  })

  test('productJsonLd with acceptable condition returns UsedCondition', () => {
    const listing = { ...mockListing, condition: 'acceptable' as const }
    const result = productJsonLd(listing)
    expect(result.offers.itemCondition).toBe('https://schema.org/UsedCondition')
  })

  test('productJsonLd offers url includes listing sku', () => {
    const result = productJsonLd(mockListing)
    expect(result.offers.url).toBe(
      `${SITE_URL}/products/apple-iphone-13-pro?sku=PD-ABC12`
    )
  })

  test('collectionJsonLd serializes to valid JSON', () => {
    const category: Category = {
      id: 'c1',
      name: 'Smartphones',
      slug: 'smartphones',
      description: 'All smartphones',
      image: null,
      is_active: true,
      parent_id: null,
      sort_order: 1,
      created_at: '2025-01-01T00:00:00Z',
      updated_at: '2025-01-01T00:00:00Z',
    }
    const result = collectionJsonLd(category, 5)
    const json = JSON.stringify(result)
    expect(() => {
      JSON.parse(json)
    }).not.toThrow()
  })
})
