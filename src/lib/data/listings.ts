import type {
  AvailableFilters,
  ListingFilters,
  PaginatedResult,
  PaginationParams,
  SortOption,
} from '@app-types/filters'
import type { ConditionGrade, ListingWithProduct } from '@app-types/product'
import { getCategoryAndDescendantIds } from '@data/categories'
import { createClient } from '@lib/supabase/server'
import { cache } from 'react'

const LISTING_SELECT = '*, product:products!inner(*, brand:brands(*))'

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
): Promise<PaginatedResult<ListingWithProduct>> {
  const supabase = await createClient()

  let productIds: string[] | null = null

  // 1. Resolve Category to Product IDs
  if (categorySlug) {
    const { data: categoryData, error: categoryError } = await supabase
      .from('categories')
      .select('id')
      .eq('slug', categorySlug)
      .single()

    if (categoryError || !categoryData) {
      console.error(
        `Error fetching category by slug ${categorySlug}:`,
        categoryError
      )
      return emptyPaginatedResult(pagination)
    }

    const descendantIds = await getCategoryAndDescendantIds(categoryData.id)

    const { data: junctionData } = await supabase
      .from('product_categories')
      .select('product_id')
      .in('category_id', descendantIds)

    productIds = (junctionData ?? []).map(j => j.product_id)
  }

  // 2. Handle category sub-filter
  if (filters.category && filters.category.length > 0) {
    const { data: catData } = await supabase
      .from('categories')
      .select('id')
      .in('slug', filters.category)

    if (catData && catData.length > 0) {
      const allSubIds = await Promise.all(
        catData.map(c => getCategoryAndDescendantIds(c.id))
      )
      const subCatIds = new Set(allSubIds.flat())

      const { data: subJunction } = await supabase
        .from('product_categories')
        .select('product_id')
        .in('category_id', [...subCatIds])

      const subProductIds = new Set((subJunction ?? []).map(j => j.product_id))

      if (productIds) {
        productIds = productIds.filter(id => subProductIds.has(id))
      } else {
        productIds = [...subProductIds]
      }
    } else {
      productIds = []
    }
  }

  // 3. Resolve brand filter to Product IDs
  if (filters.brand && filters.brand.length > 0) {
    const { data: brandData } = await supabase
      .from('brands')
      .select('id')
      .in('slug', filters.brand)

    const brandIds = (brandData ?? []).map(b => b.id)

    if (brandIds.length === 0) return emptyPaginatedResult(pagination)

    const { data: brandProducts } = await supabase
      .from('products')
      .select('id')
      .in('brand_id', brandIds)

    const brandProductIds = new Set((brandProducts ?? []).map(p => p.id))

    if (productIds) {
      productIds = productIds.filter(id => brandProductIds.has(id))
    } else {
      productIds = [...brandProductIds]
    }

    if (productIds.length === 0) return emptyPaginatedResult(pagination)
  }

  // 4. Build Data Query
  let query = supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('status', 'active')

  if (productIds) {
    if (productIds.length === 0) return emptyPaginatedResult(pagination)
    query = query.in('product_id', productIds)
  }

  // Apply filters
  if (filters.condition && filters.condition.length > 0) {
    query = query.in('condition', filters.condition)
  }
  if (filters.storage && filters.storage.length > 0) {
    query = query.in('storage', filters.storage)
  }
  if (filters.color && filters.color.length > 0) {
    query = query.in('color_family', filters.color) // V2.1: Prefer color_family for filtering
  }
  // V2.1: Filter against effective_price_kes
  if (filters.priceMin !== undefined) {
    query = query.gte('effective_price_kes', filters.priceMin)
  }
  if (filters.priceMax !== undefined) {
    query = query.lte('effective_price_kes', filters.priceMax)
  }

  // Apply sort
  switch (sort) {
    case 'newest':
      query = query.order('created_at', { ascending: false })
      break
    case 'price-asc':
      query = query.order('effective_price_kes', { ascending: true })
      break
    case 'price-desc':
      query = query.order('effective_price_kes', { ascending: false })
      break
  }

  // Apply pagination
  const from = (pagination.page - 1) * pagination.perPage
  const to = from + pagination.perPage - 1
  query = query.range(from, to)

  // 5. Build Count Query
  let countQuery = supabase
    .from('listings')
    .select('id', { count: 'exact', head: true } as never)
    .eq('status', 'active')

  if (productIds) {
    countQuery = countQuery.in('product_id', productIds)
  }
  if (filters.condition && filters.condition.length > 0) {
    countQuery = countQuery.in('condition', filters.condition)
  }
  if (filters.storage && filters.storage.length > 0) {
    countQuery = countQuery.in('storage', filters.storage)
  }
  if (filters.color && filters.color.length > 0) {
    countQuery = countQuery.in('color_family', filters.color)
  }
  if (filters.priceMin !== undefined) {
    countQuery = countQuery.gte('effective_price_kes', filters.priceMin)
  }
  if (filters.priceMax !== undefined) {
    countQuery = countQuery.lte('effective_price_kes', filters.priceMax)
  }

  // 6. Execute Queries in Parallel
  const [dataRes, countRes] = await Promise.all([query, countQuery])

  if (dataRes.error) {
    console.error('Error fetching filtered listings:', dataRes.error)
    return emptyPaginatedResult(pagination)
  }

  const total = countRes.count ?? 0

  return {
    data: (dataRes.data as unknown as ListingWithProduct[]) ?? [],
    total,
    page: pagination.page,
    perPage: pagination.perPage,
    totalPages: Math.ceil(total / pagination.perPage),
  }
}

