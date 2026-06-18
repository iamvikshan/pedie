import type { Brand, Category, ConditionGrade, ListingRow } from "../inventory"
import type { PublicColorDictionaryRow } from "../supazod"

// 'best-selling' intentionally omitted — requires sales data aggregation (deferred to Phase 6)
export type SortOption = "newest" | "price-asc" | "price-desc"

export type ListingFilters = {
  condition?: ConditionGrade[]
  storage?: NonNullable<ListingRow["storage"]>[]
  color_family?: PublicColorDictionaryRow["name_key"][]
  brand?: Brand["slug"][]
  category?: Category["slug"][]
  priceMin?: number
  priceMax?: number
  onSaleOnly?: boolean
}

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

export type AvailableFilters = {
  condition: ConditionGrade[]
  storage: NonNullable<ListingRow["storage"]>[]
  color_family: Pick<PublicColorDictionaryRow, "name_key" | "hex_code">[]
  brand: Pick<Brand, "name" | "slug" | "logo">[]
  category: (Pick<Category, "name" | "slug" | "image"> & { count: number })[]
  priceRange: { min: number; max: number }
}
