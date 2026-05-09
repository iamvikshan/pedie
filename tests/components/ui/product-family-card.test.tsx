import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { formatKes } from '@lib/pricing'
import type { Listing, ProductFamily } from '@app-types/product'
import { mockNextImage, mockNextLink, render, screen } from '../../utils'

mockNextLink()
mockNextImage()

const src = readFileSync(
  resolve('src/components/ui/productFamilyCard.tsx'),
  'utf-8'
)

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

describe('ProductFamilyCard source', () => {
  test('is not a client component', () => {
    expect(src).not.toContain("'use client'")
    expect(src).not.toContain('"use client"')
  })

  test('uses BaseCard primitive + PriceDisplay card variant', () => {
    expect(src).toContain('BaseCard')
    expect(src).toContain('@components/ui/baseCard')
    expect(src).toMatch(/PriceDisplay[\s\S]*variant=['"]card['"]/)
  })

  test('delegates pricing math to getCardPricing', () => {
    expect(src).toContain('getCardPricing')
    expect(src).not.toContain('calculateDiscount')
  })

  test('no longer exports PRODUCT_FAMILY_CARD_ICONS', async () => {
    const mod = await import('@components/ui/productFamilyCard')
    expect(
      (mod as Record<string, unknown>).PRODUCT_FAMILY_CARD_ICONS
    ).toBeUndefined()
  })

  test('links to the /products/:slug route', () => {
    expect(src).toContain('/products/${product.slug}')
  })

  test('uses ConditionBadge for the non-sale state', () => {
    expect(src).toContain('ConditionBadge')
  })
})

describe('ProductFamilyCard DOM rendering', () => {
  test('renders product name', async () => {
    const { ProductFamilyCard } =
      await import('@components/ui/productFamilyCard')
    render(<ProductFamilyCard family={baseFamily} />)
    expect(screen.getByText('iPhone 14 Pro')).toBeInTheDocument()
  })

  test('links to /products/:slug', async () => {
    const { ProductFamilyCard } =
      await import('@components/ui/productFamilyCard')
    render(<ProductFamilyCard family={baseFamily} />)
    const link = screen.getByRole('link', { name: /View iPhone 14 Pro/i })
    expect(link).toHaveAttribute('href', '/products/apple-iphone-14-pro')
  })

  test('renders formatted price', async () => {
    const { ProductFamilyCard } =
      await import('@components/ui/productFamilyCard')
    render(<ProductFamilyCard family={baseFamily} />)
    expect(
      screen.getByText(formatKes(baseListing.price_kes))
    ).toBeInTheDocument()
  })

  test('ignores sale_price_kes when it is not lower than price_kes', async () => {
    const { ProductFamilyCard } =
      await import('@components/ui/productFamilyCard')
    render(
      <ProductFamilyCard
        family={{
          ...baseFamily,
          representative: { ...baseListing, sale_price_kes: 130000 },
        }}
      />
    )
    expect(
      screen.getByText(formatKes(baseListing.price_kes))
    ).toBeInTheDocument()
    expect(screen.queryByText(formatKes(130000))).not.toBeInTheDocument()
    expect(screen.queryByText('Flash Sale')).not.toBeInTheDocument()
  })

  test('sale representative shows Flash Sale badge, discount pill, and strikethrough', async () => {
    const { ProductFamilyCard } =
      await import('@components/ui/productFamilyCard')
    render(
      <ProductFamilyCard
        family={{
          ...baseFamily,
          representative: { ...baseListing, sale_price_kes: 90000 },
        }}
      />
    )
    expect(screen.getByText('Flash Sale')).toBeInTheDocument()
    expect(screen.getByText(formatKes(90000))).toBeInTheDocument()
    expect(screen.getByText(formatKes(120000))).toBeInTheDocument()
    expect(screen.getByText(/-25%/)).toBeInTheDocument()
  })
})
