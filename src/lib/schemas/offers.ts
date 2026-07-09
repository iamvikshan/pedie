import { z } from "zod"
import {
  publicColorDictionaryRowSchema,
  publicOffersRowSchema,
  publicProductsRowSchema,
  publicVwStorefrontOfferGridRowSchema,
  publicVwStorefrontPdpRowSchema,
  publicCategoriesRowSchema,
  publicBrandsRowSchema,
  publicConditionGradeSchema,
} from "@app-types/supazod"

// Compose the activeOffer schema natively from publicOffersRowSchema and publicVwStorefrontOfferGridRowSchema
export const activeOfferAirlockSchema = publicOffersRowSchema
  .pick({
    sku: true,
    condition: true,
    battery_health: true,
    list_price: true,
    msrp: true,
    includes: true,
    notes: true,
    images: true,
  })
  .extend({
    offer_id: publicOffersRowSchema.shape.id,
    inventory_level: publicOffersRowSchema.shape.quantity,
    price: publicVwStorefrontOfferGridRowSchema.shape.price,
    discount_pct: publicVwStorefrontOfferGridRowSchema.shape.discount_pct,
    market_savings_pct:
      publicVwStorefrontOfferGridRowSchema.shape.market_savings_pct,
    primary_badge_type:
      publicVwStorefrontOfferGridRowSchema.shape.primary_badge_type,
    primary_badge_pct:
      publicVwStorefrontOfferGridRowSchema.shape.primary_badge_pct,
  })

export type ActiveOfferAirlock = z.infer<typeof activeOfferAirlockSchema>

// Compose sibling variant schema natively from publicProductsRowSchema
export const siblingVariantAirlockSchema = publicProductsRowSchema
  .pick({
    slug: true,
    storage: true,
    color: true,
    image: true,
  })
  .extend({
    product_id: publicProductsRowSchema.shape.id,
    color_hex: publicVwStorefrontPdpRowSchema.shape.color_hex,
    is_light: publicColorDictionaryRowSchema.shape.is_light
      .nullable()
      .optional(),
    min_price: publicVwStorefrontOfferGridRowSchema.shape.price,
  })

export type SiblingVariantAirlock = z.infer<typeof siblingVariantAirlockSchema>

// Catalog filters schema composed entirely of pure database sub-schemas
export const catalogFiltersSchema = z.object({
  category: z.array(publicCategoriesRowSchema.shape.slug).optional(),
  brand: z.array(publicBrandsRowSchema.shape.slug).optional(),
  condition: z.array(publicConditionGradeSchema).optional(),
  storage: z.array(publicProductsRowSchema.shape.storage).optional(),
  color_family: z.array(publicColorDictionaryRowSchema.shape.family).optional(),
  priceMin: publicOffersRowSchema.shape.list_price.optional(),
  priceMax: publicOffersRowSchema.shape.list_price.optional(),
})

export type CatalogFilters = z.infer<typeof catalogFiltersSchema>
