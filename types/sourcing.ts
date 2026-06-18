import { z } from "zod"

// ============================================================================
// 1. SYNC & REPLICATION TYPES
// ============================================================================

export type SyncSource = "admin" | "sheets" | "system"

export type SyncReport = {
  created: number
  updated: number
  deleted: number
  errors: number
  details: string[]
}

export type ExportOptions = {
  mode?: "additive" | "full"
  source?: SyncSource
}

export type ExportReport = {
  rows: number
  skipped: number
  errors: number
  details: string[]
  tabs?: Record<string, { rows: number; errors: number }>
}

// ============================================================================
// 2. SHEETS CSV PARSING SCHEMAS
// ============================================================================

export const sheetRowSchema = z.object({
  sku: z.string().optional(),
  brand: z.string().min(1),
  model: z.string().min(1),
  category: z.string().min(1),
  condition_grade: z.string().optional().default("good"),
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

export type SheetRow = z.infer<typeof sheetRowSchema>

export const sheetBrandRowSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  logo_url: z.string().nullable().optional(),
  website_url: z.string().nullable().optional(),
  is_active: z.string().optional().default("true"),
  sort_order: z.string().optional().default("0"),
})

export const sheetCategoryRowSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().nullable().optional(),
  image: z.string().nullable().optional(),
  parent_id: z.string().nullable().optional(),
  is_active: z.string().optional().default("true"),
  sort_order: z.string().optional().default("0"),
})

export const sheetPromotionRowSchema = z.object({
  name: z.string().min(1),
  listing_sku: z.string().nullable().optional(),
  discount_amount_kes: z.string().nullable().optional(),
  starts_at: z.string().nullable().optional(),
  ends_at: z.string().nullable().optional(),
  is_active: z.string().optional().default("true"),
})

// ============================================================================
// 3. WEB SCRAPER INGESTION SCHEMAS
// ============================================================================

export const scrapedListingSchema = z.object({
  title: z.string(),
  raw_condition: z.string().nullable().optional().default("good"),
  price_usd: z.number().nullable().optional(),
  price_kes: z.number().nullable().optional(),
  storage: z.string().nullable().optional(),
  color: z.string().nullable().optional(),
  carrier: z.string().nullable().optional(),
  battery_health: z.number().min(0).max(100).nullable().optional(),
  source_url: z.string().nullable().optional().default(""),
})

export const stagedListingPayloadSchema = z.object({
  product_id: z.uuid(),
  product_slug: z.string().min(1),
  brand_slug: z.string().min(1),
  title: z.string().min(1),
  condition: z.enum([
    "new",
    "premium",
    "excellent",
    "good",
    "acceptable",
    "for_parts",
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
