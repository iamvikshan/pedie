import { z } from "zod"
import {
  publicBrandsRowSchema,
  publicCategoriesRowSchema,
  publicConditionGradeSchema,
  publicProductsRowSchema,
  publicPromotionsRowSchema,
} from "./supazod"

// ============================================================================
// 1. JSONB SCHEMA SPEC INTERCEPTION (Phase 2.2 Strict Specs)
// ============================================================================

export const productSpecsSchema = z.record(
  z.string(),
  z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]),
)

export const strictProductRowSchema = publicProductsRowSchema.extend({
  specs: productSpecsSchema.nullable(),
})

// Convenience aliases for backward compatibility
export const productRowSchema = strictProductRowSchema
export const brandRowSchema = publicBrandsRowSchema
export const categoryRowSchema = publicCategoriesRowSchema

// ============================================================================
// 2. BASE ROW TYPES (Auto-Inferred)
// ============================================================================

export type Brand = z.infer<typeof publicBrandsRowSchema>
export type Category = z.infer<typeof publicCategoriesRowSchema>
export type Product = z.infer<typeof strictProductRowSchema>
export type ListingRow = Record<string, unknown>
export type Promotion = z.infer<typeof publicPromotionsRowSchema>

// ============================================================================
// 3. ENUMS
// ============================================================================

export type ConditionGrade = z.infer<typeof publicConditionGradeSchema>
export type ListingStatus = string
export type ListingType = string

// ============================================================================
// 4. COMPOSITE RELATIONAL SCHEMAS
// ============================================================================

export const productWithBrandSchema = strictProductRowSchema
  .omit({
    created_at: true,
    updated_at: true,
    fts: true,
  })
  .extend({
    brand: publicBrandsRowSchema.omit({
      created_at: true,
      updated_at: true,
    }),
    category: publicCategoriesRowSchema
      .omit({
        created_at: true,
        updated_at: true,
      })
      .nullable()
      .optional(),
  })

export const listingWithProductSchema = z.object({
  id: z.string(),
  sku: z.string(),
  product_id: z.string(),
  images: z.array(z.string()).nullable(),
  condition: publicConditionGradeSchema,
  storage: z.string().nullable(),
  color_family: z.string().nullable(),
  color_hex: z.string().nullable().optional(),
  retail_price: z.number(),
  checkout_price: z.number(),
  msrp: z.number().nullable(),
  is_sale: z.boolean(),
  featured_deal: z.boolean(),
  discount_pct: z.number().nullable(),
  save_w_pedie_pct: z.number().nullable(),
  status: z.string(),
  listing_type: z.string(),
  quantity: z.number(),
  created_at: z.string(),
  updated_at: z.string(),
  product: productWithBrandSchema,
})

export const categoryWithChildrenSchema = publicCategoriesRowSchema.extend({
  children: z.array(publicCategoriesRowSchema),
})

// ============================================================================
// 5. COMPOSITE RELATIONAL TYPES
// ============================================================================

export type ProductWithBrand = z.infer<typeof productWithBrandSchema>
export type Listing = z.infer<typeof listingWithProductSchema>
export type CategoryWithChildren = z.infer<typeof categoryWithChildrenSchema>

export type ProductFamily = {
  product: ProductWithBrand
  listings: Listing[]
  representative: Listing
  variantCount: number
}

// ============================================================================
// 6. PRICING DISPLAY MODELS
// ============================================================================

export type PricingUI = {
  displayPrice: number
  strikethroughPrice: number | null
  badgeText: string | null
  badgeType: "flash_sale" | "deal" | "savings" | null
}

export type DBListingPricing = {
  checkout_price: number
  retail_price: number
  msrp: number | null
  discount_pct: number | null
  save_w_pedie_pct: number | null
  is_sale: boolean
  featured_deal: boolean
}

export type BasePriceProps = {
  pricing: DBListingPricing
  className?: string
}

export type CardVariantProps = { variant: "card" } & BasePriceProps
export type DetailVariantProps = {
  variant: "detail"
  isPreorder?: boolean
} & BasePriceProps
export type PriceDisplayProps = CardVariantProps | DetailVariantProps

// ============================================================================
// 7. ABSOLUTE MUTATION BOUNDARY SCHEMAS (Centralized from src/lib/data)
// ============================================================================

// Brand Mutations
export const brandCreateSchema = publicBrandsRowSchema
  .omit({
    id: true,
    created_at: true,
    updated_at: true,
  })
  .extend({
    name: z.string().min(1).max(100),
    slug: z
      .string()
      .min(1)
      .max(100)
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
        message:
          "Slug must be lowercase alphanumeric characters and hyphens only",
      }),
    website: z
      .string()
      .nullish()
      .refine(
        val =>
          typeof val !== "string" ||
          val.startsWith("http://") ||
          val.startsWith("https://"),
        { message: "Website URL must start with http:// or https://" },
      ),
  })

export const brandUpdateSchema = brandCreateSchema.partial()

// Category Mutations
export const categoryCreateSchema = publicCategoriesRowSchema
  .omit({
    id: true,
    created_at: true,
    updated_at: true,
  })
  .extend({
    name: z.string().min(1),
    slug: z.string().min(1),
    image: z.url().nullish(),
  })

export const categoryUpdateSchema = categoryCreateSchema.partial()

// Product Mutations (Uses specs-intercepted Product schema)
export const productCreateSchema = strictProductRowSchema
  .omit({
    id: true,
    created_at: true,
    updated_at: true,
    average_rating: true,
    review_count: true,
    fts: true,
  })
  .extend({
    brand_id: z.uuid(),
    name: z.string().min(1),
    slug: z.string().min(1),
    image: z.string().nullish(),
  })

export const productUpdateSchema = productCreateSchema.partial()

// Listing Mutations
const baseListingSchema = z.object({
  product_id: z.string(),
  retail_price: z.number().positive(),
  sku: z.string().min(1),
  quantity: z.number().int().nonnegative().optional().default(1),
  status: z.string().optional().default("draft"),
  listing_type: z.string().optional().default("standard"),
  color: z.string().nullable().optional(),
  color_family: z.string().nullable().optional(),
  storage: z.string().nullable().optional(),
  condition: publicConditionGradeSchema.optional(),
  images: z.array(z.string()).nullable().optional(),
  msrp: z.number().nullable().optional(),
  admin_notes: z.string().nullable().optional(),
  landed_cost: z.number().nullable().optional(),
  featured_override: z.boolean().nullable().optional(),
})

export const listingCreateSchema = baseListingSchema
export const listingUpdateSchema = baseListingSchema.partial()
