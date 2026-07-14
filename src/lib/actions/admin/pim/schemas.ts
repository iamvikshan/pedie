import {
  publicConditionGradeSchema,
  publicListingStatusSchema,
  publicListingTypeSchema,
} from "@schemas/supazod"
import { z } from "zod"

const ingestModeEnum = z.enum(["download", "hotlink"]).default("hotlink")

// 1. Brand payload schema
export const upsertBrandSchema = z.object({
  action: z.literal("upsert_brand"),
  name: z.string().min(1),
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  is_active: z.boolean().default(true),
})

// 2. Category payload schema
export const upsertCategorySchema = z.object({
  action: z.literal("upsert_category"),
  name: z.string().min(1),
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  parent_id: z.uuid().nullish(),
  is_active: z.boolean().default(true),
  show_in_nav: z.boolean().default(true),
})

// 3. ProductGroup payload schema
export const upsertProductSchema = z.object({
  action: z.literal("upsert_product"),
  name: z.string().min(1),
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  brand_id: z.uuid().nullish(),
  description: z.string().nullish(),
  is_active: z.boolean().default(true),
})

// 4. Offer/Listing payload schema
export const upsertListingSchema = z.object({
  action: z.literal("upsert_listing"),
  sku: z.string().min(1),
  product_id: z.uuid(),
  condition: publicConditionGradeSchema,
  color: z.string().min(1),
  storage: z.string().nullish(),
  battery_health: z.number().int().min(0).max(100).nullish(),
  landed_cost: z.number().nonnegative().nullish(),
  msrp: z.number().nonnegative().nullish(),
  retail_price: z.number().positive(),
  sale_price: z.number().nonnegative().nullish(),
  images: z.array(z.string()).default([]),
  quantity: z.number().int().positive().default(1),
  listing_type: publicListingTypeSchema.default("standard"),
  status: publicListingStatusSchema.default("draft"),
  admin_notes: z.string().nullish(),
  notes: z.array(z.string()).default([]),
  includes: z.array(z.string()).default([]),
  source: z.string().nullish(),
  source_url: z.string().nullish(),
  ingest_mode: ingestModeEnum,
})

// 5. Media ingestion schema
export const appendMediaSchema = z.object({
  action: z.literal("append_media"),
  entity_type: z.enum(["brand", "category", "product", "listing"]),
  identifier: z.string().min(1),
  urls: z.array(z.string().min(1)).min(1),
  ingest_mode: ingestModeEnum,
})

// Unified PIM action schema
export const pimActionSchema = z.discriminatedUnion("action", [
  upsertBrandSchema,
  upsertCategorySchema,
  upsertProductSchema,
  upsertListingSchema,
  appendMediaSchema,
])

export const pimBatchSchema = z.array(pimActionSchema)

export type PimPayload = z.infer<typeof pimActionSchema>
export type PimBatchPayload = z.infer<typeof pimBatchSchema>
