import { createClient } from "@lib/supabase/server"
import { getFilteredProducts, getFacetCounts } from "./offers"
import type { PaginationParams } from "@app-types/ui/filters"
import type { AvailableFilters } from "@data/filters"
import { publicGetSearchSuggestionsReturnsSchema } from "@schemas/supazod"
import type { PublicGetSearchSuggestionsReturns } from "@schemas/supazod"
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
 * Thin compatibility wrapper around getFilteredProducts for full-page search.
 */
export async function getSearchResults(query: string) {
  return getFilteredProducts({ p_search_query: query })
}

/**
 * Search products rewired to the new database RPC get_filtered_products.
 */
export async function searchProducts(
  query: string,
  filters: {
    condition?: string[]
    storage?: string[]
    color_family?: string[]
    brand?: string[]
    attributes?: Record<string, string[]>
    priceMin?: number
    priceMax?: number
    categorySlug?: string
    categories?: string[]
  } = {},
  sort = "newest",
  pagination: PaginationParams = { page: 1, perPage: 20 },
) {
  const page = pagination.page
  const perPage = pagination.perPage

  const productArgs: Database["public"]["Functions"]["get_filtered_products"]["Args"] =
    {}
  productArgs.p_search_query = query
  productArgs.p_sort = sort
  productArgs.p_limit = perPage
  productArgs.p_offset = (page - 1) * perPage

  if (filters.condition !== undefined)
    productArgs.p_conditions = filters.condition
  if (filters.storage !== undefined) productArgs.p_storage = filters.storage
  if (filters.color_family !== undefined)
    productArgs.p_filter_colors = filters.color_family
  if (filters.brand !== undefined) productArgs.p_filter_brands = filters.brand
  if (filters.attributes !== undefined)
    productArgs.p_attributes = filters.attributes
  if (filters.priceMin !== undefined) productArgs.p_price_min = filters.priceMin
  if (filters.priceMax !== undefined) productArgs.p_price_max = filters.priceMax
  if (filters.categorySlug !== undefined)
    productArgs.p_category_slug = filters.categorySlug
  if (filters.categories !== undefined)
    productArgs.p_filter_categories = filters.categories

  const [data, facets] = await Promise.all([
    getFilteredProducts(productArgs),
    getFacetCounts(productArgs),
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
  query: string,
): Promise<AvailableFilters> {
  return await getFacetCounts({ p_search_query: query })
}
