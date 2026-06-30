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

export type AvailableFilters = z.infer<typeof publicGetFacetCountsReturnsSchema>
