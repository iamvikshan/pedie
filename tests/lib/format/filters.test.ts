import { describe, expect, test } from 'bun:test'
import { CATALOG_PAGE_SIZE, parseCatalogParams } from '@lib/format/filters'

describe('parseCatalogParams', () => {
  test('defaults pagination to the shared catalog page size', () => {
    const { pagination } = parseCatalogParams({})

    expect(pagination.page).toBe(1)
    expect(pagination.perPage).toBe(CATALOG_PAGE_SIZE)
  })

  test('dedupes repeated filter values while preserving order', () => {
    const { filters } = parseCatalogParams({
      brand: 'apple,apple,samsung',
      storage: '128GB,128GB,256GB',
      color: 'black,black,white',
      category: 'phones,phones,tablets',
      condition: 'excellent,excellent,good',
    })

    expect(filters.brand).toEqual(['apple', 'samsung'])
    expect(filters.storage).toEqual(['128GB', '256GB'])
    expect(filters.color).toEqual(['black', 'white'])
    expect(filters.category).toEqual(['phones', 'tablets'])
    expect(filters.condition).toEqual(['excellent', 'good'])
  })
})
