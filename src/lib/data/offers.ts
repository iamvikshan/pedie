import type { Database } from "@app-types/supabase"
import { CATALOG_PAGE_SIZE } from "@data/filters"
import { availableFiltersSchema } from "@schemas/filters"
import { createClient } from "@lib/supabase/server"
import { Cause, Effect, Exit, queryEffect, rpcEffect } from "@lib/effect"
import { getPdpDataRpcResponseSchema } from "@schemas/offers"
import type {
  PublicVwSitemapProductsRow,
  PublicVwOfferCardsRow,
} from "@schemas/supazod"
import {
  publicVwOfferCardsRowSchema,
  publicVwSitemapProductsRowSchema,
  z,
} from "@schemas/supazod"

type StorefrontProductsResult = {
  data: PublicVwOfferCardsRow[]
  count: number
}

function createEmptyStorefrontProducts(): StorefrontProductsResult {
  return { data: [], count: 0 }
}

function parseStorefrontProducts(
  data: unknown,
  count: number | null,
): StorefrontProductsResult | null {
  try {
    return {
      data: publicVwOfferCardsRowSchema.array().parse(data),
      count: count ?? 0,
    }
  } catch (err) {
    console.error("Parse error in getStorefrontProducts:", err)
    return null
  }
}

/**
 * Every RPC in this module goes through here.
 *
 * The house rule is that a raw Supabase RPC call must not escape into a bare
 * promise chain: failures have to become tagged errors with structured context
 * instead of an unhandled rejection. Writing that wrap out six times would
 * invite the seventh to be forgotten, so it is written once.
 *
 * NOTE: this still returns `null` on failure and each caller still falls back.
 * Making a parse failure LOUD — an incident rather than an empty list — is the
 * separate `validatedRpcEffect` step in openwiki/architecture/type-boundary.md;
 * this change only stops the error from being untagged.
 */
async function callRpc<Fn extends keyof Database["public"]["Functions"]>(
  supabase: Awaited<ReturnType<typeof createClient>>,
  name: Fn,
  args: Database["public"]["Functions"][Fn]["Args"],
  context?: Record<string, unknown>,
): Promise<Database["public"]["Functions"][Fn]["Returns"] | null> {
  const exit = await Effect.runPromiseExit(
    rpcEffect(
      async () => {
        const { data, error } = await supabase.rpc(name, args)
        if (error) throw error
        return data
      },
      name,
      context,
    ),
  )

  if (Exit.isFailure(exit)) {
    const failure = Cause.findErrorOption(exit.cause)
    console.error({
      error:
        failure._tag === "Some"
          ? { code: failure.value.code, message: failure.value.message }
          : Cause.pretty(exit.cause),
      context: {
        function: `data/offers.${name}`,
        input_summary: context ?? args,
        condition: "rpc failed",
      },
    })
    return null
  }
  return exit.value
}

export async function getFilteredProducts(
  args: Database["public"]["Functions"]["get_filtered_products"]["Args"],
): Promise<z.infer<typeof publicVwOfferCardsRowSchema>[]> {
  const supabase = await createClient()
  const data = await callRpc(supabase, "get_filtered_products", args)
  if (data === null) return []

  try {
    return publicVwOfferCardsRowSchema.array().parse(data)
  } catch (err) {
    console.error("Parse error in getFilteredProducts:", err)
    return []
  }
}

const emptyFacetCounts = (): z.infer<typeof availableFiltersSchema> => ({
  conditions: {},
  storages: {},
  colors: {},
  brands: {},
  categories: {},
  attributes: {},
  discount_status: {},
  price_range: { min: 0, max: 0 },
  total: 0,
})

