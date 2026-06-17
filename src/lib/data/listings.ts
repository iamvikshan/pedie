import type {
  AvailableFilters,
  ListingFilters,
  PaginatedResult,
  PaginationParams,
  SortOption,
} from '@app-types/ui/filters'
import type { ConditionGrade, Listing } from '@app-types/product'
import { listingWithProductSchema } from '@app-types/schemas'
import { getCategoryAndDescendantIds } from '@data/categories'
import { createClient } from '@lib/supabase/server'
import { cache } from 'react'
import { z } from 'zod'

const LISTING_SELECT = '*, product:products!inner(*, brand:brands!inner(*))'

function emptyPaginatedResult<T>(
  pagination: PaginationParams
): PaginatedResult<T> {
  return {
    data: [],
    total: 0,
    page: pagination.page,
    perPage: pagination.perPage,
    totalPages: 0,
  }
}

export async function getFilteredListings(
  categorySlug: string | null,
  filters: ListingFilters,
  sort: SortOption,
  pagination: PaginationParams
): Promise<PaginatedResult<Listing>> {
  const supabase = await createClient()

  const from = (pagination.page - 1) * pagination.perPage

  const args = {
    p_limit: pagination.perPage,
    p_offset: from,
    ...(categorySlug ? { p_category_slug: categorySlug } : {}),
    ...(filters.category && filters.category.length > 0
      ? { p_filter_categories: filters.category }
      : {}),
    ...(filters.brand && filters.brand.length > 0
      ? { p_filter_brands: filters.brand }
      : {}),
    ...(filters.condition && filters.condition.length > 0
      ? { p_filter_conditions: filters.condition as string[] }
      : {}),
    ...(filters.storage && filters.storage.length > 0
      ? { p_filter_storages: filters.storage }
      : {}),
    ...(filters.color && filters.color.length > 0
      ? { p_filter_colors: filters.color }
      : {}),
    ...(filters.priceMin !== undefined
      ? { p_price_min: filters.priceMin }
      : {}),
    ...(filters.priceMax !== undefined
      ? { p_price_max: filters.priceMax }
      : {}),
    p_sort: sort,
  }

  const { data, error } = await supabase.rpc('get_filtered_listings_json', args)

  if (error) {
    console.error('Error invoking get_filtered_listings_json RPC:', error)
    return emptyPaginatedResult(pagination)
  }

  const result = data as unknown as { listings: Listing[]; total?: number }
  const total = result.total ?? 0

  try {
    const listings = z.array(listingWithProductSchema).parse(result.listings)
    return {
      data: listings,
      total,
      page: pagination.page,
      perPage: pagination.perPage,
      totalPages: Math.ceil(total / pagination.perPage),
    }
  } catch (err) {
    console.error('Schema validation error inside getFilteredListings:', err)
    return emptyPaginatedResult(pagination)
  }
}

export async function getListingById(
  listingId: string
): Promise<Listing | null> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('id', listingId)
    .single()

  try {
    if (error) {
      console.error(`Error fetching listing ${listingId}:`, error)
      return null
    }

    return listingWithProductSchema.parse(data)
  } catch (err) {
    console.error(
      `Schema validation error inside getListingById for ${listingId}:`,
      err
    )
    return null
  }
}

export const getListingBySku = cache(async function getListingBySku(
  sku: string
): Promise<Listing | null> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('sku', sku)
    .single()

  try {
    if (error) {
      console.error(`Error fetching listing by SKU ${sku}:`, error)
      return null
    }

    return listingWithProductSchema.parse(data)
  } catch (err) {
    console.error(
      `Schema validation error inside getListingBySku for SKU ${sku}:`,
      err
    )
    return null
  }
})

export async function getSimilarListings(
  productId: string,
  excludeListingId: string,
  limit = 4
): Promise<Listing[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('product_id', productId)
    .neq('id', excludeListingId)
    .eq('status', 'active')
    .eq('product.is_active', true)
    .eq('product.brand.is_active', true)
    .order('created_at', { ascending: false })
    .limit(limit)

  try {
    if (error) {
      console.error('Error fetching similar listings:', error)
      return []
    }

    return z.array(listingWithProductSchema).parse(data)
  } catch (err) {
    console.error('Schema validation error inside getSimilarListings:', err)
    return []
  }
}

