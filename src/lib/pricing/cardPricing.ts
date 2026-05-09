import { calculateDiscount } from '@lib/pricing'

export interface CardPricingInput {
  /** Original/list price in KES */
  price_kes: number
  /** Optional sale price in KES */
  sale_price_kes: number | null
}

export interface CardPricing {
  /** True only when sale_price_kes is a strictly lower, non-null number */
  isSale: boolean
  /** The price to charge the customer right now */
  effectivePrice: number
  /** The original (pre-sale) price, useful for strikethrough */
  originalPrice: number
  /** Discount percentage rounded to nearest integer, 0 when not on sale */
  discountPct: number
}

/**
 * Single source of truth for the price/sale/discount math used by every
 * product card surface. Equal-price or higher sale_price_kes is NOT a sale.
 */
export function getCardPricing(input: CardPricingInput): CardPricing {
  const { price_kes, sale_price_kes } = input
  const isSale =
    sale_price_kes != null &&
    Number.isFinite(sale_price_kes) &&
    sale_price_kes < price_kes
  const effectivePrice = isSale ? sale_price_kes : price_kes
  const discountPct = isSale ? calculateDiscount(price_kes, sale_price_kes) : 0
  return {
    isSale,
    effectivePrice,
    originalPrice: price_kes,
    discountPct,
  }
}