export async function getListingById(
  listingId: string
): Promise<ListingWithProduct | null> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('id', listingId)
    .single()

  if (error || !data) {
    console.error(`Error fetching listing ${listingId}:`, error)
    return null
  }

  return data as unknown as ListingWithProduct
}

export const getListingBySku = cache(async function getListingBySku(
  sku: string
): Promise<ListingWithProduct | null> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('sku', sku)
    .single()

  if (error || !data) {
    console.error(`Error fetching listing by SKU ${sku}:`, error)
    return null
  }

  return data as unknown as ListingWithProduct
})

export async function getSimilarListings(
  productId: string,
  excludeListingId: string,
  limit: number = 4
): Promise<ListingWithProduct[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('product_id', productId)
    .neq('id', excludeListingId)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('Error fetching similar listings:', error)
    return []
  }

  return (data as unknown as ListingWithProduct[]) ?? []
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

    if (categoryError || !categoryData) {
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

  let listingsQuery = supabase
    .from('listings')
    .select(
      'storage, color_family, condition, effective_price_kes, product:products!inner(brand:brands(name, slug))'
    )
    .eq('status', 'active')

  let categoryCountQuery = supabase
    .from('product_categories')
    .select('category_id, category:categories(name, slug)')

  if (productIds) {
    if (productIds.length === 0) return emptyFilters
    listingsQuery = listingsQuery.in('product_id', productIds)
    categoryCountQuery = categoryCountQuery.in('product_id', productIds)
  }

  // Execute in parallel
  const [listingsRes, catCountRes] = await Promise.all([
    listingsQuery,
    categoryCountQuery,
  ])

  if (listingsRes.error || !listingsRes.data) {
    console.error('Error fetching filter data:', listingsRes.error)
    return emptyFilters
  }

  const listingData = listingsRes.data as unknown as Array<{
    storage: string | null
    color_family: string | null
    condition: ConditionGrade
    effective_price_kes: number
    product: { brand: { name: string; slug: string } | null } | null
  }>

  const conditions = [
    ...new Set(listingData.map(l => l.condition).filter(Boolean)),
  ] as ConditionGrade[]
  const storages = [
    ...new Set(listingData.map(l => l.storage).filter(Boolean)),
  ] as string[]
  const colors = [
    ...new Set(listingData.map(l => l.color_family).filter(Boolean)),
  ] as string[]
  const brands = [
    ...new Set(
      listingData
        .map(l => l.product?.brand?.slug)
        .filter((b): b is string => b != null && b !== '')
    ),
  ]

  const prices = listingData
    .map(l => l.effective_price_kes)
    .filter(p => p != null)
  const min = prices.length > 0 ? Math.min(...prices) : 0
  const max = prices.length > 0 ? Math.max(...prices) : 0

  const categoryCounts = new Map<
    string,
    { name: string; slug: string; count: number }
  >()
  for (const row of (catCountRes.data ?? []) as unknown as Array<{
    category_id: string
    category: { name: string; slug: string } | null
  }>) {
    const cat = row.category
    if (cat?.slug) {
      const existing = categoryCounts.get(cat.slug)
      if (existing) {
        existing.count++
      } else {
        categoryCounts.set(cat.slug, {
          name: cat.name,
          slug: cat.slug,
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
export async function getPromotionListings(
  limit?: number
): Promise<ListingWithProduct[]> {
  const supabase = await createClient()

  let query = supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('status', 'active')
    .eq('is_sale', true)
    .order('discount_pct', { ascending: false })

  if (limit) {
    query = query.limit(limit)
  }

  const { data, error } = await query

  if (error) {
    console.error('Error fetching promotion listings:', error)
    return []
  }

  return (data as unknown as ListingWithProduct[]) ?? []
}

/**
 * Hot Deals are specifically flagged via the featured_deal column
 * (either manually overridden by admins, or auto-triggered by a high discount_pct).
 */
export async function getHotPromotionListings(
  limit: number = 20
): Promise<ListingWithProduct[]> {
  const supabase = await createClient()

  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_SELECT)
    .eq('status', 'active')
    .eq('featured_deal', true)
    .order('discount_pct', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('Error fetching hot listings:', error)
    return []
  }

  return (data as unknown as ListingWithProduct[]) ?? []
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

  return data ?? []
}
