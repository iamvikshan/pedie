import { describe, expect, test } from 'bun:test'
import { readFileSync } from 'fs'
import { resolve } from 'path'

const SOURCE = readFileSync(resolve('src/app/(store)/deals/page.tsx'), 'utf-8')

describe('Deals Page', () => {
  test('imports getPromotionListings from @data/listings', () => {
    expect(SOURCE).toContain('getPromotionListings')
    expect(SOURCE).toContain('@data/listings')
  })

  test('imports CatalogCard', () => {
    expect(SOURCE).toContain('CatalogCard')
  })

  test('has Deals as page title', () => {
    expect(SOURCE).toContain('Deals')
  })

  test('exports metadata', () => {
    expect(SOURCE).toContain('export const metadata')
  })
})
