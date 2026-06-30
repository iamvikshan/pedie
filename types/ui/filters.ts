import { z } from "zod"
import {
  publicGetFilteredOffersArgsSchema,
  publicGetFacetCountsReturnsSchema,
} from "../supazod"

// 'best-selling' intentionally omitted — requires sales data aggregation (deferred to Phase 6)
export type SortOption = "newest" | "price-asc" | "price-desc"

export type ListingFilters = z.infer<typeof publicGetFilteredOffersArgsSchema>

export type PaginationParams = {
  page: number
  perPage: number
}

export type PaginatedResult<T> = {
  data: T[]
  total: number
  page: number
  perPage: number
  totalPages: number
}

//intentional violation on no frankestein types policy for absolute typesafety instead of rellying on un-typed jsonb schema.
export const availableFiltersSchema = z
  .object({
    conditions: z.record(z.string(), z.number()),
    storages: z.record(z.string(), z.number()),
    colors: z.record(z.string(), z.number()),
    brands: z.record(
      z.string(),
      z.object({
        name: z.string(),
        count: z.number(),
      }),
    ),
    categories: z.record(
      z.string(),
      z.object({
        name: z.string(),
        image: z.string().nullable(),
        count: z.number(),
      }),
    ),
    attributes: z.record(z.string(), z.record(z.string(), z.number())),
    price_range: z.object({
      min: z.number(),
      max: z.number(),
    }),
    total: z.number(),
  })
  .strict()

export type AvailableFilters = z.infer<typeof availableFiltersSchema>
