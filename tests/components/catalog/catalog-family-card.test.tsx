import { describe, expect, test } from 'bun:test'
import { formatKes } from '@lib/pricing'
import type { Listing, ProductFamily } from '@app-types/product'
import { mockNextImage, mockNextLink, render, screen } from '../../utils'

mockNextLink()
mockNextImage()

const src = await Bun.file('src/components/catalog/catalogCard.tsx').text()

const baseProduct = {
  id: 'p1',
  name: 'iPhone 14 Pro',
  slug: 'apple-iphone-14-pro',
  brand_id: 'b1',
  description: 'Great',
  specs: null,
  image: '/product-image.jpg',
  is_active: true,
  average_rating: null,
  review_count: null,
  created_at: '2023-01-01T00:00:00Z',
  updated_at: '2023-01-01T00:00:00Z',
  fts: null,
  brand: {
    id: 'b1',
    name: 'Apple',
    slug: 'apple',
    logo: null,
    website: null,
    is_active: true,
    sort_order: 1,
    created_at: '2023-01-01T00:00:00Z',
    updated_at: '2023-01-01T00:00:00Z',
  },
}

const baseListing: Listing = {
  id: '1',
  sku: 'PD-12345',
  product_id: 'p1',
  storage: '256GB',
  color: 'Space Black',
  color_family: null,
  color_hex: null,
  condition: 'excellent',
  battery_health: 95,
  retail_price: 120000,
  sale_price: null,
  checkout_price: 120000,
  msrp: null,
  discount_pct: 0,
  save_w_pedie_pct: 0,
  is_sale: false,
  featured_deal: false,
  featured_override: null,
  landed_cost: 110000,
  gross_margin_pct: 8.33,
  source: 'eBay',
  source_url: 'https://ebay.com',
  images: ['/listing-image.jpg'],
  listing_type: 'standard',
  includes: null,
  admin_notes: null,
  quantity: 1,
  status: 'active',
  notes: null,
  created_at: '2023-01-01T00:00:00Z',
  updated_at: '2023-01-01T00:00:00Z',
  product: baseProduct,
}

const baseFamily: ProductFamily = {
  product: baseProduct,
  listings: [baseListing],
  representative: baseListing,
  variantCount: 1,
}

describe('ListingFamilyCard source', () => {
  test('is not a client component', () => {
    expect(src).not.toContain("'use client'")
    expect(src).not.toContain('"use client"')
  })

  test('uses ProductCard primitive + PriceDisplay card variant', () => {
    expect(src).toContain('ProductCard')
    expect(src).toContain('@components/ui/productCard')
    expect(src).toMatch(/PriceDisplay[\s\S]*variant=['"]card['"]/)
  })

  test('links to the unified product route with SKU param', () => {
    expect(src).toContain('/products/${product.slug}?sku=${listing.sku}')
  })

  test('does not import or use ConditionBadge', () => {
    expect(src).not.toContain('ConditionBadge')
  })
})

describe('CatalogCard DOM rendering (Family)', () => {
  test('renders product name', async () => {
    const { CatalogCard } = await import('@/components/catalog/catalogCard')
    render(<CatalogCard item={baseFamily} />)
    expect(screen.getByText('iPhone 14 Pro')).toBeInTheDocument()
  })

  test('links to /products/[slug]?sku=[sku]', async () => {
    const { CatalogCard } = await import('@/components/catalog/catalogCard')
    render(<CatalogCard item={baseFamily} />)
    const link = screen.getByRole('link', { name: /View iPhone 14 Pro/i })
    expect(link).toHaveAttribute(
      'href',
      '/products/apple-iphone-14-pro?sku=PD-12345'
    )
  })

  test('renders formatted price', async () => {
    const { CatalogCard } = await import('@/components/catalog/catalogCard')
    render(<CatalogCard item={baseFamily} />)
    expect(
      screen.getByText(formatKes(baseListing.retail_price))
    ).toBeInTheDocument()
  })

  test('sale representative shows Flash Sale badge, discount pill, and strikethrough', async () => {
    const { CatalogCard } = await import('@/components/catalog/catalogCard')
    render(
      <CatalogCard
        item={{
          ...baseFamily,
          representative: {
            ...baseListing,
            sale_price: 90000,
            checkout_price: 90000,
            is_sale: true,
            discount_pct: 25,
            featured_deal: true,
          },
        }}
      />
    )
    expect(screen.getByText('Flash Sale')).toBeInTheDocument()
    expect(screen.getByText(formatKes(90000))).toBeInTheDocument()
    expect(screen.getByText(formatKes(120000))).toBeInTheDocument()
  })
})
