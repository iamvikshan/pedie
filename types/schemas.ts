import { z } from 'zod'
import type { Database } from './database'

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export const jsonSchema: z.ZodType<Json> = z.lazy(() =>
  z.union([
    z.string(),
    z.number(),
    z.boolean(),
    z.null(),
    z.array(jsonSchema),
    z.record(z.string(), jsonSchema),
  ])
)

type BrandRow = Database['public']['Tables']['brands']['Row']
type CategoryRow = Database['public']['Tables']['categories']['Row']
type ProductRow = Database['public']['Tables']['products']['Row']
type ListingRow = Database['public']['Tables']['listings']['Row']
type OrderRow = Database['public']['Tables']['orders']['Row']
type OrderItemRow = Database['public']['Tables']['order_items']['Row']

// ============================================================================
// 1. BASE DATABASE TABLE CONTRACTS (Enforced by satisfies operator)
// ============================================================================

export const brandRowSchema = z.object({
  created_at: z.string(),
  id: z.uuid(),
  is_active: z.boolean(),
  logo: z.string().nullable(),
  name: z.string(),
  slug: z.string(),
  sort_order: z.number(),
  updated_at: z.string(),
  website: z.string().nullable(),
}) satisfies z.ZodType<BrandRow>

export const categoryRowSchema = z.object({
  created_at: z.string().nullable(),
  description: z.string().nullable(),
  id: z.uuid(),
  image: z.string().nullable(),
  is_active: z.boolean(),
  name: z.string(),
  parent_id: z.uuid().nullable(),
  slug: z.string(),
  sort_order: z.number(),
  updated_at: z.string().nullable(),
}) satisfies z.ZodType<CategoryRow>

export const productRowSchema = z.object({
  average_rating: z.number().nullable(),
  brand_id: z.uuid(),
  created_at: z.string().nullable(),
  description: z.string().nullable(),
  fts: z.unknown(), // Postgres Full Text Search column
  id: z.uuid(),
  image: z.string().nullable(),
  is_active: z.boolean(),
  name: z.string(),
  review_count: z.number().nullable(),
  slug: z.string(),
  specs: jsonSchema.nullable(),
  updated_at: z.string().nullable(),
}) satisfies z.ZodType<ProductRow>

export const listingRowSchema = z.object({
  admin_notes: z.string().nullable(),
  battery_health: z.number().nullable(),
  checkout_price: z.number(),
  color: z.string().nullable(),
  color_family: z.string().nullable(),
  color_hex: z.string().nullable(),
  condition: z.enum([
    'new',
    'premium',
    'excellent',
    'good',
    'acceptable',
    'for_parts',
  ] as const),
  created_at: z.string().nullable(),
  discount_pct: z.number(),
  featured_deal: z.boolean(),
  featured_override: z.boolean().nullable(),
  gross_margin_pct: z.number().nullable(),
  id: z.uuid(),
  images: z.array(z.string()).nullable(),
  includes: z.array(z.string()).nullable(),
  is_sale: z.boolean(),
  landed_cost: z.number().nullable(),
  listing_type: z.enum([
    'standard',
    'preorder',
    'affiliate',
    'referral',
  ] as const),
  msrp: z.number().nullable(),
  notes: z.array(z.string()).nullable(),
  product_id: z.uuid(),
  quantity: z.number(),
  retail_price: z.number(),
  sale_price: z.number().nullable(),
  save_w_pedie_pct: z.number(),
  sku: z.string(),
  source: z.string().nullable(),
  source_url: z.string().nullable(),
  status: z.enum([
    'draft',
    'active',
    'reserved',
    'sold',
    'returned',
    'archived',
  ] as const),
  storage: z.string().nullable(),
  updated_at: z.string().nullable(),
}) satisfies z.ZodType<ListingRow>

// ============================================================================
// 2. COMPOSITE RELATIONAL CONTRACTS (Zod Composition)
// ============================================================================

export const productWithBrandSchema = productRowSchema.extend({
  brand: brandRowSchema,
  category: categoryRowSchema.nullable().optional(),
})

export const listingWithProductSchema = listingRowSchema.extend({
  product: productWithBrandSchema,
})

export const categoryWithChildrenSchema = categoryRowSchema.extend({
  children: z.array(categoryRowSchema),
})

export type CategoryWithChildren = z.infer<typeof categoryWithChildrenSchema>

// ============================================================================
// 3. ORDER PIPELINE CONTRACTS (Phase 10.4)
// ============================================================================

export const addressSchema = z.object({
  street: z.string().min(1),
  city: z.string().min(1),
  county: z.string().min(1),
  postal_code: z.string().optional(),
  country: z.string().default('Kenya'),
})

export const shippingAddressSchema = addressSchema.extend({
  full_name: z.string().min(1),
  phone: z.string().min(1),
  notes: z.string().nullable().optional(),
})

