import { beforeEach, describe, expect, test } from 'bun:test'
import type { Listing } from '@app-types/product'
import { calculateDeposit } from '@lib/pricing'
import { useBagStore } from '@lib/bag/store'

function makeListing(overrides: Partial<Listing> = {}): Listing {
  const price = overrides.price_kes ?? 50000
  const salePrice =
    overrides.sale_price_kes !== undefined ? overrides.sale_price_kes : null
  const effectivePrice = overrides.effective_price_kes ?? salePrice ?? price

  return {
    id: '1',
    sku: 'PD-00001',
    product_id: 'PROD-001',
    storage: '128GB',
    color: 'Black',
    condition: 'excellent',
    battery_health: 95,
    price_kes: price,
    sale_price_kes: salePrice,
    effective_price_kes: effectivePrice,
    local_price_kes: null,
    discount_pct: 0,
    save_w_pedie_pct: 0,
    is_sale: false,
    featured_deal: false,
    cost_kes: 40000,
    source: 'eBay',
    source_id: 'EBAY-001',
    source_url: 'https://ebay.com/1',
    images: ['/img1.jpg'],
    is_featured: false,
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
      id: 'PROD-001',
      name: 'iPhone 12',
      slug: 'apple-iphone-12',
      brand_id: 'brand-1',
      description: 'A great phone',
      specs: null,
      key_features: null,
      images: ['/img1.jpg'],
      is_active: true,
      created_at: '2023-01-01T00:00:00Z',
      updated_at: '2023-01-01T00:00:00Z',
      fts: null,
      brand: {
        id: 'brand-1',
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
    ...overrides,
  }
}

describe('BagStore', () => {
  beforeEach(() => {
    useBagStore.setState({ items: [] })
  })

  test('initializes with empty bag', () => {
    const state = useBagStore.getState()
    expect(state.items).toEqual([])
    expect(state.getItemCount()).toBe(0)
  })

  test('addListing adds a listing to bag', () => {
    const listing = makeListing()
    useBagStore.getState().addListing(listing)

    const state = useBagStore.getState()
    expect(state.items).toHaveLength(1)
    expect(state.items[0].id).toBe('1')
  })

  test('addListing prevents duplicate listings (same id)', () => {
    const listing = makeListing()
    useBagStore.getState().addListing(listing)
    useBagStore.getState().addListing(listing)

    expect(useBagStore.getState().items).toHaveLength(1)
  })

  test('addListing allows different ids', () => {
    const listing1 = makeListing()
    const listing2 = makeListing({
      id: '2',
      sku: 'PD-00002',
      price_kes: 30000,
    })
    useBagStore.getState().addListing(listing1)
    useBagStore.getState().addListing(listing2)

    expect(useBagStore.getState().items).toHaveLength(2)
  })

  test('removeListing removes by id', () => {
    const listing1 = makeListing()
    const listing2 = makeListing({ id: '2', sku: 'PD-00002' })
    useBagStore.getState().addListing(listing1)
    useBagStore.getState().addListing(listing2)

    useBagStore.getState().removeListing('1')

    const state = useBagStore.getState()
    expect(state.items).toHaveLength(1)
    expect(state.items[0].id).toBe('2')
  })

  test('clearBag empties the bag', () => {
    useBagStore.getState().addListing(makeListing())
    useBagStore.getState().addListing(makeListing({ id: '2', sku: 'PD-00002' }))

    useBagStore.getState().clearBag()

    expect(useBagStore.getState().items).toHaveLength(0)
  })

  test('hasListing returns true when listing exists', () => {
    useBagStore.getState().addListing(makeListing())

    expect(useBagStore.getState().hasListing('1')).toBe(true)
  })

  test('hasListing returns false when listing does not exist', () => {
    expect(useBagStore.getState().hasListing('99999')).toBe(false)
  })

  test('getTotal sums effective prices (sale_price_kes ?? price_kes)', () => {
    useBagStore.getState().addListing(makeListing({ price_kes: 50000 }))
    useBagStore
      .getState()
      .addListing(makeListing({ id: '2', sku: 'PD-00002', price_kes: 30000 }))

    expect(useBagStore.getState().getTotal()).toBe(80000)
  })

  test('getTotal uses sale_price_kes when set', () => {
    useBagStore
      .getState()
      .addListing(makeListing({ price_kes: 100000, sale_price_kes: 80000 }))
    useBagStore.getState().addListing(
      makeListing({
        id: '2',
        sku: 'PD-00002',
        price_kes: 50000,
        sale_price_kes: 40000,
      })
    )

    expect(useBagStore.getState().getTotal()).toBe(120000)
  })

  test('getDepositTotal sums deposits for preorder items only (5% < 70k)', () => {
    // Non-preorder -- should not contribute to deposit total
    useBagStore.getState().addListing(
      makeListing({
        price_kes: 50000,
        listing_type: 'standard',
      })
    )
    // Preorder, under 70k -- 5% deposit = 2500
    useBagStore.getState().addListing(
      makeListing({
        id: '2',
        sku: 'PD-00002',
        price_kes: 50000,
        listing_type: 'preorder',
      })
    )

    expect(useBagStore.getState().getDepositTotal()).toBe(2500)
  })

  test('getDepositTotal sums deposits for preorder items (10% >= 70k)', () => {
    // Preorder, at 70k -- 10% deposit = 7000
    useBagStore.getState().addListing(
      makeListing({
        id: '1',
        price_kes: 70000,
        listing_type: 'preorder',
      })
    )
    // Preorder, above 70k -- 10% deposit = 10000
    useBagStore.getState().addListing(
      makeListing({
        id: '2',
        sku: 'PD-00002',
        price_kes: 100000,
        listing_type: 'preorder',
      })
    )

    expect(useBagStore.getState().getDepositTotal()).toBe(17000)
  })

  test('getDepositTotal uses sale_price_kes for preorder deposit when set', () => {
    useBagStore.getState().addListing(
      makeListing({
        price_kes: 100000,
        sale_price_kes: 50000,
        listing_type: 'preorder',
      })
    )
    // sale_price_kes = 50000 < 70k -> 5% = 2500
    expect(useBagStore.getState().getDepositTotal()).toBe(2500)
  })

  test('getItemCount returns correct count', () => {
    expect(useBagStore.getState().getItemCount()).toBe(0)

    useBagStore.getState().addListing(makeListing())
    expect(useBagStore.getState().getItemCount()).toBe(1)

    useBagStore.getState().addListing(makeListing({ id: '2', sku: 'PD-00002' }))
    expect(useBagStore.getState().getItemCount()).toBe(2)

    useBagStore.getState().removeListing('1')
    expect(useBagStore.getState().getItemCount()).toBe(1)
  })

  test('addListing rejects sold listing', () => {
    const sold = makeListing({ id: 'sold-1', status: 'sold' as const })
    useBagStore.getState().addListing(sold)
    expect(useBagStore.getState().items).toHaveLength(0)
  })

  test('addListing rejects reserved listing', () => {
    const reserved = makeListing({
      id: 'res-1',
      status: 'reserved' as const,
    })
    useBagStore.getState().addListing(reserved)
    expect(useBagStore.getState().items).toHaveLength(0)
  })

  test('addListing rejects referral listing', () => {
    const referral = makeListing({
      id: 'ref-1',
      listing_type: 'referral' as const,
    })
    useBagStore.getState().addListing(referral)
    expect(useBagStore.getState().items).toHaveLength(0)
  })

  test('addListing rejects affiliate listing', () => {
    const affiliate = makeListing({
      id: 'aff-1',
      listing_type: 'affiliate' as const,
    })
    useBagStore.getState().addListing(affiliate)
    expect(useBagStore.getState().items).toHaveLength(0)
  })

  test('addListing allows active standard listing', () => {
    const standard = makeListing({
      id: 'std-1',
      status: 'active' as const,
      listing_type: 'standard' as const,
    })
    useBagStore.getState().addListing(standard)
    expect(useBagStore.getState().items).toHaveLength(1)
  })

  test('addListing allows preorder listing', () => {
    const preorder = makeListing({
      id: 'pre-1',
      listing_type: 'preorder' as const,
    })
    useBagStore.getState().addListing(preorder)
    expect(useBagStore.getState().items).toHaveLength(1)
  })

  test('deposit_kes is zero for standard items and positive for preorder items in order payload', () => {
    const standard = makeListing({
      id: 'std-1',
      price_kes: 50000,
      listing_type: 'standard',
    })
    const preorder = makeListing({
      id: 'pre-1',
      sku: 'PD-00002',
      price_kes: 50000,
      listing_type: 'preorder',
    })

    useBagStore.getState().addListing(standard)
    useBagStore.getState().addListing(preorder)

    const items = useBagStore.getState().items
    const orderItems = items.map(listing => {
      const effectivePrice = listing.sale_price_kes ?? listing.price_kes
      return {
        listing_id: listing.id,
        product_name: listing.product.name,
        unit_price_kes: effectivePrice,
        deposit_kes:
          listing.listing_type === 'preorder'
            ? calculateDeposit(effectivePrice)
            : 0,
      }
    })

    const stdItem = orderItems.find(i => i.listing_id === 'std-1')!
    const preItem = orderItems.find(i => i.listing_id === 'pre-1')!

    expect(stdItem.deposit_kes).toBe(0)
    expect(preItem.deposit_kes).toBe(calculateDeposit(50000))
    expect(preItem.deposit_kes).toBeGreaterThan(0)
  })
})
