import type { Database } from "@app-types/supabase"
import { CATALOG_PAGE_SIZE, availableFiltersSchema } from "@data/filters"
import { createClient } from "@lib/supabase/server"
import { getPdpDataRpcResponseSchema } from "@schemas/offers"
import type {
  PublicConditionGrade,
  PublicVwHomepageCollectionsRow,
  PublicVwStorefrontPlpRow,
} from "@schemas/supazod"
import {
  publicVwHomepageCollectionsRowSchema,
  publicVwStorefrontPlpRowSchema,
} from "@schemas/supazod"
import type { SupabaseClient } from "@supabase/supabase-js"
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

type StorefrontProductsResult = {
  data: PublicVwStorefrontPlpRow[]
  count: number
}

function createEmptyStorefrontProducts(): StorefrontProductsResult {
  return { data: [], count: 0 }
}

async function getCollectionProductIds(
  supabase: Awaited<ReturnType<typeof createClient>>,
  collectionSlug: string,
): Promise<string[] | null> {
  const { data: collection, error: collectionError } = await supabase
    .from("collections")
    .select("id")
    .eq("slug", collectionSlug)
    .maybeSingle()

  if (collectionError || !collection) {
    if (collectionError) {
      console.error(
        "Error loading collection in getStorefrontProducts:",
        collectionError,
      )
    }
    return null
  }

  const { data: collectionItems, error: collectionItemsError } = await supabase
    .from("collection_items")
    .select("product_id")
    .eq("collection_id", collection.id)

  if (collectionItemsError) {
    console.error(
      "Error loading collection items in getStorefrontProducts:",
      collectionItemsError,
    )
    return null
  }

  return collectionItems.map(({ product_id }) => product_id)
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

async function fetchStorefrontProducts(params?: {
  category_slug?: PublicVwStorefrontPlpRow["category_slug"]
  brand_slug?: PublicVwStorefrontPlpRow["brand_slug"]
  collection_slug?: string
  hasDiscount?: boolean
  page?: number
  limit?: number
}): Promise<StorefrontProductsResult | null> {
  const supabase = await createClient()
  let query = supabase.from("vw_storefront_plp").select("*", { count: "exact" })

  async function applyFilters() {
    if (params?.collection_slug) {
      const collectionProductIds = await getCollectionProductIds(
        supabase,
        params.collection_slug,
      )

      if (!collectionProductIds?.length) {
        return false
      }

      query = query.in("product_id", collectionProductIds)
    }

    if (params?.category_slug != null) {
      query = query.eq("category_slug", params.category_slug)
    }

    if (params?.brand_slug != null) {
      query = query.eq("brand_slug", params.brand_slug)
    }

    if (params?.hasDiscount === true) {
      query = query.not("discount_badge", "is", null)
    } else if (params?.hasDiscount === false) {
      query = query.is("discount_badge", null)
    }

    return true
  }

  const hasFilters = await applyFilters()

  if (!hasFilters) {
    return null
  }

  const page = params?.page ?? 1
  const limit = params?.limit ?? CATALOG_PAGE_SIZE
  const from = (page - 1) * limit
  const to = page * limit - 1

  query = query.range(from, to)

  const { data, count, error } = await query

  if (error) {
    console.error("Error in getStorefrontProducts:", error)
    return null
  }

  try {
    return {
      data: z.array(publicVwStorefrontPlpRowSchema).parse(data),
      count: count ?? 0,
    }
  } catch (err) {
    console.error("Parse error in getStorefrontProducts:", err)
    return null
  }
}

export async function getStorefrontProducts(params?: {
  category_slug?: PublicVwStorefrontPlpRow["category_slug"]
  brand_slug?: PublicVwStorefrontPlpRow["brand_slug"]
  collection_slug?: string
  hasDiscount?: boolean
  page?: number
  limit?: number
}): Promise<StorefrontProductsResult> {
  return (
    (await fetchStorefrontProducts(params)) ?? createEmptyStorefrontProducts()
  )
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
