import type { ListingRow } from './product'

export type PricingUI = {
  displayPrice: number
  strikethroughPrice: number | null
  badgeText: string | null
  badgeType: 'flash_sale' | 'deal' | 'savings' | null
}

// Dynamically pick the pricing columns.
// If the DB schema changes, this interface instantly updates!
export type DBListingPricing = Pick<
  ListingRow,
  | 'effective_price_kes'
  | 'price_kes'
  | 'local_price_kes'
  | 'discount_pct'
  | 'save_w_pedie_pct'
  | 'is_sale'
  | 'featured_deal'
>

export type BasePriceProps = {
  pricing: DBListingPricing
  className?: string
}

export type CardVariantProps = {
  variant: 'card'
} & BasePriceProps

export type DetailVariantProps = {
  variant: 'detail'
  isPreorder?: boolean
} & BasePriceProps

export type PriceDisplayProps = CardVariantProps | DetailVariantProps
