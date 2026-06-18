import type {
  AvailableFilters,
  ListingFilters,
  PaginatedResult,
  PaginationParams,
  SortOption,
} from "@app-types/ui/filters"
import type { ConditionGrade, Listing } from "@app-types/inventory"
import { listingWithProductSchema } from "@app-types/inventory"
import { createClient } from "@lib/supabase/server"
import { z } from "zod"

const DEFAULT_PAGINATION: PaginationParams = { page: 1, perPage: 20 }

/**
 * Maximum number of product IDs returned by the FTS stage.
 * This caps the .in('product_id', ...) clause to avoid exceeding URL length limits.
 * If the catalogue grows beyond this, consider paging the FTS or using a server-side RPC.
 */
const MAX_FTS_CANDIDATES = 100

const LISTING_WITH_PRODUCT_SELECT = "*, product:products(*, brand:brands(*))"

export async function searchListings(
  query: string,
  filters: ListingFilters = {},
  sort: SortOption = "newest",
  pagination: PaginationParams = DEFAULT_PAGINATION,
): Promise<PaginatedResult<Listing>> {
  const pag = pagination

  const supabase = await createClient()

  // Step 1: Search products using FTS
  const { data: matchedProducts, error: searchError } = await supabase
    .from("products")
    .select("id")
    .textSearch("fts", query, { type: "websearch" })
    .limit(MAX_FTS_CANDIDATES)

  if (searchError) {
    console.error("Error searching products:", searchError)
    return {
      data: [],
      total: 0,
      page: pag.page,
      perPage: pag.perPage,
      totalPages: 0,
    }
  }

  let productIds = (matchedProducts as unknown as { id: string }[]).map(
    p => p.id,
  )

  if (productIds.length === 0) {
    return {
      data: [],
      total: 0,
      page: pag.page,
      perPage: pag.perPage,
      totalPages: 0,
    }
  }

  // Step 2: Resolve brand filter to product IDs if needed
  if (filters.brand && filters.brand.length > 0) {
    const { data: brandData } = await supabase
      .from("brands")
      .select("id")
      .in("slug", filters.brand)

    const brandIds = (brandData ?? []).map(b => b.id)

    if (brandIds.length === 0) {
      return {
        data: [],
        total: 0,
        page: pag.page,
        perPage: pag.perPage,
        totalPages: 0,
      }
    }

    const { data: brandProducts } = await supabase
      .from("products")
      .select("id")
      .in("brand_id", brandIds)

    const brandProductIds = new Set((brandProducts ?? []).map(p => p.id))

    productIds = productIds.filter(id => brandProductIds.has(id))

    if (productIds.length === 0) {
      return {
        data: [],
        total: 0,
        page: pag.page,
        perPage: pag.perPage,
        totalPages: 0,
      }
    }
  }

  // Step 3: Fetch listings for matched products
  let listingQuery = supabase
    .from("listings")
    .select(LISTING_WITH_PRODUCT_SELECT)
    .eq("status", "active")
    .in("product_id", productIds)

  // Apply optional filters
  if (filters.condition && filters.condition.length > 0) {
    listingQuery = listingQuery.in("condition", filters.condition)
  }
  if (filters.storage && filters.storage.length > 0) {
    listingQuery = listingQuery.in("storage", filters.storage)
  }
  if (filters.color_family && filters.color_family.length > 0) {
    listingQuery = listingQuery.in("color_family", filters.color_family)
  }
  if (filters.priceMin !== undefined) {
    listingQuery = listingQuery.gte("retail_price", filters.priceMin)
  }
  if (filters.priceMax !== undefined) {
    listingQuery = listingQuery.lte("retail_price", filters.priceMax)
  }

  // Apply sort
  switch (sort) {
    case "price-asc":
      listingQuery = listingQuery.order("retail_price", { ascending: true })
      break
    case "price-desc":
      listingQuery = listingQuery.order("retail_price", { ascending: false })
      break
    default:
      listingQuery = listingQuery.order("created_at", { ascending: false })
      break
  }

  // Apply pagination
  const from = (pag.page - 1) * pag.perPage
  const to = from + pag.perPage - 1
  listingQuery = listingQuery.range(from, to)

  const { data, error } = await listingQuery

  if (error) {
    console.error("Error fetching search listings:", error)
    return {
      data: [],
      total: 0,
      page: pag.page,
      perPage: pag.perPage,
      totalPages: 0,
    }
  }

  try {
    const parsedData = z.array(listingWithProductSchema).parse(data)

    // Count query
    let countQuery = supabase
      .from("listings")
      .select("id", { count: "exact" as const, head: true })
      .eq("status", "active")
      .in("product_id", productIds)

    if (filters.condition && filters.condition.length > 0) {
      countQuery = countQuery.in("condition", filters.condition)
    }
    if (filters.storage && filters.storage.length > 0) {
      countQuery = countQuery.in("storage", filters.storage)
    }
    if (filters.color_family && filters.color_family.length > 0) {
      countQuery = countQuery.in("color_family", filters.color_family)
    }
    if (filters.priceMin !== undefined) {
      countQuery = countQuery.gte("retail_price", filters.priceMin)
    }
    if (filters.priceMax !== undefined) {
      countQuery = countQuery.lte("retail_price", filters.priceMax)
    }

    const { count, error: countError } = (await countQuery) as unknown as {
      count: number | null
      error?: { message: string } | null
    }
    if (countError) {
      console.error("Error fetching search count:", countError.message)
    }
    const safePerPage = Math.max(1, pag.perPage)

    let total: number
    if (countError) {
      const dataLen = parsedData.length
      total = from + dataLen + (dataLen >= safePerPage ? 1 : 0)
    } else {
      total = count ?? 0
    }

    return {
      data: parsedData,
      total,
      page: pag.page,
      perPage: safePerPage,
      totalPages: Math.ceil(total / safePerPage),
    }
  } catch (err) {
    console.error("Schema validation error inside searchListings:", err)
    return {
      data: [],
      total: 0,
      page: pag.page,
      perPage: pag.perPage,
      totalPages: 0,
    }
  }
}

