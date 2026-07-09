import type { Database } from "@app-types/supabase"
import type {
  PublicConditionGrade,
  PublicVwStorefrontOfferGridRow,
} from "@app-types/supazod"
import {
  publicVwStorefrontOfferGridRowSchema,
  publicVwStorefrontPdpRowSchema,
} from "@app-types/supazod"
import { CATALOG_PAGE_SIZE, availableFiltersSchema } from "@data/filters"
import { createClient } from "@lib/supabase/server"
import { z } from "zod"

export async function getFilteredOffers(
  args: Database["public"]["Functions"]["get_filtered_offers"]["Args"],
): Promise<z.infer<typeof publicVwStorefrontOfferGridRowSchema>[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("get_filtered_offers", args)

  if (error) {
    console.error("Error in getFilteredOffers:", error)
    return []
  }

  try {
    return z.array(publicVwStorefrontOfferGridRowSchema).parse(data)
  } catch (err) {
    console.error("Parse error in getFilteredOffers:", err)
    return []
  }
}

export async function getFacetCounts(
  args: Database["public"]["Functions"]["get_facet_counts"]["Args"],
): Promise<z.infer<typeof availableFiltersSchema>> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("get_facet_counts", args)

  if (error) {
    console.error("Error in getFacetCounts:", error)
    return {
      conditions: {} as Record<PublicConditionGrade, number>,
      storages: {},
      colors: {},
      brands: {},
      categories: {},
      attributes: {},
      price_range: { min: 0, max: 0 },
      total: 0,
    }
  }

  try {
    return availableFiltersSchema.parse(data)
  } catch (err) {
    console.error("Parse error in getFacetCounts:", err)
    return {
      conditions: {} as Record<PublicConditionGrade, number>,
      storages: {},
      colors: {},
      brands: {},
      categories: {},
      attributes: {},
      price_range: { min: 0, max: 0 },
      total: 0,
    }
  }
}

export async function getStorefrontProduct(
  slug: string,
): Promise<z.infer<typeof publicVwStorefrontPdpRowSchema> | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("vw_storefront_pdp")
    .select("*")
    .eq("product_slug", slug)
    .single()

  if (error) {
    console.error(`Error in getStorefrontProduct for slug ${slug}:`, error)
    return null
  }

  try {
    return publicVwStorefrontPdpRowSchema.parse(data)
  } catch (err) {
    console.error(`Parse error in getStorefrontProduct for slug ${slug}:`, err)
    return null
  }
}

export async function getRelatedStorefrontOffers(
  category_slug: NonNullable<PublicVwStorefrontOfferGridRow["category_slug"]>,
  currentProductSlug: string,
  limit = 4,
): Promise<z.infer<typeof publicVwStorefrontOfferGridRowSchema>[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("vw_storefront_offer_grid")
    .select("*")
    .eq("category_slug", category_slug)
    .neq("product_slug", currentProductSlug)
    .limit(limit)

  if (error) {
    console.error("Error in getRelatedStorefrontOffers:", error)
    return []
  }

  try {
    return z.array(publicVwStorefrontOfferGridRowSchema).parse(data)
  } catch (err) {
    console.error("Parse error in getRelatedStorefrontOffers:", err)
    return []
  }
}

export async function getStorefrontOffers(params?: {
  category_slug?: PublicVwStorefrontOfferGridRow["category_slug"]
  brand_slug?: PublicVwStorefrontOfferGridRow["brand_slug"]
  discount_pct_gt?: number
  page?: number
  limit?: number
}): Promise<
  PublicVwStorefrontOfferGridRow[] & {
    data: PublicVwStorefrontOfferGridRow[]
    count: number
  }
> {
  const supabase = await createClient()
  let query = supabase
    .from("vw_storefront_offer_grid")
    .select("*", { count: "exact" })

  if (params?.category_slug) {
    query = query.eq("category_slug", params.category_slug)
  }
  if (params?.brand_slug) {
    query = query.eq("brand_slug", params.brand_slug)
  }
  if (params?.discount_pct_gt !== undefined) {
    query = query.gt("discount_pct", params.discount_pct_gt)
  }

  const page = params?.page ?? 1
  const limit = params?.limit ?? CATALOG_PAGE_SIZE
  const from = (page - 1) * limit
  const to = page * limit - 1

  query = query.range(from, to)

  const { data, count, error } = await query

  if (error) {
    console.error("Error in getStorefrontOffers:", error)
    const emptyResult = [] as unknown as PublicVwStorefrontOfferGridRow[] & {
      data: PublicVwStorefrontOfferGridRow[]
      count: number
    }
    emptyResult.data = []
    emptyResult.count = 0
    return emptyResult
  }

  try {
    const parsedData = z.array(publicVwStorefrontOfferGridRowSchema).parse(data)
    const result = parsedData as unknown as PublicVwStorefrontOfferGridRow[] & {
      data: PublicVwStorefrontOfferGridRow[]
      count: number
    }
    result.data = parsedData
    result.count = count ?? 0
    return result
  } catch (err) {
    console.error("Parse error in getStorefrontOffers:", err)
    const emptyResult = [] as unknown as PublicVwStorefrontOfferGridRow[] & {
      data: PublicVwStorefrontOfferGridRow[]
      count: number
    }
    emptyResult.data = []
    emptyResult.count = 0
    return emptyResult
  }
}

export async function getStorefrontOffersCount(params?: {
  category_slug?: PublicVwStorefrontOfferGridRow["category_slug"]
  brand_slug?: PublicVwStorefrontOfferGridRow["brand_slug"]
  discount_pct_gt?: number
}): Promise<number> {
  const supabase = await createClient()
  let query = supabase
    .from("vw_storefront_offer_grid")
    .select("*", { count: "exact", head: true })

  if (params?.category_slug) {
    query = query.eq("category_slug", params.category_slug)
  }
  if (params?.brand_slug) {
    query = query.eq("brand_slug", params.brand_slug)
  }
  if (params?.discount_pct_gt !== undefined) {
    query = query.gt("discount_pct", params.discount_pct_gt)
  }

  const { count, error } = await query
  if (error) {
    console.error("Error in getStorefrontOffersCount:", error)
    return 0
  }
  return count ?? 0
}
