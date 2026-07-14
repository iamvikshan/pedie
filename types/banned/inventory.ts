/**
 * BANNED STUB — DO NOT IMPORT, USE, OR EDIT.
 *
 * This file documents the legacy admin inventory contract that remains in the
 * quarantined admin layer.
 *
 * Last reviewed: 2026-07-14
 */

import { z } from "zod"

export const conditionGrades = [
  "new",
  "premium",
  "excellent",
  "good",
  "acceptable",
  "for_parts",
] as const

export const listingStatuses = [
  "draft",
  "active",
  "reserved",
  "sold",
  "returned",
  "archived",
] as const

export const listingTypes = [
  "standard",
  "preorder",
  "affiliate",
  "referral",
] as const

export type ConditionGrade = (typeof conditionGrades)[number]
export type ListingStatus = (typeof listingStatuses)[number]
export type ListingType = (typeof listingTypes)[number]

export const brandSchema = z.object({
  id: z.string().optional(),
  name: z.string(),
  slug: z.string(),
  logo: z.string().nullish(),
  website: z.string().nullish(),
  sort_order: z.number().nullish(),
  is_active: z.boolean().nullish(),
})
export type Brand = z.infer<typeof brandSchema>

export const categorySchema = z.object({
  id: z.string().optional(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullish(),
  image: z.string().nullish(),
  parent_id: z.string().nullish(),
  sort_order: z.number().nullish(),
  is_active: z.boolean().nullish(),
})
export type Category = z.infer<typeof categorySchema>

export const productCreateSchema = z.object({
  brand_id: z.string(),
  name: z.string(),
  slug: z.string(),
  description: z.string().nullish(),
  image: z.string().nullish(),
  specs: z.record(z.string(), z.unknown()).nullish(),
})
export const productUpdateSchema = productCreateSchema.partial()

export const listingCreateSchema = z.object({
  product_id: z.string(),
  retail_price: z.number().nonnegative(),
  condition: z.enum(conditionGrades),
  storage: z.string().nullish(),
  color: z.string().nullish(),
  battery_health: z.number().min(0).max(100).nullish(),
  sale_price: z.number().nonnegative().nullish(),
  landed_cost: z.number().nonnegative().nullish(),
  msrp: z.number().nonnegative().nullish(),
  images: z.array(z.string()).nullish(),
  featured_override: z.boolean().nullish(),
  status: z.enum(listingStatuses).optional(),
  listing_type: z.enum(listingTypes).optional(),
  source: z.string().nullish(),
  source_url: z.url().nullish(),
  includes: z.array(z.string()).nullish(),
  admin_notes: z.string().nullish(),
  quantity: z.number().int().nonnegative().optional(),
  notes: z.array(z.string()).nullish(),
  sku: z.string().nullish(),
})
export const listingUpdateSchema = listingCreateSchema.partial()

export const categoryCreateSchema = z.object({
  name: z.string(),
  slug: z.string(),
  image: z.string().nullish(),
  parent_id: z.string().nullish(),
  sort_order: z.number().int().nonnegative().optional(),
})
export const categoryUpdateSchema = categoryCreateSchema.partial()

export const brandCreateSchema = z.object({
  name: z.string(),
  slug: z.string(),
  logo: z.string().nullish(),
  website: z.string().nullish(),
  sort_order: z.number().int().nonnegative().optional(),
})
export const brandUpdateSchema = brandCreateSchema.partial()
