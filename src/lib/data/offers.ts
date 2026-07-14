import type { SupabaseClient } from "@supabase/supabase-js"
import type { Database } from "@app-types/supabase"
import type {
  PublicConditionGrade,
  PublicVwStorefrontPlpRow,
  PublicVwHomepageCollectionsRow,
} from "@schemas/supazod"
import {
  publicVwStorefrontPlpRowSchema,
  publicVwHomepageCollectionsRowSchema,
} from "@schemas/supazod"
import { getPdpDataRpcResponseSchema } from "@schemas/offers"
import { CATALOG_PAGE_SIZE, availableFiltersSchema } from "@data/filters"
import { createClient } from "@lib/supabase/server"
import { z } from "zod"

export async function getCollections(): Promise<
  PublicVwHomepageCollectionsRow[]
> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("vw_homepage_collections")
    .select("*")
    .order("display_order", { ascending: true })

  if (error) {
    console.error("Error fetching homepage collections:", error)
    return []
  }

  try {
    return z.array(publicVwHomepageCollectionsRowSchema).parse(data)
  } catch (err) {
    console.error("Parse error in getCollections:", err)
    return []
  }
}

export async function getFilteredProducts(
  args: Database["public"]["Functions"]["get_filtered_products"]["Args"],
): Promise<z.infer<typeof publicVwStorefrontPlpRowSchema>[]> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("get_filtered_products", args)

  if (error) {
    console.error("Error in getFilteredProducts:", error)
    return []
  }

  try {
    return z.array(publicVwStorefrontPlpRowSchema).parse(data)
  } catch (err) {
    console.error("Parse error in getFilteredProducts:", err)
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
      discount_status: {},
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
      discount_status: {},
      price_range: { min: 0, max: 0 },
      total: 0,
    }
  }
}

export async function getStorefrontPDP(slug: string) {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc("get_pdp_data", {
    p_slug: slug,
  })

  if (error || !data) {
    if (error)
      console.error(`Error in getStorefrontPDP for slug ${slug}:`, error)
    return null
  }

  try {
    const rawPdp = getPdpDataRpcResponseSchema.parse(data)

    // Flat sibling_variants mapping
    const sibling_variants = rawPdp.variants.map(v => ({
      product_id: v.product_id,
      storage: v.storage,
      color: v.color,
      color_hex: v.color_hex,
      color_is_light: v.color_is_light,
      image: v.image,
      slug: v.slug,
    }))

    // Flatten and enrich active_offers with color/storage.
    // Cosmetic notes live in offer.metadata.cosmetic_notes (already spread via
    // ...o) — the deprecated top-level `notes` field has been removed.
    const active_offers = rawPdp.variants.flatMap(v =>
      v.offers.map(o => ({
        ...o,
        color: v.color,
        storage: v.storage,
        product_id: v.product_id,
      })),
    )

    return {
      product_id: rawPdp.product_id,
      product_name: rawPdp.product_name,
      product_slug: rawPdp.product_slug,
      description: rawPdp.description,
      product_image: rawPdp.image || "products/generic/default.webp",
      images: rawPdp.image ? [rawPdp.image] : [],
      attributes: rawPdp.attributes,
      brand_name: rawPdp.brand.name,
      brand_slug: rawPdp.brand.slug,
      category_name: rawPdp.category.name,
      category_slug: rawPdp.category.slug,
      seo_title: rawPdp.seo.title,
      seo_description: rawPdp.seo.description,
      average_rating: rawPdp.reviews.average_rating ?? 0,
      total_reviews: rawPdp.reviews.total_reviews ?? 0,
      sibling_variants,
      active_offers,
    }
  } catch (err) {
    console.error(`Parse error in getStorefrontPDP for slug ${slug}:`, err)
    return null
  }
}

export async function getRelatedStorefrontProducts(
  category_slug: NonNullable<PublicVwStorefrontPlpRow["category_slug"]>,
  currentProductSlug: string,
  limit = 4,
): Promise<z.infer<typeof publicVwStorefrontPlpRowSchema>[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from("vw_storefront_plp")
    .select("*")
    .eq("category_slug", category_slug)
    .neq("product_slug", currentProductSlug)
    .limit(limit)

  if (error) {
    console.error("Error in getRelatedStorefrontProducts:", error)
    return []
  }

  try {
    return z.array(publicVwStorefrontPlpRowSchema).parse(data)
  } catch (err) {
    console.error("Parse error in getRelatedStorefrontProducts:", err)
    return []
  }
}

export async function getStorefrontProducts(params?: {
  category_slug?: PublicVwStorefrontPlpRow["category_slug"]
  brand_slug?: PublicVwStorefrontPlpRow["brand_slug"]
  hasDiscount?: boolean
  page?: number
  limit?: number
}): Promise<
  PublicVwStorefrontPlpRow[] & {
    data: PublicVwStorefrontPlpRow[]
    count: number
  }
> {
  const supabase = await createClient()
  let query = supabase.from("vw_storefront_plp").select("*", { count: "exact" })

  if (params?.category_slug) {
    query = query.eq("category_slug", params.category_slug)
  }
  if (params?.brand_slug) {
    query = query.eq("brand_slug", params.brand_slug)
  }
  if (params?.hasDiscount) {
    query = query.not("discount_badge", "is", null)
  }

  const page = params?.page ?? 1
  const limit = params?.limit ?? CATALOG_PAGE_SIZE
  const from = (page - 1) * limit
  const to = page * limit - 1

  query = query.range(from, to)

  const { data, count, error } = await query

  if (error) {
    console.error("Error in getStorefrontProducts:", error)
    const emptyResult = [] as unknown as PublicVwStorefrontPlpRow[] & {
      data: PublicVwStorefrontPlpRow[]
      count: number
    }
    emptyResult.data = []
    emptyResult.count = 0
    return emptyResult
  }

  try {
    const parsedData = z.array(publicVwStorefrontPlpRowSchema).parse(data)
    const result = parsedData as unknown as PublicVwStorefrontPlpRow[] & {
      data: PublicVwStorefrontPlpRow[]
      count: number
    }
    result.data = parsedData
    result.count = count ?? 0
    return result
  } catch (err) {
    console.error("Parse error in getStorefrontProducts:", err)
    const emptyResult = [] as unknown as PublicVwStorefrontPlpRow[] & {
      data: PublicVwStorefrontPlpRow[]
      count: number
    }
    emptyResult.data = []
    emptyResult.count = 0
    return emptyResult
  }
}

export async function getAllStorefrontProductSlugs(
  client?: SupabaseClient<Database>,
): Promise<Pick<PublicVwStorefrontPlpRow, "product_slug">[]> {
  const supabase = client ?? (await createClient())
  const { data, error } = await supabase
    .from("vw_storefront_plp")
    .select("product_slug")

  if (error) {
    console.error("Error in getAllStorefrontProductSlugs:", error)
    return []
  }

  return data
}
