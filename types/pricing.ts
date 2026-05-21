import { Database } from "./database";

export interface PricingUI {
  displayPrice: number
  strikethroughPrice: number | null
  badgeText: string | null
  badgeType: 'flash_sale' | 'deal' | 'savings' | null
}

export type ListingRow = Database['public']['Tables']['listings']['Row']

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

export interface BasePriceProps {
  pricing: DBListingPricing
  className?: string
}

export interface CardVariantProps extends BasePriceProps {
  variant: 'card'
}

export interface DetailVariantProps extends BasePriceProps {
  variant: 'detail'
  isPreorder?: boolean
}

export type PriceDisplayProps = CardVariantProps | DetailVariantProps

