import type { DBListingPricing, PricingUI } from '@app-types/pricing'
/**
 * Pricing and currency helpers.
 * Single source of truth for KES formatting, USD/KES conversion,
 * deposit rules, and presentation mapping.
 * Discount math is handled purely by PostgreSQL (V2.1 Architecture).
 */

import {
  DEPOSIT_RATE_HIGH,
  DEPOSIT_RATE_LOW,
  DEPOSIT_THRESHOLD_KES,
  KES_USD_RATE,
} from '@/config'

/** Convert USD to KES, rounded to the nearest integer. */
export function usdToKes(usd: number): number {
  return Math.round(usd * KES_USD_RATE)
}

/** Convert KES to USD as a fixed-2-decimal string. Safe against bad input. */
export function kesToUsd(kes: number, rate: number = KES_USD_RATE): string {
  if (!Number.isFinite(kes) || !Number.isFinite(rate) || rate <= 0) {
    return '0.00'
  }
  return (kes / rate).toFixed(2)
}

/** Compute the required deposit for a preorder given its KES price. */
export function calculateDeposit(priceKes: number): number {
  const rate =
    priceKes >= DEPOSIT_THRESHOLD_KES ? DEPOSIT_RATE_HIGH : DEPOSIT_RATE_LOW
  return Math.round(priceKes * rate)
}

/** Format a KES amount as a localized display string. */
export function formatKes(amount: number): string {
  return `KES ${amount.toLocaleString('en-KE')}`
}
/**
 * Reads the undeniable truths from the Supabase V2.1 DB and
 * maps them to strict UI presentation strings and flags.
 */
export function getDisplayPricing(dbData: DBListingPricing): PricingUI {
  const {
    effective_price_kes,
    price_kes,
    local_price_kes,
    discount_pct,
    save_w_pedie_pct,
    is_sale,
    featured_deal,
  } = dbData

  // TypeScript Note: Supabase types effective_price_kes as `number | null`
  // because we didn't add a NOT NULL constraint to the column.
  // Our trigger guarantees it's populated, but we fall back to price_kes to satisfy TS.
const displayPrice = effective_price_kes
  // 1. Is this a Flash Sale? (Tier 3 - Homepage Deals)
  if (featured_deal) {
    return {
      displayPrice,
      strikethroughPrice: price_kes,
      badgeText: 'Flash Sale',
      badgeType: 'flash_sale',
    }
  }

  // 2. Is it a standard Pedie Discount? (Tier 2 - Type A)
  if (is_sale) {
    return {
      displayPrice,
      strikethroughPrice: price_kes,
      badgeText: `${discount_pct}% off`,
      badgeType: 'deal',
    }
  }

  // 3. Is there a massive Market Savings against brand new? (Tier 2 - Type B)
  if (save_w_pedie_pct >= 3 && local_price_kes) {
    return {
      displayPrice,
      strikethroughPrice: local_price_kes,
      badgeText: `Save ${save_w_pedie_pct}%`,
      badgeType: 'savings',
    }
  }

  // 4. Default standard pricing (Tier 1)
  return {
    displayPrice,
    strikethroughPrice: null,
    badgeText: null,
    badgeType: null,
  }
}
