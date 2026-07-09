import { createClient } from "@lib/supabase/server"
import { getFilteredOffers, getFacetCounts } from "./offers"
import type { PaginationParams } from "@app-types/ui/filters"
import type { AvailableFilters } from "@data/filters"
import { publicGetSearchSuggestionsReturnsSchema } from "@app-types/supazod"
import type { PublicGetSearchSuggestionsReturns } from "@app-types/supazod"
import type { Database } from "@app-types/supabase"

/**
 * Fetch autocomplete search suggestions using get_search_suggestions RPC.
 * Strictly adheres to the Output Boundary Doctrine by validating returns via local Zod schema.
 */
export async function getSearchSuggestions(
  query: string,
): Promise<PublicGetSearchSuggestionsReturns> {
  if (!query.trim()) return []

  const supabase = await createClient()
  const { data, error } = await supabase.rpc("get_search_suggestions", {
    p_query: query,
  })

  if (error) {
    console.error("Error fetching search suggestions:", error)
    return []
  }

  try {
    return publicGetSearchSuggestionsReturnsSchema.parse(data)
  } catch (err) {
    console.error("Schema validation error in getSearchSuggestions:", err)
    return []
  }
}

/**
 * Thin compatibility wrapper around getFilteredOffers for full-page search.
 */
export async function getSearchResults(query: string) {
  return getFilteredOffers({ p_search_query: query })
}

/**
 * Legacy search compatibility layer rewired completely to the new database RPCs.
 * Strictly adheres to the Input/Output Doctrine and the Fat DB, Dumb UI pattern.
 * Eliminates all in-memory JavaScript data mapping, joining, and deduplication.
 */
export async function searchOffers(
  query: string,
  filters: {
    condition?: string[]
    storage?: string[]
    color_family?: string[]
    brand?: string[]
    attributes?: Record<string, string[]>
    priceMin?: number
    priceMax?: number
  } = {},
  sort = "newest",
  pagination: PaginationParams = { page: 1, perPage: 20 },
) {
  const page = pagination.page
  const perPage = pagination.perPage

  // Dynamically build args to adhere to exactOptionalPropertyTypes: true
  const offerArgs: Database["public"]["Functions"]["get_filtered_offers"]["Args"] =
    {}
  offerArgs.p_search_query = query
  offerArgs.p_sort = sort
  offerArgs.p_limit = perPage
  offerArgs.p_offset = (page - 1) * perPage

  if (filters.condition !== undefined)
    offerArgs.p_conditions = filters.condition
  if (filters.storage !== undefined) offerArgs.p_storage = filters.storage
  if (filters.color_family !== undefined)
    offerArgs.p_filter_colors = filters.color_family
  if (filters.brand !== undefined) offerArgs.p_filter_brands = filters.brand
  if (filters.attributes !== undefined)
    offerArgs.p_attributes = filters.attributes
  if (filters.priceMin !== undefined) offerArgs.p_price_min = filters.priceMin
  if (filters.priceMax !== undefined) offerArgs.p_price_max = filters.priceMax

  const [data, facets] = await Promise.all([
    getFilteredOffers(offerArgs),
    getFacetCounts(offerArgs),
  ])

  const total = facets.total
  const totalPages = Math.ceil(total / perPage)

  return {
    data,
    total,
    page,
    totalPages,
  }
}

/**
 * Legacy available filters wrapper rewired completely to use getFacetCounts RPC.
 * Bypasses JavaScript iteration by shifting dynamic facets entirely to the DB layer.
 */
export async function getAvailableFilters(
  query: string,
): Promise<AvailableFilters> {
  return await getFacetCounts({ p_search_query: query })
}