export async function getFacetCounts(
  args: Database["public"]["Functions"]["get_facet_counts"]["Args"],
): Promise<z.infer<typeof availableFiltersSchema>> {
  const supabase = await createClient()
  const data = await callRpc(supabase, "get_facet_counts", args)
  if (data === null) return emptyFacetCounts()

  try {
    return availableFiltersSchema.parse(data)
  } catch (err) {
    console.error("Parse error in getFacetCounts:", err)
    return emptyFacetCounts()
  }
}

export async function getStorefrontPDP(slug: string) {
  const supabase = await createClient()
  const data = await callRpc(
    supabase,
    "get_pdp_data",
    { p_slug: slug },
    {
      slug,
    },
  )

  if (!data) {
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
  category_slug: NonNullable<PublicVwOfferCardsRow["category_slug"]>,
  currentProductSlug: string,
  limit = 4,
): Promise<z.infer<typeof publicVwOfferCardsRowSchema>[]> {
  const supabase = await createClient()
  // `get_related_offer_cards` returns one card per distinct product in the
  // category via SQL DISTINCT ON.
  const data = await callRpc(supabase, "get_related_offer_cards", {
    p_category_slug: category_slug,
    p_exclude_slug: currentProductSlug,
    p_limit: limit,
  })
  if (data === null) return []

  try {
    return publicVwOfferCardsRowSchema.array().parse(data)
  } catch (err) {
    console.error("Parse error in getRelatedStorefrontProducts:", err)
    return []
  }
}

type FilterArgs =
  Database["public"]["Functions"]["get_filtered_products"]["Args"]

/**
 * Builds the RPC filter arguments, OMITTING keys rather than setting them to
 * undefined.
 *
 * `exactOptionalPropertyTypes` is on, so `{ p_category_slug: undefined }` is not
 * the same type as `{}` — and the RPC reads a missing argument as "no filter"
 * while an explicit undefined is a type error.
 */
function buildFilterArgs(params?: {
  category_slug?: PublicVwOfferCardsRow["category_slug"]
  brand_slug?: PublicVwOfferCardsRow["brand_slug"]
  hasDiscount?: boolean
}): FilterArgs {
  const filters: FilterArgs = {}
  if (params?.category_slug != null) {
    filters.p_category_slug = params.category_slug
  }
  if (params?.brand_slug != null) filters.p_filter_brands = [params.brand_slug]
  if (params?.hasDiscount != null) filters.p_has_discount = params.hasDiscount
  return filters
}

/**
 * A category or brand listing, and the paginated shop grid.
 *
 * Routes through `get_filtered_products`, which owns the pagination clamps,
 * collection publication window, and offer-level membership rules.
 *
 * `count` is the TOTAL only when a page is requested, because that is the only
 * caller that reads it. `get_facet_counts` is a heavy aggregate and the two
 * carousels here want eight cards, not a census.
 */
const PG_INT32_MAX = 2_147_483_647

function resolveFacetTotal(total: unknown, params: unknown): number | null {
  if (total === null) return null
  const result = availableFiltersSchema.safeParse(total)
  if (result.success) return result.data.total
  console.error({
    error: result.error.message,
    context: {
      function: "getStorefrontProducts",
      input_summary: params,
      condition: "invalid facet count",
    },
  })
  return null
}

async function probeNextPageAtCap(
  supabase: Awaited<ReturnType<typeof createClient>>,
  filters: FilterArgs,
  offset: number,
  limit: number,
): Promise<boolean> {
  const nextOffset = offset + limit
  if (
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    !Number.isSafeInteger(nextOffset) ||
    nextOffset > PG_INT32_MAX
  ) {
    return false
  }
  const probeRows = await callRpc(supabase, "get_filtered_products", {
    ...filters,
    p_limit: 1,
    p_offset: nextOffset,
  })
  if (probeRows === null) return false
  const parsedProbe = parseStorefrontProducts(probeRows, null)
  return parsedProbe !== null && parsedProbe.data.length > 0
}

function computeFallbackCount(
  offset: number,
  dataLength: number,
  hasMore: boolean,
): number {
  if (dataLength === 0) return 0
  return offset + dataLength + (hasMore ? 1 : 0)
}

async function resolveHasMore(args: {
  supabase: Awaited<ReturnType<typeof createClient>>
  filters: FilterArgs
  paginated: boolean
  trustedTotal: number | null
  offset: number
  limit: number
  rowCount: number
}): Promise<boolean> {
  if (!args.paginated) return false
  if (
    args.trustedTotal === null &&
    args.limit === 100 &&
    args.rowCount === args.limit
  ) {
    return probeNextPageAtCap(
      args.supabase,
      args.filters,
      args.offset,
      args.limit,
    )
  }
  return args.rowCount > args.limit
}

export async function getStorefrontProducts(params?: {
  category_slug?: PublicVwOfferCardsRow["category_slug"]
  brand_slug?: PublicVwOfferCardsRow["brand_slug"]
  hasDiscount?: boolean
  page?: number
  limit?: number
}): Promise<StorefrontProductsResult> {
  const supabase = await createClient()
  const limit = Math.min(100, Math.max(1, params?.limit ?? CATALOG_PAGE_SIZE))
  const paginated = params?.page != null
  const offset = Math.max(0, ((params?.page ?? 1) - 1) * limit)
  const filters = buildFilterArgs(params)

  const [rows, total] = await Promise.all([
    callRpc(supabase, "get_filtered_products", {
      ...filters,
      p_limit: paginated && limit < 100 ? limit + 1 : limit,
      p_offset: offset,
    }),
    paginated ? callRpc(supabase, "get_facet_counts", filters) : null,
  ])

  const parsed = rows === null ? null : parseStorefrontProducts(rows, null)
  if (parsed === null) return createEmptyStorefrontProducts()

  const trustedTotal = paginated ? resolveFacetTotal(total, params) : null
  const hasMore = await resolveHasMore({
    supabase,
    filters,
    paginated,
    trustedTotal,
    offset,
    limit,
    rowCount: parsed.data.length,
  })
  const data = hasMore ? parsed.data.slice(0, limit) : parsed.data

  return {
    data,
    count: trustedTotal ?? computeFallbackCount(offset, data.length, hasMore),
  }
}

/**
 * Every product URL the sitemap should publish.
 *
 * Reads `vw_sitemap_products`, not the card view. A card is one offer, so
 * selecting slugs from the grid yields one row per (product, offer_type) and
 * repeats the same <loc>. The view is one row per product, scoped to products
 * carrying at least one LISTABLE offer — a page nobody can buy from does not
 * belong in a sitemap.
 */
type SitemapClient = {
  from: (table: "vw_sitemap_products") => {
    select: (columns: "product_slug") => PromiseLike<{
      data: Pick<PublicVwSitemapProductsRow, "product_slug">[] | null
      error: { code?: string; message: string } | null
    }>
  }
}

export async function getAllStorefrontProductSlugs(
  client?: SitemapClient,
): Promise<{ product_slug: string }[]> {
  const supabase: SitemapClient = client ?? (await createClient())
  const exit = await Effect.runPromiseExit(
    queryEffect(
      "vw_sitemap_products",
      Promise.resolve(
        supabase.from("vw_sitemap_products").select("product_slug"),
      ).then(res => ({
        data: res.data,
        error: res.error
          ? { code: res.error.code ?? "UNKNOWN", message: res.error.message }
          : null,
      })),
    ).pipe(
      Effect.tapError(error =>
        Effect.logError("Error in getAllStorefrontProductSlugs").pipe(
          Effect.annotateLogs({ error }),
        ),
      ),
    ),
  )

  if (Exit.isFailure(exit)) {
    return []
  }

  return publicVwSitemapProductsRowSchema
    .pick({ product_slug: true })
    .array()
    .parse(exit.value)
    .flatMap(r =>
      r.product_slug === null ? [] : [{ product_slug: r.product_slug }],
    )
}
