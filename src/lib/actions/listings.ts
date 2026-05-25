'use server'

import { getFilteredListings } from '@data/listings'
import { CATALOG_PAGE_SIZE } from '@lib/format/filters'
import type {
  ListingFilters,
  PaginationParams,
  SortOption,
} from '@app-types/ui/filters'

/**
 * Server Action to fetch additional pages of listings for infinite scroll.
 * Reuses the server-side getFilteredListings query logic.
 */
export async function fetchMoreListingsAction(
  categorySlug: string | null,
  filters: ListingFilters,
  sort: SortOption,
  page: number
) {
  const pagination: PaginationParams = {
    page,
    perPage: CATALOG_PAGE_SIZE,
  }
  return getFilteredListings(categorySlug, filters, sort, pagination)
}
