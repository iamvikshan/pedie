import { z } from 'zod'

const conditionGradeEnum = z.enum([
  'new',
  'premium',
  'excellent',
  'good',
  'acceptable',
  'for_parts',
])

const listingStatusEnum = z.enum([
  'draft',
  'active',
  'reserved',
  'sold',
  'returned',
  'archived',
])

const listingTypeEnum = z.enum([
  'standard',
  'preorder',
  'affiliate',
  'referral',
])

const ingestModeEnum = z.enum(['download', 'hotlink']).default('hotlink')

// 1. Brand payload schema
export const upsertBrandSchema = z.object({
  action: z.literal('upsert_brand'),
  name: z.string().min(1),
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9-_]+$/),
  logo: z.string().nullish(),
  website: z.string().nullish(),
  sort_order: z.number().int().nonnegative().default(0),
})

// 2. Category payload schema
export const upsertCategorySchema = z.object({
  action: z.literal('upsert_category'),
  name: z.string().min(1),
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9-_]+$/),
  description: z.string().nullish(),
  image: z.string().nullish(),
  parent_slug: z.string().nullish(),
  sort_order: z.number().int().nonnegative().default(0),
})

// 3. Product payload schema
export const upsertProductSchema = z.object({
  action: z.literal('upsert_product'),
  brand_slug: z.string().min(1),
  category_slugs: z.array(z.string()).default([]),
  name: z.string().min(1),
  slug: z
    .string()
    .min(1)
    .regex(/^[a-z0-9-_]+$/),
  description: z.string().nullish(),
  specs: z.record(z.string(), z.unknown()).default({}),
  image: z.string().nullish(),
})

// 4. Listing payload schema
export const upsertListingSchema = z.object({
  action: z.literal('upsert_listing'),
  product_slug: z.string().min(1),
  sku: z.string().nullish(),
  condition: conditionGradeEnum.default('good'),
  color: z.string().nullish(),
  color_family: z.string().nullish(),
  storage: z.string().nullish(),
  ram: z.string().nullish(),
  battery_health: z.number().int().min(0).max(100).nullish(),
  cost_kes: z.number().positive().nullish(),
  local_price_kes: z.number().positive().nullish(),
  price_kes: z.number().positive(),
  sale_price_kes: z.number().positive().nullish(),
  images: z.array(z.string()).default([]),
  quantity: z.number().int().positive().default(1),
  listing_type: listingTypeEnum.default('standard'),
  status: listingStatusEnum.default('draft'),
  admin_notes: z.string().nullish(),
  notes: z.array(z.string()).default([]),
  includes: z.array(z.string()).default([]),
  source: z.string().nullish(),
  source_url: z.string().nullish(),
  ingest_mode: ingestModeEnum,
})

// 5. Media ingestion schema
export const appendMediaSchema = z.object({
  action: z.literal('append_media'),
  entity_type: z.enum(['brand', 'category', 'product', 'listing']),
  identifier: z.string().min(1),
  urls: z.array(z.string().min(1)).min(1),
  ingest_mode: ingestModeEnum,
})

// Unified PIM action schema
export const pimActionSchema = z.discriminatedUnion('action', [
  upsertBrandSchema,
  upsertCategorySchema,
  upsertProductSchema,
  upsertListingSchema,
  appendMediaSchema,
])

export const pimBatchSchema = z.array(pimActionSchema)

export type PimPayload = z.infer<typeof pimActionSchema>
export type PimBatchPayload = z.infer<typeof pimBatchSchema>
