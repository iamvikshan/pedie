import { z } from "zod"
import { publicOffersRowSchema } from "../supazod"

// ============================================================================
// 1. PRICING UI SCHEMAS & TYPES
// ============================================================================

// Optional properties (never null) for the UI Presentation schema
export const pricingUISchema = z
  .object({
    displayPrice: z.number().positive(),
    strikethroughPrice: z.number().positive().nullish(), // Nullish for clean RSC transfer
    badgeText: z.string().nullish(),
    badgeType: z.enum(["flash_sale", "deal", "savings"]).nullish(),
  })
  .strict()

export type PricingUI = z.infer<typeof pricingUISchema>

// ============================================================================
// 2. PRICE DISPLAY COMPONENT PROPS SCHEMAS & TYPES
// ============================================================================

export const basePricePropsSchema = z
  .object({
    pricing: publicOffersRowSchema,
    className: z.string().optional(),
  })
  .strict()

export type BasePriceProps = z.infer<typeof basePricePropsSchema>

export const cardVariantPropsSchema = z
  .object({
    pricing: publicOffersRowSchema,
    className: z.string().optional(),
    variant: z.literal("card"),
  })
  .strict()

export type CardVariantProps = z.infer<typeof cardVariantPropsSchema>

export const detailVariantPropsSchema = z
  .object({
    pricing: publicOffersRowSchema,
    className: z.string().optional(),
    variant: z.literal("detail"),
    isPreorder: z.boolean().optional(),
  })
  .strict()

export type DetailVariantProps = z.infer<typeof detailVariantPropsSchema>

// Discriminated union to prevent prop-collision or invalid state combinations
export const priceDisplayPropsSchema = z.discriminatedUnion("variant", [
  cardVariantPropsSchema,
  detailVariantPropsSchema,
])

export type PriceDisplayProps = z.infer<typeof priceDisplayPropsSchema>