export const orderRowSchema = z.object({
  balance_due_kes: z.number().nullable(),
  created_at: z.string().nullable(),
  deposit_amount_kes: z.number().nullable(),
  id: z.uuid(),
  notes: z.string().nullable(),
  payment_method: z.enum(['mpesa', 'paypal'] as const).nullable(),
  shipping_address: shippingAddressSchema,
  shipping_fee_kes: z.number().nullable(),
  shipping_zone_id: z.uuid().nullable(),
  status: z.enum([
    'pending',
    'confirmed',
    'processing',
    'shipped',
    'delivered',
    'cancelled',
    'refunded',
  ] as const),
  subtotal_kes: z.number(),
  total_kes: z.number(),
  tracking_info: jsonSchema.nullable(),
  updated_at: z.string().nullable(),
  user_id: z.uuid(),
}) satisfies z.ZodType<OrderRow>

export const orderItemRowSchema = z.object({
  created_at: z.string().nullable(),
  deposit_kes: z.number(),
  id: z.uuid(),
  listing_sku: z.string().nullable(),
  listing_snapshot: jsonSchema.nullable(),
  order_id: z.uuid(),
  product_name: z.string(),
  quantity: z.number(),
  savings_kes: z.number(),
  unit_price_kes: z.number(),
  variant_summary: z.string().nullable(),
}) satisfies z.ZodType<OrderItemRow>

export const orderItemWithListingSchema = orderItemRowSchema.extend({
  listing: z
    .object({
      sku: z.string(),
      images: z.array(z.string()).nullable(),
      product: z
        .object({
          name: z.string(),
          image: z.string().nullable(),
        })
        .nullable(),
    })
    .nullable(),
})

export const orderWithItemsAndMediaSchema = orderRowSchema.extend({
  order_items: z.array(orderItemWithListingSchema),
})

// ============================================================================
// 4. INGESTION & SOURCING CONTRACTS (Phase 10.5)
// ============================================================================

export const scrapedListingSchema = z.object({
  title: z.string(),
  raw_condition: z.string().nullable().optional().default('good'),
  price_usd: z.number().nullable().optional(),
  price_kes: z.number().nullable().optional(),
  storage: z.string().nullable().optional(),
  color: z.string().nullable().optional(),
  carrier: z.string().nullable().optional(),
  battery_health: z.number().min(0).max(100).nullable().optional(),
  source_url: z.string().nullable().optional().default(''),
})

export const sheetRowSchema = z.object({
  sku: z.string().optional(),
  brand: z.string().min(1),
  model: z.string().min(1),
  category: z.string().min(1),
  condition_grade: z.string().optional().default('good'),
  storage: z.string().nullable().optional(),
  color: z.string().nullable().optional(),
  color_family: z.string().nullable().optional(),
  ram: z.string().nullable().optional(),
  battery_health: z.string().nullable().optional(),
  cost_kes: z.string().nullable().optional(),
  local_price_kes: z.string().nullable().optional(),
  price_kes: z.string().nullable().optional(),
  sale_price_kes: z.string().nullable().optional(),
  notes: z.string().nullable().optional(),
  includes: z.string().nullable().optional(),
  images: z.string().nullable().optional(),
  source: z.string().nullable().optional(),
  source_url: z.string().nullable().optional(),
  status: z.string().optional(),
  listing_type: z.string().optional(),
  admin_notes: z.string().nullable().optional(),
})

export const sheetBrandRowSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  logo_url: z.string().nullable().optional(),
  website_url: z.string().nullable().optional(),
  is_active: z.string().optional().default('true'),
  sort_order: z.string().optional().default('0'),
})

export const sheetCategoryRowSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().nullable().optional(),
  image_url: z.string().nullable().optional(),
  parent_id: z.string().nullable().optional(),
  is_active: z.string().optional().default('true'),
  sort_order: z.string().optional().default('0'),
})

export const sheetPromotionRowSchema = z.object({
  name: z.string().min(1),
  listing_sku: z.string().nullable().optional(),
  discount_amount_kes: z.string().nullable().optional(),
  starts_at: z.string().nullable().optional(),
  ends_at: z.string().nullable().optional(),
  is_active: z.string().optional().default('true'),
})

export const stagedListingPayloadSchema = z.object({
  product_id: z.uuid(),
  product_slug: z.string().min(1),
  brand_slug: z.string().min(1),
  title: z.string().min(1),
  condition: z.enum([
    'new',
    'premium',
    'excellent',
    'good',
    'acceptable',
    'for_parts',
  ] as const),
  color: z.string().nullable(),
  color_family: z.string().nullable(),
  storage: z.string().nullable(),
  battery_health: z.number().nullable(),
  landed_cost: z.number().nonnegative(),
  retail_price: z.number().positive(),
  images: z.array(z.string()),
  source: z.string().min(1),
  source_url: z.string().nullable(),
  price_usd: z.number().nonnegative(),
})

export const adminOrderRowSchema = orderRowSchema.extend({
  profile: z
    .object({
      first_name: z.string().nullable(),
      last_name: z.string().nullable(),
    })
    .nullable(),
})
