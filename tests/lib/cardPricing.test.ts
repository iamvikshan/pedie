import { describe, expect, test } from 'bun:test'
import { getCardPricing } from '@lib/pricing/cardPricing'

describe('getCardPricing', () => {
  test('flags a sale when sale_price_kes is strictly lower', () => {
    const r = getCardPricing({ price_kes: 100000, sale_price_kes: 80000 })
    expect(r.isSale).toBe(true)
    expect(r.effectivePrice).toBe(80000)
    expect(r.originalPrice).toBe(100000)
    expect(r.discountPct).toBe(20)
  })

  test('is not a sale when sale_price_kes is null', () => {
    const r = getCardPricing({ price_kes: 100000, sale_price_kes: null })
    expect(r.isSale).toBe(false)
    expect(r.effectivePrice).toBe(100000)
    expect(r.originalPrice).toBe(100000)
    expect(r.discountPct).toBe(0)
  })

  test('is not a sale when sale_price_kes equals price_kes', () => {
    const r = getCardPricing({ price_kes: 100000, sale_price_kes: 100000 })
    expect(r.isSale).toBe(false)
    expect(r.effectivePrice).toBe(100000)
    expect(r.discountPct).toBe(0)
  })

  test('is not a sale when sale_price_kes is higher than price_kes', () => {
    const r = getCardPricing({ price_kes: 100000, sale_price_kes: 120000 })
    expect(r.isSale).toBe(false)
    expect(r.effectivePrice).toBe(100000)
    expect(r.discountPct).toBe(0)
  })

  test('rounds discount percentage to the nearest integer', () => {
    // 100000 -> 66667 is ~33.333% off, rounds to 33
    const r = getCardPricing({ price_kes: 100000, sale_price_kes: 66667 })
    expect(r.isSale).toBe(true)
    expect(r.discountPct).toBe(33)
  })

  test('guards against zero or negative list price', () => {
    const r = getCardPricing({ price_kes: 0, sale_price_kes: null })
    expect(r.isSale).toBe(false)
    expect(r.effectivePrice).toBe(0)
    expect(r.originalPrice).toBe(0)
    expect(r.discountPct).toBe(0)
  })

  test('rejects non-finite sale prices', () => {
    const r = getCardPricing({
      price_kes: 100000,
      sale_price_kes: Number.NaN,
    })
    expect(r.isSale).toBe(false)
    expect(r.effectivePrice).toBe(100000)
  })

  test('clamps discount within 0..100 for a full giveaway', () => {
    const r = getCardPricing({ price_kes: 100000, sale_price_kes: 0 })
    expect(r.isSale).toBe(true)
    expect(r.discountPct).toBe(100)
  })
})
