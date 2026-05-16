import { describe, expect, test } from 'bun:test'
import type { ListingWithProduct } from '@app-types/product'
import { formatKes } from '@lib/pricing'
import { mockNextImage, mockNextLink, render, screen } from '../../utils'

mockNextLink()
mockNextImage()

const src = await Bun.file(
  `${import.meta.dir}/../../../src/components/ui/productCard.tsx`
).text()
const baseListing: ListingWithProduct = {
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
  listing_type: 'standard' as const,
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
  product: {
    id: 'p1',
    name: 'iPhone 14 Pro',
    slug: 'apple-iphone-14-pro',
    brand_id: 'b1',
    description: 'Great phone',
    specs: null,
    key_features: null,
    images: ['/product-image.jpg'],
    is_active: true,
    created_at: '2023-01-01T00:00:00Z',
    updated_at: '2023-01-01T00:00:00Z',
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
}

describe('ProductCard source', () => {
  test('is not a client component', () => {
    expect(src).not.toContain("'use client'")
    expect(src).not.toContain('"use client"')
  })

  test('delegates pricing math to getCardPricing (no inline sale math)', () => {
    expect(src).toContain('getCardPricing')
    expect(src).not.toContain('listing.sale_price_kes < listing.price_kes')
    expect(src).not.toContain('calculateDiscount')
  })

  test('uses the shared <BaseCard> primitive', () => {
    expect(src).toContain('BaseCard')
    expect(src).toContain('@components/ui/baseCard')
  })

  test('uses <PriceDisplay variant="card"> for the footer', () => {
    expect(src).toMatch(/PriceDisplay[\s\S]*variant=['"]card['"]/)
  })

  test('no longer exports PRODUCT_CARD_ICONS', async () => {
    const mod = await import('@/components/catalog/productCard')
    expect((mod as Record<string, unknown>).PRODUCT_CARD_ICONS).toBeUndefined()
  })

  test('does not render the SKU as visible text', () => {
    // The SKU appears in the href path (`/listings/${listing.sku}`) but must
    // NOT be rendered as a visible badge on the card anymore.
    expect(src).not.toContain('>{listing.sku}<')
    expect(src).not.toMatch(/>\{listing\.sku\}/)
    // Guard against re-introducing a <Badge> with the sku as its child.
    expect(src).not.toMatch(
      /Badge[\s\S]{0,200}\{listing\.sku\}[\s\S]{0,200}<\/Badge>/
    )
  })

  test('retains affiliate/referral badge support', () => {
    expect(src).toContain('TbExternalLink')
    expect(src).toContain('TbBrandWhatsapp')
    expect(src).toContain('Partner')
    expect(src).toContain('Referral')
    expect(src).toContain("title='Sold by an external partner'")
    expect(src).toContain("title='Ask about this product on WhatsApp'")
  })

  test('affiliate links open in a new tab with noopener', () => {
    expect(src).toContain("target={isAffiliate ? '_blank' : undefined}")
    expect(src).toContain(
      "rel={isAffiliate ? 'noopener noreferrer' : undefined}"
    )
  })
})

describe('ProductCard DOM rendering', () => {
  test('renders the product name', async () => {
    const { ProductCard } = await import('@/components/catalog/productCard')
    render(<ProductCard listing={baseListing} />)
    expect(screen.getByText('iPhone 14 Pro')).toBeInTheDocument()
  })

  test('renders formatted price', async () => {
    const { ProductCard } = await import('@/components/catalog/productCard')
    render(<ProductCard listing={baseListing} />)
    expect(
      screen.getByText(formatKes(baseListing.price_kes))
    ).toBeInTheDocument()
  })

  test('does not render the SKU', async () => {
    const { ProductCard } = await import('@/components/catalog/productCard')
    render(<ProductCard listing={baseListing} />)
    expect(screen.queryByText(baseListing.sku)).not.toBeInTheDocument()
  })

  test('links to /listings/:sku for standard listings', async () => {
    const { ProductCard } = await import('@/components/catalog/productCard')
    render(<ProductCard listing={baseListing} />)
    const link = screen.getByRole('link', { name: /View iPhone 14 Pro/i })
    expect(link).toHaveAttribute('href', '/listings/PD-12345')
  })

  test('ignores sale_price_kes when it is not lower than price_kes', async () => {
    const { ProductCard } = await import('@/components/catalog/productCard')
    render(<ProductCard listing={{ ...baseListing, sale_price_kes: 130000 }} />)
    expect(
      screen.getByText(formatKes(baseListing.price_kes))
    ).toBeInTheDocument()
    expect(screen.queryByText(formatKes(130000))).not.toBeInTheDocument()
    expect(screen.queryByText('Flash Sale')).not.toBeInTheDocument()
  })

  test('sale listing shows discount pill and strikethrough original', async () => {
    const { ProductCard } = await import('@/components/catalog/productCard')
    render(<ProductCard listing={{ ...baseListing, sale_price_kes: 90000 }} />)
    expect(screen.getByText(formatKes(90000))).toBeInTheDocument()
    expect(screen.getByText(formatKes(120000))).toBeInTheDocument()
    expect(screen.getByText(/-25%/)).toBeInTheDocument()
    expect(screen.getByText('Flash Sale')).toBeInTheDocument()
  })

  test('affiliate listing renders external link to source_url', async () => {
    const { ProductCard } = await import('@/components/catalog/productCard')
    render(
      <ProductCard
        listing={{
          ...baseListing,
          listing_type: 'affiliate',
          source_url: 'https://partner.example/item',
        }}
      />
    )
    const link = screen.getByRole('link', { name: /View iPhone 14 Pro/i })
    expect(link).toHaveAttribute('href', 'https://partner.example/item')
    expect(link).toHaveAttribute('target', '_blank')
    expect(link).toHaveAttribute('rel', 'noopener noreferrer')
    expect(screen.getByText('Partner')).toBeInTheDocument()
  })

  test('referral listing shows WhatsApp referral badge', async () => {
    const { ProductCard } = await import('@/components/catalog/productCard')
    render(
      <ProductCard listing={{ ...baseListing, listing_type: 'referral' }} />
    )
    expect(screen.getByText('Referral')).toBeInTheDocument()
  })

  test('returns null when product is missing', async () => {
    const { ProductCard } = await import('@/components/catalog/productCard')
    const listingNoProduct = {
      ...baseListing,
      product: undefined,
    } as unknown as ListingWithProduct
    const { container } = render(<ProductCard listing={listingNoProduct} />)
    expect(container.innerHTML).toBe('')
  })
})
