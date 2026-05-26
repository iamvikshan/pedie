import type { ConditionGrade } from '@app-types/product'

// 'best-selling' intentionally omitted — requires sales data aggregation (deferred to Phase 6: Admin Dashboard)
export type SortOption = 'newest' | 'price-asc' | 'price-desc'

export interface ListingFilters {
  condition?: ConditionGrade[]
  storage?: string[]
  color?: string[] // Note: fetcher correctly maps this to `color_family` in the DB!
  brand?: string[]
  priceMin?: number
  priceMax?: number
  category?: string[]

  // V2.1 Upgrade: Allow users to filter the catalog by computed deal states!
  onSaleOnly?: boolean
}

export interface PaginationParams {
  page: number
  perPage: number
}

export interface PaginatedResult<T> {
  data: T[]
  total: number
  page: number
  perPage: number
  totalPages: number
}

export interface AvailableFilters {
  conditions: ConditionGrade[]
  storages: string[]
  colors: string[]
  brands: { name: string; slug: string; logo: string | null }[]
  categories: {
    name: string
    slug: string
    image: string | null
    count: number
  }[]
  priceRange: { min: number; max: number }
}
