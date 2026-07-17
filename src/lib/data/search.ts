import type { Database } from "@app-types/supabase"
import type { PaginationParams } from "@app-types/ui/filters"
import type { AvailableFilters } from "@data/filters"
import { createClient } from "@lib/supabase/server"
import type { PublicGetSearchSuggestionsReturns } from "@schemas/supazod"
import { publicGetSearchSuggestionsReturnsSchema } from "@schemas/supazod"
import { getFacetCounts, getFilteredProducts } from "./offers"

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
 * Thin compatibility wrapper around getFilteredProducts for full-page search.
 */
export async function getSearchResults(query: string) {
  return getFilteredProducts({ p_search_query: query })
}

function cleanArgs<T extends Record<string, unknown>>(obj: T): Partial<T> {
  const result: Partial<T> = {}
  for (const key of Object.keys(obj) as Array<keyof T>) {
    if (obj[key] !== undefined) {
      result[key] = obj[key]
    }
  }
  return result
}

/**
 * Search products rewired to the new database RPC get_filtered_products.
 */
export async function searchProducts(
  query?: string,
  filters: {
    condition?: string[]
    storage?: string[]
    color_family?: string[]
    brand?: string[]
    attributes?: Record<string, string[]>
    priceMin?: number
    priceMax?: number
    category?: string[]
    hasDiscount?: boolean
  } = {},
  sort = "newest",
  pagination: PaginationParams = { page: 1, perPage: 20 },
) {
  const page = pagination.page
  const perPage = pagination.perPage

  const productArgs = cleanArgs({
    p_search_query: query ?? undefined,
    p_sort: sort,
    p_limit: perPage,
    p_offset: (page - 1) * perPage,
    p_conditions: filters.condition,
    p_storage: filters.storage,
    p_filter_colors: filters.color_family,
    p_filter_brands: filters.brand,
    p_attributes: filters.attributes,
    p_price_min: filters.priceMin,
    p_price_max: filters.priceMax,
    p_filter_categories: filters.category,
    p_has_discount: filters.hasDiscount,
  }) as Database["public"]["Functions"]["get_filtered_products"]["Args"]

  const facetArgs = cleanArgs({
    p_filter_categories: filters.category,
    p_filter_brands: filters.brand,
    p_filter_colors: filters.color_family,
    p_conditions: filters.condition,
    p_storage: filters.storage,
    p_attributes: filters.attributes,
    p_price_min: filters.priceMin,
    p_price_max: filters.priceMax,
    p_search_query: query ?? undefined,
    p_has_discount: filters.hasDiscount,
  }) as Database["public"]["Functions"]["get_facet_counts"]["Args"]

  const [data, facets] = await Promise.all([
    getFilteredProducts(productArgs),
    getFacetCounts(facetArgs),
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
 * Available filters wrapper rewired to use getFacetCounts RPC.
 */
export async function getAvailableFilters(
  query?: string,
): Promise<AvailableFilters> {
  const args = cleanArgs({
    p_search_query: query ?? undefined,
  }) as Database["public"]["Functions"]["get_facet_counts"]["Args"]
  return await getFacetCounts(args)
}
