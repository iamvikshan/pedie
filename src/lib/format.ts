const numberFormatter = new Intl.NumberFormat("en-KE", {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
})

export function formatPrice(amount: number): string {
  return `KES ${numberFormatter.format(amount)}`
}

export type PricingUI = {
  displayPrice: number
  strikethroughPrice: number | null
  badgeText: string | null
  badgeType: "flash_sale" | "deal" | "savings" | null
}

export type DbPricingFields = {
  sale_price: number
  list_price?: number | null
  msrp?: number | null
  primary_badge_type?: string | null
  primary_badge_pct?: number | null
  discount_badge?: string | null | undefined
  // DB-computed savings vs new (msrp - sale_price), emitted by get_pdp_data. Rendered
  // verbatim — the client never derives these (Law 1: no client-side price math).
  savings_amount?: number | null
  savings_pct?: number | null
}

/**
 * Reads the undeniable truths from the Supabase V2.1 DB and
 * maps them to strict UI presentation strings and flags.
 */
export function getDisplayPricing(dbData: DbPricingFields): PricingUI {
  const {
    sale_price,
    list_price,
    msrp,
    primary_badge_type,
    primary_badge_pct,
    discount_badge,
  } = dbData

  const displayPrice = sale_price
  let strikethroughPrice: number | null = null
  let badgeText: string | null = null
  let badgeType: "flash_sale" | "deal" | "savings" | null = null

  if (
    primary_badge_type === "flash_sale" ||
    primary_badge_type === "sale" ||
    primary_badge_type === "deal"
  ) {
    strikethroughPrice = list_price ?? null
    badgeType = primary_badge_type === "flash_sale" ? "flash_sale" : "deal"
    if (primary_badge_pct && primary_badge_pct > 0) {
      badgeText = `-${primary_badge_pct}%`
    } else if (discount_badge) {
      badgeText = discount_badge
    }
  } else if (primary_badge_type === "savings") {
    strikethroughPrice = msrp ?? null
    badgeType = "savings"
    if (primary_badge_pct && primary_badge_pct > 0) {
      badgeText = `-${primary_badge_pct}%`
    }
  }

  return {
    displayPrice,
    strikethroughPrice,
    badgeText,
    badgeType,
  }
}
