/**
 * Pricing and currency helpers.
 * Single source of truth for KES formatting, USD/KES conversion,
 * and deposit rules. Discount math is handled purely by PostgreSQL.
 *
 * Import from '@lib/pricing'.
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
