import type { PublicOffersRow } from "@app-types/supazod"
import type { PricingUI } from "@app-types/ui/components"
import {
  DEPOSIT_RATE_HIGH,
  DEPOSIT_RATE_LOW,
  DEPOSIT_THRESHOLD_KES,
  KES_USD_RATE,
} from "@/config"

/** Convert USD to KES, rounded to the nearest integer. */
export function usdToKes(usd: number): number {
  return Math.round(usd * KES_USD_RATE)
}

/** Convert KES to USD as a fixed-2-decimal string. Safe against bad input. */
export function kesToUsd(kes: number, rate: number = KES_USD_RATE): string {
  if (!Number.isFinite(kes) || !Number.isFinite(rate) || rate <= 0) {
    return "0.00"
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
  return `KES ${amount.toLocaleString("en-KE")}`
}

/**
 * Reads the undeniable truths from the Supabase V2.1 DB and
 * maps them to strict UI presentation strings and flags.
 */
export function getDisplayPricing(
  dbData: Pick<
    PublicOffersRow,
    "checkout_price" | "retail_price" | "msrp" | "is_sale" | "featured_deal"
  >,
): PricingUI {
  const { checkout_price, retail_price, msrp, is_sale, featured_deal } = dbData

  const displayPrice = checkout_price

  // Calculate percentages dynamically
  const discount_pct =
    is_sale && retail_price > checkout_price
      ? Math.round(((retail_price - checkout_price) / retail_price) * 100)
      : 0

  const save_w_pedie_pct =
    msrp != null && msrp > 0 && msrp > checkout_price
      ? Math.round(((msrp - checkout_price) / msrp) * 100)
      : 0

  // 1. Is this a Flash Sale? (Tier 3 - Homepage Deals)
  if (featured_deal && is_sale) {
    return {
      displayPrice,
      strikethroughPrice: retail_price,
      badgeText: "Flash Sale",
      badgeType: "flash_sale",
    }
  }

  // 2. Is it a standard Pedie Discount? (Tier 2 - Type A)
  if (is_sale && discount_pct > 0) {
    return {
      displayPrice,
      strikethroughPrice: retail_price,
      badgeText: `-${discount_pct}%`,
      badgeType: "deal",
    }
  }

  // 3. Is there a massive Market Savings against brand new? (Tier 2 - Type B)
  if (save_w_pedie_pct >= 3 && msrp) {
    return {
      displayPrice,
      strikethroughPrice: msrp,
      badgeText: `-${save_w_pedie_pct}%`,
      badgeType: "savings",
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
