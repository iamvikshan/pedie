import { describe, expect, test } from 'bun:test'
import {
  calculateDeposit,
  formatKes,
  getDisplayPricing,
  usdToKes,
} from '@lib/pricing'
import { DEPOSIT_THRESHOLD_KES, KES_USD_RATE } from '@/config'

describe('usdToKes', () => {
  test('converts USD to KES at rate 130', () => {
    expect(usdToKes(100)).toBe(100 * KES_USD_RATE)
  })

  test('rounds to nearest integer', () => {
    expect(usdToKes(10.5)).toBe(Math.round(10.5 * KES_USD_RATE))
  })

  test('handles zero', () => {
    expect(usdToKes(0)).toBe(0)
  })
})

describe('calculateDeposit', () => {
  test('returns 5% for items under KES 70,000', () => {
    expect(calculateDeposit(50_000)).toBe(2500)
  })

  test('returns 10% for items at KES 70,000', () => {
    expect(calculateDeposit(DEPOSIT_THRESHOLD_KES)).toBe(7000)
  })

  test('returns 10% for items above KES 70,000', () => {
    expect(calculateDeposit(100_000)).toBe(10_000)
  })

  test('handles small amounts', () => {
    expect(calculateDeposit(1000)).toBe(50)
  })
})

describe('formatKes', () => {
  test('formats amount with KES prefix', () => {
    const result = formatKes(50000)
    expect(result).toStartWith('KES ')
    expect(result).toContain('50')
  })

  test('formats zero', () => {
    expect(formatKes(0)).toBe('KES 0')
  })
})

describe('getDisplayPricing', () => {
  test('returns standard pricing when there is no sale or market savings', () => {
    const result = getDisplayPricing({
      effective_price_kes: 80000,
      price_kes: 80000,
      local_price_kes: 82000,
      discount_pct: 0,
      save_w_pedie_pct: 2,
      is_sale: false,
      featured_deal: false,
    })
    expect(result).toEqual({
      displayPrice: 80000,
      strikethroughPrice: null,
      badgeText: null,
      badgeType: null,
    })
  })

  test('returns Flash Sale when featured_deal is true and is_sale is true', () => {
    const result = getDisplayPricing({
      effective_price_kes: 75000,
      price_kes: 80000,
      local_price_kes: null,
      discount_pct: 6,
      save_w_pedie_pct: 0,
      is_sale: true,
      featured_deal: true,
    })
    expect(result).toEqual({
      displayPrice: 75000,
      strikethroughPrice: 80000,
      badgeText: 'Flash Sale',
      badgeType: 'flash_sale',
    })
  })

  test('returns savings and skips Flash Sale if featured_deal is true but is_sale is false', () => {
    const result = getDisplayPricing({
      effective_price_kes: 80000,
      price_kes: 80000,
      local_price_kes: 100000,
      discount_pct: 0,
      save_w_pedie_pct: 20,
      is_sale: false,
      featured_deal: true,
    })
    expect(result).toEqual({
      displayPrice: 80000,
      strikethroughPrice: 100000,
      badgeText: '-20%',
      badgeType: 'savings',
    })
  })

  test('returns standard discount when is_sale is true but featured_deal is false', () => {
    const result = getDisplayPricing({
      effective_price_kes: 75000,
      price_kes: 80000,
      local_price_kes: null,
      discount_pct: 6,
      save_w_pedie_pct: 0,
      is_sale: true,
      featured_deal: false,
    })
    expect(result).toEqual({
      displayPrice: 75000,
      strikethroughPrice: 80000,
      badgeText: '-6%',
      badgeType: 'deal',
    })
  })
})
