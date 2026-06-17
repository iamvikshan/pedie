import { describe, expect, mock, test } from 'bun:test'
import React from 'react'
import { renderToString } from 'react-dom/server'
import type { ListingDataForm } from '@app-types/ui/components'

// ── Mocks ──────────────────────────────────────────────────────────────────

const mockListings = {
  data: [
    {
      id: 'listing-1',
      sku: 'PD-ABC12',
      product_id: 'prod-1',
      product: { name: 'iPhone 15', brand: { name: 'Apple', slug: 'apple' } },
      condition: 'excellent',
      price_kes: 85000,
      status: 'active',
      created_at: '2025-06-01T10:00:00Z',
    },
    {
      id: 'listing-2',
      sku: 'PD-DEF34',
      product_id: 'prod-2',
      product: {
        name: 'Galaxy S24',
        brand: { name: 'Samsung', slug: 'samsung' },
      },
      condition: 'good',
      price_kes: 65000,
      status: 'sold',
      created_at: '2025-06-02T10:00:00Z',
    },
  ],
  total: 2,
  page: 1,
  totalPages: 1,
}

await mock.module('@data/admin', () => ({
  getAdminListings: mock(() => Promise.resolve(mockListings)),
  getAdminProducts: mock(() =>
    Promise.resolve({
      data: [
        { id: 'prod-1', name: 'iPhone 15', brand_id: 'brand-1' },
        { id: 'prod-2', name: 'Galaxy S24', brand_id: 'brand-2' },
      ],
      total: 2,
      page: 1,
      totalPages: 1,
    })
  ),
}))

await mock.module('next/link', () => ({
  default: mock(({ children, href, ...props }: Record<string, unknown>) =>
    React.createElement(
      'a',
      { href: href as string, ...props },
      children as React.ReactNode
    )
  ),
}))

await mock.module('next/navigation', () => ({
  useRouter: () => ({
    push: mock(),
    refresh: mock(),
  }),
  useSearchParams: () => new URLSearchParams(),
}))

// Import AFTER mocking
const { ListingForm } = await import('@components/admin/listingForm')
const { activeListingColumns } =
  await import('@/app/(admin)/admin/listings/columns')

// ── Tests ──────────────────────────────────────────────────────────────────

describe('Admin Listings', () => {
  describe('ListingForm', () => {
    const mockProducts: { id: string; name: string; brand_id: string }[] = [
      { id: 'prod-1', name: 'iPhone 15', brand_id: 'brand-1' },
      { id: 'prod-2', name: 'Galaxy S24', brand_id: 'brand-2' },
    ]

    test('renders all required form fields', () => {
      const html = renderToString(
        React.createElement(ListingForm, {
          products: mockProducts,
          onSubmit: mock(() => Promise.resolve()),
        })
      )

      expect(html).toContain('Product')
      expect(html).toContain('Condition')
      expect(html).toContain('Price')
    })

    test('renders optional fields', () => {
      const html = renderToString(
        React.createElement(ListingForm, {
          products: mockProducts,
          onSubmit: mock(() => Promise.resolve()),
        })
      )

      expect(html).toContain('Storage')
      expect(html).toContain('Color')
      expect(html).toContain('Battery Health')
      expect(html).toContain('Notes')
    })

    test('pre-fills data when editing', () => {
      const initialData = {
        id: 'listing-1',
        product_id: 'prod-1',
        storage: '256GB',
        color: 'Black',
        condition: 'excellent' as const,
        price_kes: 85000,
        status: 'active' as const,
        battery_health: 92,
        notes: ['Great condition'],
      }

      const html = renderToString(
        React.createElement(ListingForm, {
          products: mockProducts,
          initialData: initialData as unknown as ListingDataForm,
          onSubmit: mock(() => Promise.resolve()),
        })
      )

      expect(html).toContain('256GB')
      expect(html).toContain('Black')
      expect(html).toContain('Great condition')
    })

    test('renders submit button', () => {
      const html = renderToString(
        React.createElement(ListingForm, {
          products: mockProducts,
          onSubmit: mock(() => Promise.resolve()),
        })
      )

      expect(html).toContain('button')
    })

    test('renders product select options', () => {
      // In custom dropdowns, options are only rendered when the dropdown is open (client-side).
      // We verify the dropdown is rendered with its placeholder.
      const html = renderToString(
        React.createElement(ListingForm, {
          products: mockProducts,
          onSubmit: mock(() => Promise.resolve()),
        })
      )

      expect(html).toContain('Select a product')
    })
  })

  describe('Listing Columns', () => {
    test('defines expected columns', () => {
      const columnIds = activeListingColumns.map(col => {
        const c = col as { accessorKey?: string; id?: string }
        return c.accessorKey ?? c.id
      })
      expect(columnIds).toContain('select')
      expect(columnIds).toContain('product_name')
      expect(columnIds).toContain('condition')
      expect(columnIds).toContain('financials')
      expect(columnIds).toContain('status')
    })

    test('has correct number of columns', () => {
      expect(activeListingColumns.length).toBe(5)
    })
  })
})
