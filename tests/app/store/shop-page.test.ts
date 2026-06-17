import { describe, expect, test } from 'bun:test'

// Leverage top-level await and Bun's native file API
const src = await Bun.file('src/app/(store)/shop/page.tsx').text()

describe('Shop Page', () => {
  test('file exists and is a server component (no use client directive)', () => {
    expect(src).not.toContain("'use client'")
    expect(src).not.toContain('"use client"')
  })

  test('calls getFilteredListings with null categorySlug', () => {
    expect(src).toContain('getFilteredListings(null')
  })

  test('calls getAvailableFilters with null categorySlug', () => {
    expect(src).toContain('getAvailableFilters(null')
  })

  test('renders Breadcrumbs component', () => {
    expect(src).toContain('Breadcrumbs')
    expect(src).toContain('<Breadcrumbs')
  })

  test('renders FilterSidebar component', () => {
    expect(src).toContain('FilterSidebar')
    expect(src).toContain('<FilterSidebar')
  })

  test('renders CatalogPageLayout component', () => {
    expect(src).toContain('CatalogPageLayout')
    expect(src).toContain('<CatalogPageLayout')
  })

  test('exports metadata with title containing Shop', () => {
    expect(src).toContain('export const metadata')
    expect(src).toContain('Shop All Products')
  })

  test('passes null categorySlug to FilterSidebar for shop page', () => {
    expect(src).toContain('categorySlug={null}')
  })

  test('renders SortDropdown and Pagination', () => {
    expect(src).toContain('<SortDropdown')
    expect(src).toContain('<Pagination')
  })

  test('renders ActiveFilters', () => {
    expect(src).toContain('<ActiveFilters')
  })
})
