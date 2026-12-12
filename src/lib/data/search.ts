import type { Database } from "@app-types/supabase"
import type { PaginationParams } from "@app-types/ui/filters"
import type { AvailableFilters } from "@data/filters"
import { Cause, Effect, Exit, validatedRpcEffect } from "@lib/effect"
import { createClient } from "@lib/supabase/server"
import type { PublicGetSearchSuggestionsReturns } from "@schemas/supazod"
import { publicGetSearchSuggestionsReturnsSchema } from "@schemas/supazod"
import { getFacetCounts, getFilteredProducts } from "./offers"

/**
 * Fetch autocomplete search suggestions using get_search_suggestions RPC.
 * Adheres to the Output Boundary: return type parsed by the origin supazod schema.
 */
export async function getSearchSuggestionsEffect(query: string) {
  if (!query.trim()) {
    return Effect.succeed([] as PublicGetSearchSuggestionsReturns)
  }

  const supabase = await createClient()
  return validatedRpcEffect(
    async () => {
      const { data, error } = await supabase.rpc("get_search_suggestions", {
        p_query: query,
      })
      if (error) throw error
      return data
    },
    "get_search_suggestions",
    publicGetSearchSuggestionsReturnsSchema,
    "publicGetSearchSuggestionsReturnsSchema",
    { query },
  )
}

export async function getSearchSuggestions(
  query: string,
): Promise<PublicGetSearchSuggestionsReturns> {
  if (!query.trim()) return []

  const exit = await Effect.runPromiseExit(
    await getSearchSuggestionsEffect(query),
  )

  if (Exit.isFailure(exit)) {
    const failure = Cause.findErrorOption(exit.cause)
    console.error({
      error: failure._tag === "Some" ? failure.value : Cause.pretty(exit.cause),
      context: {
        function: "getSearchSuggestions",
        input_summary: query,
        condition: "rpc or validation failure",
      },
    })
    return []
  }

  return exit.value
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

export type SearchFilters = {
  condition?: string[]
  storage?: string[]
  color_family?: string[]
  brand?: string[]
  attributes?: Record<string, string[]>
  priceMin?: number
  priceMax?: number
  category?: string[]
  collection_slug?: string
  hasDiscount?: boolean
}

/**
 * Search + filter the storefront catalog. Fires get_filtered_products (rows)
 * and get_facet_counts (facets + total) against the same filter set in
 * parallel. Both RPCs share the same collection membership + facet logic in the
 * DB, so their counts stay aligned by construction.
 */
export async function searchProducts(
  query?: string,
  filters: SearchFilters = {},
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
    p_collection_slug: filters.collection_slug,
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
    p_collection_slug: filters.collection_slug,
  }) as Database["public"]["Functions"]["get_facet_counts"]["Args"]

  const [data, facets] = await Promise.all([
    getFilteredProducts(productArgs),
    getFacetCounts(facetArgs),
  ])

  // Robust counter: the two RPCs share the same filter logic, so facets.total
  // and data are aligned by construction. If the facet call fails and its
  // fallback is total=0 while rows loaded, floor the counter at the last item
  // on the current page (offset + rendered length) so totalPages can never fall
  // below the page being viewed and trigger a spurious redirect to page 1.
  const total = Math.max(facets.total, (page - 1) * perPage + data.length)
  const totalPages = perPage > 0 ? Math.ceil(total / perPage) : 0

  return {
    data,
    total,
    page,
    totalPages,
  }
}

/**
 * Available filters wrapper rewired to use getFacetCounts RPC. Scope options
 * (search query, collection) constrain the facet universe so the sidebar only
 * offers values that can return results in the current context.
 */
export async function getAvailableFilters(
  opts: { query?: string; collection_slug?: string } = {},
): Promise<AvailableFilters> {
  const args = cleanArgs({
    p_search_query: opts.query ?? undefined,
    p_collection_slug: opts.collection_slug ?? undefined,
  }) as Database["public"]["Functions"]["get_facet_counts"]["Args"]
  return await getFacetCounts(args)
}
