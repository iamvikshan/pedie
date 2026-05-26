import { describe, expect, test } from 'bun:test'

const SOURCE = await Bun.file('src/components/home/categoryShowcase.tsx').text()

describe('CategoryShowcase', () => {
  test('module exports the component', async () => {
    const mod = await import('@components/home/categoryShowcase')
    expect(mod.CategoryShowcase).toBeDefined()
    expect(typeof mod.CategoryShowcase).toBe('function')
  })

  test('uses CatalogCarousel', () => {
    expect(SOURCE).toContain('CatalogCarousel')
  })

  test('uses getProductFamiliesByCategory', () => {
    expect(SOURCE).toContain('getProductFamiliesByCategory')
    expect(SOURCE).not.toContain('getListingsByCategory')
  })
})
