import type { PublicOffersRow } from "@app-types/supazod"

export type PricingUI = {
  displayPrice: number
  strikethroughPrice: number | null
  badgeText: string | null
  badgeType: "flash_sale" | "deal" | "savings" | null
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
  if (featured_deal && is_sale && discount_pct > 0) {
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
