import { z } from "zod"
import {
  publicBrandsRowSchema,
  publicCategoriesRowSchema,
  publicConditionGradeSchema,
  publicListingsRowSchema,
  publicListingStatusSchema,
  publicListingTypeSchema,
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
export const listingRowSchema = publicListingsRowSchema
export const brandRowSchema = publicBrandsRowSchema
export const categoryRowSchema = publicCategoriesRowSchema

// ============================================================================
// 2. BASE ROW TYPES (Auto-Inferred)
// ============================================================================

export type Brand = z.infer<typeof publicBrandsRowSchema>
export type Category = z.infer<typeof publicCategoriesRowSchema>
export type Product = z.infer<typeof strictProductRowSchema>
export type ListingRow = z.infer<typeof publicListingsRowSchema>
export type Promotion = z.infer<typeof publicPromotionsRowSchema>

// ============================================================================
// 3. ENUMS
// ============================================================================

export type ConditionGrade = z.infer<typeof publicConditionGradeSchema>
export type ListingStatus = z.infer<typeof publicListingStatusSchema>
export type ListingType = z.infer<typeof publicListingTypeSchema>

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

export const listingWithProductSchema = publicListingsRowSchema
  .omit({
    admin_notes: true,
    featured_override: true,
    gross_margin_pct: true,
    landed_cost: true,
  })
  .extend({
    color_hex: publicListingsRowSchema.shape.color_hex.optional(),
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

export type DBListingPricing = Pick<
  ListingRow,
  | "checkout_price"
  | "retail_price"
  | "msrp"
  | "discount_pct"
  | "save_w_pedie_pct"
  | "is_sale"
  | "featured_deal"
>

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
export const listingCreateSchema = publicListingsRowSchema
  .omit({
    id: true,
    created_at: true,
    updated_at: true,
    checkout_price: true,
    discount_pct: true,
    save_w_pedie_pct: true,
    is_sale: true,
    featured_deal: true,
    color_hex: true,
    gross_margin_pct: true,
  })
  .extend({
    product_id: z.uuid(),
    retail_price: z.number().positive(),
    sku: z.string().min(1),
    quantity: z.number().int().nonnegative().optional().default(1),
    status: publicListingStatusSchema.optional().default("draft"),
    listing_type: publicListingTypeSchema.optional().default("standard"),
  })

export const listingUpdateSchema = listingCreateSchema.partial()
