import type { Database } from './database'

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

/** Derived from the database enum — single source of truth */
export type ConditionGrade = Database['public']['Enums']['condition_grade']
/** Derived from the database enum — single source of truth */
export type ListingStatus = Database['public']['Enums']['listing_status']
/** Derived from the database enum — single source of truth */
export type ListingType = Database['public']['Enums']['listing_type']

export type Brand = {
  id: string
  name: string
  slug: string
  logo: string | null
  website: string | null
  is_active: boolean
  sort_order: number
}

export type Category = {
  id: string
  name: string
  slug: string
  description: string | null
  image: string | null
  is_active: boolean
  parent_id: string | null
  sort_order: number
}

export type Product = {
  id: string
  brand_id: string
  name: string
  slug: string
  description: string | null
  key_features: string[] | null
  image: string | null
  specs: Json | null
  average_rating: number
  review_count: number
  is_active: boolean
  fts: unknown
}

export type Listing = {
  id: string
  sku: string
  product_id: string
  condition: ConditionGrade
  color: string | null
  color_family: string | null
  storage: string | null
  ram: string | null
  battery_health: number | null
  cost_kes: number | null
  local_price_kes: number | null
  price_kes: number
  sale_price_kes: number | null
  effective_price_kes: number
  discount_pct: number
  save_w_pedie_pct: number
  is_sale: boolean
  featured_deal: boolean
  featured_override: boolean | null
  images: string[] | null
  quantity: number
  listing_type: ListingType
  status: ListingStatus
  notes: string[] | null
  includes: string[] | null
  source: string | null
  source_url: string | null
}

export type Promotion = {
  id: string
  name: string
  listing_sku: string | null
  discount_amount_kes: number | null
  starts_at: string
  ends_at: string
  is_active: boolean
}

export type CategoryWithChildren = Category & {
  children: Category[]
}

export type ProductCategory = {
  product_id: string
  category_id: string
  is_primary: boolean
}

export type ProductWithBrand = Product & {
  brand: Brand
  category?: Category | null
}

/** A listing joined with its product and brand info */
export interface ListingWithProduct extends Listing {
  product: ProductWithBrand
}

/** A product with all its available listings grouped as a "family" */
export interface ProductFamily {
  product: ProductWithBrand
  listings: Listing[]
  representative: Listing
  variantCount: number
}
