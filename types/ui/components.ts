import { z } from "zod"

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
