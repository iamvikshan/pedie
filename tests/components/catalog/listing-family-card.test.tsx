import { describe, expect, test } from 'bun:test'
import { formatKes } from '@lib/pricing'
import type { Listing, ProductFamily } from '@app-types/product'
import { mockNextImage, mockNextLink, render, screen } from '../../utils'

mockNextLink()
mockNextImage()

const src = await Bun.file(
  'src/components/catalog/listingFamilyCard.tsx'
).text()

const baseListing: Listing = {
  id: '1',
  sku: 'PD-12345',
  product_id: 'p1',
  storage: '256GB',
  color: 'Space Black',
  condition: 'excellent',
  battery_health: 95,
  price_kes: 120000,
  sale_price_kes: null,
  effective_price_kes: 120000,
  local_price_kes: null,
  discount_pct: 0,
  save_w_pedie_pct: 0,
  is_sale: false,
  featured_deal: false,
  cost_kes: 110000,
  source: 'eBay',
  source_id: 'ebay123',
  source_url: 'https://ebay.com',
  images: ['/listing-image.jpg'],
  is_featured: true,
  listing_type: 'standard',
  ram: null,
  warranty_months: null,
  attributes: null,
  includes: null,
  admin_notes: null,
  quantity: 1,
  status: 'active',
  notes: null,
  created_at: '2023-01-01T00:00:00Z',
  updated_at: '2023-01-01T00:00:00Z',
}

const baseFamily: ProductFamily = {
  product: {
    id: 'p1',
    name: 'iPhone 14 Pro',
    slug: 'apple-iphone-14-pro',
    brand_id: 'b1',
    description: 'Great',
    specs: null,
    key_features: null,
    images: ['/product-image.jpg'],
    is_active: true,
    created_at: '',
    updated_at: '',
    fts: null,
    brand: {
      id: 'b1',
      name: 'Apple',
      slug: 'apple',
      logo_url: null,
      website_url: null,
      is_active: true,
      sort_order: 1,
      created_at: '2023-01-01T00:00:00Z',
      updated_at: '2023-01-01T00:00:00Z',
    },
  },
  listings: [baseListing],
  representative: baseListing,
  variantCount: 1,
}

describe('ListingFamilyCard source', () => {
  test('is not a client component', () => {
    expect(src).not.toContain("'use client'")
    expect(src).not.toContain('"use client"')
  })

  test('uses BaseCard primitive + PriceDisplay card variant', () => {
    expect(src).toContain('BaseCard')
    expect(src).toContain('@components/ui/baseCard')
    expect(src).toMatch(/PriceDisplay[\s\S]*variant=['"]card['"]/)
  })

  test('links to the unified product route with SKU param', () => {
    expect(src).toContain('/products/${product.slug}?sku=${representative.sku}')
  })

  test('does not import or use ConditionBadge', () => {
    expect(src).not.toContain('ConditionBadge')
  })
})

describe('ListingFamilyCard DOM rendering', () => {
  test('renders product name', async () => {
    const { ListingFamilyCard } =
      await import('@/components/catalog/listingFamilyCard')
    render(<ListingFamilyCard family={baseFamily} />)
    expect(screen.getByText('iPhone 14 Pro')).toBeInTheDocument()
  })

  test('links to /products/[slug]?sku=[sku]', async () => {
    const { ListingFamilyCard } =
      await import('@/components/catalog/listingFamilyCard')
    render(<ListingFamilyCard family={baseFamily} />)
    const link = screen.getByRole('link', { name: /View iPhone 14 Pro/i })
    expect(link).toHaveAttribute(
      'href',
      '/products/apple-iphone-14-pro?sku=PD-12345'
    )
  })

  test('renders formatted price', async () => {
    const { ListingFamilyCard } =
      await import('@/components/catalog/listingFamilyCard')
    render(<ListingFamilyCard family={baseFamily} />)
    expect(
      screen.getByText(formatKes(baseListing.price_kes))
    ).toBeInTheDocument()
  })

  test('sale representative shows Flash Sale badge, discount pill, and strikethrough', async () => {
    const { ListingFamilyCard } =
      await import('@/components/catalog/listingFamilyCard')
    render(
      <ListingFamilyCard
        family={{
          ...baseFamily,
          representative: {
            ...baseListing,
            sale_price_kes: 90000,
            effective_price_kes: 90000,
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
