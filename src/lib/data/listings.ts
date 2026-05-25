import type {
  AvailableFilters,
  ListingFilters,
  PaginatedResult,
  PaginationParams,
  SortOption,
} from '@app-types/ui/filters'
import type { ConditionGrade, Listing } from '@app-types/product'
import { getCategoryAndDescendantIds } from '@data/categories'
import { createClient } from '@lib/supabase/server'
import { cache } from 'react'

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
    .eq('product.is_active', true)
    .eq('product.brand.is_active', true)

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

  query = query.order('id', { ascending: false })

  // Apply pagination
  const from = (pagination.page - 1) * pagination.perPage
  const to = from + pagination.perPage - 1
  query = query.range(from, to)

  // 5. Build Count Query
  let countQuery = supabase
    .from('listings')
    .select(
      'id, product:products!inner(brand:brands!inner(is_active), is_active)',
      { count: 'exact' as const, head: true }
    )
    .eq('status', 'active')
    .eq('product.is_active', true)
    .eq('product.brand.is_active', true)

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
    data: (dataRes.data as unknown as Listing[]) ?? [],
    total,
    page: pagination.page,
    perPage: pagination.perPage,
    totalPages: Math.ceil(total / pagination.perPage),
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

  if (error || !data) {
    console.error(`Error fetching listing ${listingId}:`, error)
    return null
  }

  return data as unknown as Listing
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

  if (error || !data) {
    console.error(`Error fetching listing by SKU ${sku}:`, error)
    return null
  }

  return data as unknown as Listing
})

export async function getSimilarListings(
  productId: string,
  excludeListingId: string,
  limit: number = 4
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

  if (error) {
    console.error('Error fetching similar listings:', error)
    return []
  }

  return (data as unknown as Listing[]) ?? []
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

  // V2.1: We added 'logo' to the brand inner join
  let listingsQuery = supabase
    .from('listings')
    .select(
      'storage, color_family, condition, effective_price_kes, product:products!inner(brand:brands!inner(name, slug, logo, is_active), is_active)'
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

  if (listingsRes.error || !listingsRes.data) return emptyFilters

  const listingData = listingsRes.data as unknown as Array<{
    storage: string | null
    color_family: string | null
    condition: ConditionGrade
    effective_price_kes: number
    product: {
      brand: { name: string; slug: string; logo: string | null } | null
    } | null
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
        logo: l.product.brand.logo || null,
      })
    }
  }
  const brands = Array.from(brandMap.values())

  const prices = listingData
    .map(l => l.effective_price_kes)
    .filter(p => p != null)
  const min = prices.length > 0 ? Math.min(...prices) : 0
  const max = prices.length > 0 ? Math.max(...prices) : 0

  // V2.1: Map category counts with their actual images
  const categoryCounts = new Map<
    string,
    { name: string; slug: string; image: string | null; count: number }
  >()
  for (const row of (catCountRes.data ?? []) as unknown as Array<{
    category_id: string
    category: { name: string; slug: string; image: string | null } | null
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
          image: cat.image || null,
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

  if (error) {
    console.error('Error fetching promotion listings:', error)
    return []
  }

  return (data as unknown as Listing[]) ?? []
}

/**
 * Hot Deals are specifically flagged via the featured_deal column
 * (either manually overridden by admins, or auto-triggered by a high discount_pct).
 */
export async function getHotPromotionListings(
  limit: number = 20
): Promise<Listing[]> {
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

  if (error) {
    console.error('Error fetching hot listings:', error)
    return []
  }

  return (data as unknown as Listing[]) ?? []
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