// Types for suggestions
export type SearchSuggestion = {
  name: string
  slug: string
  brandName?: string | undefined
  minPrice?: number | undefined
}

export async function getSearchSuggestions(
  query: string,
  limit = 8,
): Promise<SearchSuggestion[]> {
  if (!query.trim()) return []
  const supabase = await createClient()

  const { data, error } = await supabase
    .from("products")
    .select("name, slug, brand:brands(name)")
    .textSearch("fts", query, { type: "websearch" })
    .limit(limit)

  if (error) return []

  return data.map(
    (p: { name: string; slug: string; brand: { name: string } | null }) => ({
      name: p.name,
      slug: p.slug,
      brandName: p.brand?.name ?? undefined,
    }),
  )
}

export async function getAvailableFilters(
  query: string,
): Promise<AvailableFilters> {
  const supabase = await createClient()
  const empty: AvailableFilters = {
    condition: [],
    storage: [],
    color_family: [],
    brand: [],
    priceRange: { min: 0, max: 0 },
    category: [],
  }

  // Get product IDs matching query
  const { data: matched } = await supabase
    .from("products")
    .select("id")
    .textSearch("fts", query, { type: "websearch" })
    .limit(MAX_FTS_CANDIDATES)

  if (!matched || matched.length === 0) return empty

  const ids = matched.map((p: { id: string }) => p.id)

  // Fetch distinct values from available listings and color_dictionary
  const [listingsRes, colorDictRes] = await Promise.all([
    supabase
      .from("listings")
      .select(
        "condition, storage, color_family, retail_price, product:products(brand:brands(name, slug, logo))",
      )
      .eq("status", "active")
      .in("product_id", ids),
    supabase.from("color_dictionary").select("name_key, hex_code"),
  ])

  const listings = listingsRes.data
  if (!listings || listings.length === 0) return empty

  const conditions = new Set<string>()
  const storages = new Set<string>()
  const colors = new Set<string>()
  const brandMap = new Map<
    string,
    { name: string; slug: string; logo: string | null }
  >()
  let min = Infinity,
    max = 0

  for (const l of listings as {
    condition: string | null
    storage: string | null
    color_family: string | null
    retail_price: number | null
    product: {
      brand: { name: string; slug: string; logo: string | null } | null
    } | null
  }[]) {
    if (l.condition) conditions.add(l.condition)
    if (l.storage) storages.add(l.storage)
    if (l.color_family) colors.add(l.color_family)
    if (l.product?.brand?.slug) {
      brandMap.set(l.product.brand.slug, {
        name: l.product.brand.name,
        slug: l.product.brand.slug,
        logo: l.product.brand.logo ?? null,
      })
    }
    if (typeof l.retail_price === "number") {
      min = Math.min(min, l.retail_price)
      max = Math.max(max, l.retail_price)
    }
  }

  const color_family = (colorDictRes.data ?? [])
    .filter(c => colors.has(c.name_key))
    .map(c => ({
      name_key: c.name_key,
      hex_code: c.hex_code,
    }))

  return {
    condition: [...conditions] as ConditionGrade[],
    storage: [...storages],
    color_family,
    brand: Array.from(brandMap.values()),
    priceRange: { min: min === Infinity ? 0 : min, max },
    category: [],
  }
}
