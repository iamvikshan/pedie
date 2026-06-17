import type { Database } from './database'
import { z } from 'zod'
import { listingWithProductSchema, productWithBrandSchema } from './schemas'
export type CategoryWithChildren = Category & {
  children: Category[]
}

// ============================================================================
// 1. CORE ROW TYPES (Auto-Syncs with Supabase)
// ============================================================================
export type Brand = Database['public']['Tables']['brands']['Row']
export type Category = Database['public']['Tables']['categories']['Row']
export type Product = Database['public']['Tables']['products']['Row']
export type Promotion = Database['public']['Tables']['promotions']['Row']

// ============================================================================
// 2. ENUMS
// ============================================================================
export type ConditionGrade = Database['public']['Enums']['condition_grade']
export type ListingStatus = Database['public']['Enums']['listing_status']

// ============================================================================
// 3. AGGREGATE & JOINED TYPES (Inferred dynamically from Zod contract boundaries)
// ============================================================================

// CategoryWithChildren is imported directly from schemas.ts to avoid circularity

export type ListingRow = Database['public']['Tables']['listings']['Row'] // The raw DB row

export type ProductWithBrand = z.infer<typeof productWithBrandSchema>

export type Listing = z.infer<typeof listingWithProductSchema>

/**
 * A product with all its available listings grouped as a "family".
 * Used on the Product Detail Page and Category Showcase Grids.
 */
export type ProductFamily = {
  product: ProductWithBrand
  listings: Listing[]
  representative: Listing
  variantCount: number
}
