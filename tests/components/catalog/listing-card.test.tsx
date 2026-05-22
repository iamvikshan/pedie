import { describe, expect, test } from 'bun:test'
import type { ListingWithProduct } from '@app-types/product'
import { formatKes } from '@lib/pricing'
import { mockNextImage, mockNextLink, render, screen } from '../../utils'

mockNextLink()
mockNextImage()

const src = await Bun.file('src/components/catalog/listingCard.tsx').text()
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

describe('ListingCard source', () => {
  test('is not a client component', () => {
    expect(src).not.toContain("'use client'")
    expect(src).not.toContain('"use client"')
  })

  test('uses the shared <BaseCard> primitive', () => {
    expect(src).toContain('BaseCard')
    expect(src).toContain('@components/ui/baseCard')
  })

  test('uses <PriceDisplay variant="card"> for the footer', () => {
    expect(src).toMatch(/PriceDisplay[\s\S]*variant=['"]card['"]/)
  })

  test('retains affiliate/referral badge support', () => {
    expect(src).toContain('TbExternalLink')
    expect(src).toContain('TbBrandWhatsapp')
    expect(src).toContain('Partner')
    expect(src).toContain('Referral')
    expect(src).toContain("title='Sold by an external partner'")
    expect(src).toContain("title='Ask about this product on WhatsApp'")
  })

  test('does not import or use ConditionBadge', () => {
    expect(src).not.toContain('ConditionBadge')
  })
})

describe('ListingCard DOM rendering', () => {
  test('renders the product name', async () => {
    const { ListingCard } = await import('@/components/catalog/listingCard')
    render(<ListingCard listing={baseListing} />)
    expect(screen.getByText('iPhone 14 Pro')).toBeInTheDocument()
  })

  test('renders formatted price', async () => {
    const { ListingCard } = await import('@/components/catalog/listingCard')
    render(<ListingCard listing={baseListing} />)
    expect(
      screen.getByText(formatKes(baseListing.price_kes))
    ).toBeInTheDocument()
  })

  test('links to unified /products/[slug]?sku=[sku] for standard listings', async () => {
    const { ListingCard } = await import('@/components/catalog/listingCard')
    render(<ListingCard listing={baseListing} />)
    const link = screen.getByRole('link', { name: /View iPhone 14 Pro/i })
    expect(link).toHaveAttribute(
      'href',
      '/products/apple-iphone-14-pro?sku=PD-12345'
    )
  })

  test('affiliate listing renders external link to source_url', async () => {
    const { ListingCard } = await import('@/components/catalog/listingCard')
    render(
      <ListingCard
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
    const { ListingCard } = await import('@/components/catalog/listingCard')
    render(
      <ListingCard listing={{ ...baseListing, listing_type: 'referral' }} />
    )
    expect(screen.getByText('Referral')).toBeInTheDocument()
  })

  test('featured deal listing shows Flash Sale and strikethrough original', async () => {
    const { ListingCard } = await import('@/components/catalog/listingCard')
    render(
      <ListingCard
        listing={{
          ...baseListing,
          sale_price_kes: 90000,
          effective_price_kes: 90000,
          is_sale: true,
          discount_pct: 25,
          featured_deal: true,
        }}
      />
    )
    expect(screen.getByText(formatKes(90000))).toBeInTheDocument()
    expect(screen.getByText(formatKes(120000))).toBeInTheDocument()
    expect(screen.getByText('Flash Sale')).toBeInTheDocument()
  })

  test('standard sale listing shows discount pill and strikethrough original', async () => {
    const { ListingCard } = await import('@/components/catalog/listingCard')
    render(
      <ListingCard
        listing={{
          ...baseListing,
          sale_price_kes: 90000,
          effective_price_kes: 90000,
          is_sale: true,
          discount_pct: 25,
          featured_deal: false,
        }}
      />
    )
    expect(screen.getByText(formatKes(90000))).toBeInTheDocument()
    expect(screen.getByText(formatKes(120000))).toBeInTheDocument()
    expect(screen.getByText(/-25%/)).toBeInTheDocument()
    expect(screen.queryByText('Flash Sale')).not.toBeInTheDocument()
  })

  test('returns null when product is missing', async () => {
    const { ListingCard } = await import('@/components/catalog/listingCard')
    const listingNoProduct = {
      ...baseListing,
      product: undefined,
    } as unknown as ListingWithProduct
    const { container } = render(<ListingCard listing={listingNoProduct} />)
    expect(container.innerHTML).toBe('')
  })
})