export async function getAvailableFilters(
  categorySlug: string | null
): Promise<AvailableFilters> {
  const emptyFilters: AvailableFilters = {
    conditions: [],
    storages: [],
    colors: [],
    brands: [],
    priceRange: { min: 0, max: 0 },
    categories: [],
  }

  const supabase = await createClient()
  let productIds: string[] | null = null

  if (categorySlug) {
    const { data: categoryData, error: categoryError } = await supabase
      .from('categories')
      .select('id')
      .eq('slug', categorySlug)
      .single()

    if (categoryError) {
      console.error(
        `Error fetching category by slug ${categorySlug}:`,
        categoryError
      )
      return emptyFilters
    }

    const descendantIds = await getCategoryAndDescendantIds(categoryData.id)

    const { data: junctionData } = await supabase
      .from('product_categories')
      .select('product_id')
      .in('category_id', descendantIds)

    productIds = (junctionData ?? []).map(j => j.product_id)
  }

  // V2.1: We added 'logo' to the brand inner join
  let listingsQuery = supabase
    .from('listings')
    .select(
      'storage, color_family, condition, checkout_price, product:products!inner(brand:brands!inner(name, slug, logo, is_active), is_active)'
    )
    .eq('status', 'active')
    .eq('product.is_active', true)
    .eq('product.brand.is_active', true)

  // V2.1: We added 'image' to the category inner join
  let categoryCountQuery = supabase
    .from('product_categories')
    .select(
      'category_id, category:categories!inner(name, slug, image, is_active), product:products!inner(is_active, brand:brands!inner(is_active))'
    )
    .eq('category.is_active', true)
    .eq('product.is_active', true)
    .eq('product.brand.is_active', true)

  if (productIds) {
    if (productIds.length === 0) return emptyFilters
    listingsQuery = listingsQuery.in('product_id', productIds)
    categoryCountQuery = categoryCountQuery.in('product_id', productIds)
  }

  const [listingsRes, catCountRes] = await Promise.all([
    listingsQuery,
    categoryCountQuery,
  ])

  if (listingsRes.error) return emptyFilters

  const listingData = listingsRes.data as unknown as {
    storage: string | null
    color_family: string | null
    condition: ConditionGrade
    checkout_price: number
    product: {
      brand: { name: string; slug: string; logo: string | null } | null
    } | null
  }[]

  const conditions = [
    ...new Set(listingData.map(l => l.condition).filter(Boolean)),
  ] as ConditionGrade[]
  const storages = [
    ...new Set(listingData.map(l => l.storage).filter(Boolean)),
  ] as string[]
  const colors = [
    ...new Set(listingData.map(l => l.color_family).filter(Boolean)),
  ] as string[]

  // V2.1: Map deduplicated Rich Brand Objects instead of just strings
  const brandMap = new Map<
    string,
    { name: string; slug: string; logo: string | null }
  >()
  for (const l of listingData) {
    if (l.product?.brand?.slug && !brandMap.has(l.product.brand.slug)) {
      brandMap.set(l.product.brand.slug, {
        name: l.product.brand.name,
        slug: l.product.brand.slug,
        logo: l.product.brand.logo ?? null,
      })
    }
  }
  const brands = Array.from(brandMap.values())

  const prices = listingData.map(l => l.checkout_price)
  const min = prices.length > 0 ? Math.min(...prices) : 0
  const max = prices.length > 0 ? Math.max(...prices) : 0

  // V2.1: Map category counts with their actual images
  const categoryCounts = new Map<
    string,
    { name: string; slug: string; image: string | null; count: number }
  >()
  for (const row of (catCountRes.data ?? []) as unknown as {
    category_id: string
    category: { name: string; slug: string; image: string | null } | null
  }[]) {
    const cat = row.category
    if (cat?.slug) {
      const existing = categoryCounts.get(cat.slug)
      if (existing) {
        existing.count++
      } else {
        categoryCounts.set(cat.slug, {
          name: cat.name,
          slug: cat.slug,
          image: cat.image ?? null,
          count: 1,
        })
      }
    }
  }
  const categories = [...categoryCounts.values()].sort(
    (a, b) => b.count - a.count
  )

  return {
    conditions,
    storages,
    colors,
    brands,
    priceRange: { min, max },
    categories,
  }
}

/* ------------------------------------------------------------------ */
/* Promotion / Deal Listings (V2.1 Database Architecture)            */
/* ------------------------------------------------------------------ */

/**
 * Get all active listings currently marked as on sale by the database trigger,
 * sorted heavily by the best discount percentage.
 */
export async function getPromotionListings(limit?: number): Promise<Listing[]> {
  const supabase = await createClient()

  let query = supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('status', 'active')
    .eq('product.is_active', true)
    .eq('product.brand.is_active', true)
    .eq('is_sale', true)
    .order('discount_pct', { ascending: false })

  if (limit) {
    query = query.limit(limit)
  }

  const { data, error } = await query

  try {
    if (error) {
      console.error('Error fetching promotion listings:', error)
      return []
    }

    return z.array(listingWithProductSchema).parse(data)
  } catch (err) {
    console.error('Schema validation error inside getPromotionListings:', err)
    return []
  }
}

/**
 * Hot Deals are specifically flagged via the featured_deal column
 * (either manually overridden by admins, or auto-triggered by a high discount_pct).
 */
export async function getHotPromotionListings(limit = 20): Promise<Listing[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('status', 'active')
    .eq('product.is_active', true)
    .eq('product.brand.is_active', true)
    .eq('featured_deal', true)
    .order('discount_pct', { ascending: false })
    .limit(limit)

  try {
    if (error) {
      console.error('Error fetching hot listings:', error)
      return []
    }

    return z.array(listingWithProductSchema).parse(data)
  } catch (err) {
    console.error(
      'Schema validation error inside getHotPromotionListings:',
      err
    )
    return []
  }
}

/**
 * Fetch time-bound, named campaigns (e.g. "Black Friday").
 * Note: standard daily deals rely purely on getPromotionListings() above.
 */
export async function getActivePromotions() {
  const supabase = await createClient()
  const now = new Date().toISOString()

  const { data, error } = await supabase
    .from('promotions')
    .select('*')
    .eq('is_active', true)
    .lte('starts_at', now)
    .gt('ends_at', now)

  if (error) {
    console.error('Error fetching active time-bound promotions:', error)
    return []
  }

  return data
}
