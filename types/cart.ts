import type { ListingWithProduct } from './product'

export interface CartItem {
  // Upgraded: Now contains listing.product.name and listing.product.image
  listing: ListingWithProduct
  quantity: number
}

export interface Cart {
  items: CartItem[]

  // Aligned with the V2.1 'orders' table schema
  subtotal_kes: number // The sum of (effective_price_kes * quantity)
  shipping_fee_kes: number // Added from delivery_zones selection
  total_kes: number // subtotal + shipping

  deposit_total: number // For preorder partial payments
}
