import type { Database } from './database'

// ============================================================================
// 1. CORE ROW TYPES (Auto-Syncs with Supabase)
// ============================================================================
export type Brand = Database['public']['Tables']['brands']['Row']
export type Category = Database['public']['Tables']['categories']['Row']
export type Product = Database['public']['Tables']['products']['Row']
export type Promotion = Database['public']['Tables']['promotions']['Row']
export type ProductCategory =
  Database['public']['Tables']['product_categories']['Row']

// ============================================================================
// 2. ENUMS
// ============================================================================
export type ConditionGrade = Database['public']['Enums']['condition_grade']
export type ListingStatus = Database['public']['Enums']['listing_status']
export type ListingType = Database['public']['Enums']['listing_type']

// ============================================================================
// 3. AGGREGATE & JOINED TYPES (Used by UI Components)
// ============================================================================

export type CategoryWithChildren = Category & {
  children: Category[]
}

export type ListingRow = Database['public']['Tables']['listings']['Row'] // The raw DB row
export interface Listing extends ListingRow {
  // The UI object
  product: ProductWithBrand
}
export type ProductWithBrand = Product & {
  brand: Brand
  category?: Category | null
}

/** * A listing joined with its product and brand info.
 * Matches the Supabase query: '*, product:products!inner(*, brand:brands(*))'
 */
export interface ListingWithProduct extends Listing {
  product: ProductWithBrand
}

/** * A product with all its available listings grouped as a "family".
 * Used on the Product Detail Page and Category Showcase Grids.
 */
export interface ProductFamily {
  product: ProductWithBrand
  listings: Listing[]
  representative: Listing
  variantCount: number
}
