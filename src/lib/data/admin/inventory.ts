import type { Database } from '@app-types/database'
import { createAdminClient } from '@lib/supabase/admin'
import { z } from 'zod'
import type { AdminPaginatedResult } from '@app-types/ui/admin'

type ListingStatus = Database['public']['Enums']['listing_status']
type ConditionGrade = Database['public']['Enums']['condition_grade']

type ProductInsert = Database['public']['Tables']['products']['Insert']
type ProductUpdate = Database['public']['Tables']['products']['Update']
type ListingInsert = Database['public']['Tables']['listings']['Insert']
type ListingUpdate = Database['public']['Tables']['listings']['Update']
type CategoryInsert = Database['public']['Tables']['categories']['Insert']
type CategoryUpdate = Database['public']['Tables']['categories']['Update']
type CategoryRow = Database['public']['Tables']['categories']['Row']
type BrandInsert = Database['public']['Tables']['brands']['Insert']
type BrandUpdate = Database['public']['Tables']['brands']['Update']

export type AdminProductGridRow =
  Database['public']['Views']['vw_admin_products_grid']['Row']
export type AdminListingGridRow =
  Database['public']['Views']['vw_admin_listings_grid']['Row']

const conditionGrades = [
  'new',
  'premium',
  'excellent',
  'good',
  'acceptable',
  'for_parts',
] as const
const listingStatuses = [
  'draft',
  'active',
  'reserved',
  'sold',
  'returned',
  'archived',
] as const
const listingTypes = ['standard', 'preorder', 'affiliate', 'referral'] as const

// V2.1 ZOD SCHEMA FIXES
export const productCreateSchema = z.object({
  brand_id: z.string().min(1),
  name: z.string().min(1),
  slug: z.string().min(1),
  description: z.string().nullish(),
  image: z.string().nullish(), // V2.1 fix (was images array)
  specs: z.record(z.string(), z.unknown()).nullish(),
})

export const productUpdateSchema = productCreateSchema.partial()

export const listingCreateSchema = z.object({
  product_id: z.string().min(1),
  price_kes: z.number().positive(),
  condition: z.enum(conditionGrades),
  storage: z.string().nullish(),
  color: z.string().nullish(),
  battery_health: z.number().min(0).max(100).nullish(),
  discount_pct: z.number().min(0).max(100).nullish(), // V2.1 fix (replaced sale_price_kes)
  sale_price_kes: z.number().nonnegative().nullish(),
  cost_kes: z.number().nonnegative().nullish(),
  images: z.array(z.string()).nullish(),
  featured_deal: z.boolean().optional(), // V2.1 fix
  featured_override: z.boolean().optional(), // V2.1 fix
  status: z.enum(listingStatuses).optional(),
  listing_type: z.enum(listingTypes).optional(),
  source: z.string().nullish(),
  source_url: z.string().url().nullish(),
  warranty_months: z.number().int().nonnegative().nullish(),
  attributes: z.record(z.string(), z.unknown()).nullish(),
  includes: z.array(z.string()).nullish(),
  admin_notes: z.string().nullish(),
  quantity: z.number().int().nonnegative().optional(),
  notes: z.array(z.string()).nullish(),
})

export const listingUpdateSchema = listingCreateSchema.partial()

export const categoryCreateSchema = z.object({
  name: z.string().min(1),
  slug: z.string().min(1),
  image: z.string().url().nullish(), // V2.1 fix (was image_url)
  parent_id: z.string().nullish(),
  sort_order: z.number().int().nonnegative().optional(),
})

export const categoryUpdateSchema = categoryCreateSchema.partial()

export const brandCreateSchema = z.object({
  name: z.string().min(1).max(100),
  slug: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, {
      message:
        'Slug must be lowercase alphanumeric characters and hyphens only',
    }),
  logo: z.string().nullish(),
  website: z
    .string()
    .nullish()
    .refine(
      val =>
        typeof val !== 'string' ||
        val.startsWith('http://') ||
        val.startsWith('https://'),
      { message: 'Website URL must start with http:// or https://' }
    ),
  sort_order: z.number().int().nonnegative().optional(),
})

export const brandUpdateSchema = brandCreateSchema.partial()

export type AdminListingFilters = {
  status?: string | undefined
  condition?: string | undefined
  search?: string | undefined
  categoryId?: string | undefined
  page?: number | undefined
  limit?: number | undefined
}

export type AdminProductFilters = {
  search?: string | undefined
  categoryId?: string | undefined
  page?: number | undefined
  limit?: number | undefined
}

// ── Listings CRUD ──────────────────────────────────────────────────────────

export async function getAdminListings(
  filters: AdminListingFilters = {}
): Promise<AdminPaginatedResult<AdminListingGridRow>> {
  const supabase = createAdminClient()
  const page = filters.page ?? 1
  const limit = filters.limit ?? 10
  const from = (page - 1) * limit
  const to = from + limit - 1

  let query = supabase
    .from('vw_admin_listings_grid')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })

  if (filters.status)
    query = query.eq('status', filters.status as ListingStatus)
  if (filters.condition)
    query = query.eq('condition', filters.condition as ConditionGrade)
  if (filters.search) {
    const sanitized = filters.search.replace(/[^a-zA-Z0-9\s@._-]/g, '')
    query = query.or(
      `sku.ilike.%${sanitized}%,product_name.ilike.%${sanitized}%,brand_name.ilike.%${sanitized}%`
    )
  }

  query = query.range(from, to)
  const { data, count, error } = await query

  if (error) {
    console.error('Error fetching admin listings:', error)
    return { data: [], total: 0, page, perPage: limit, totalPages: 0 }
  }

  const total = count ?? 0
  return {
    data: data ?? [],
    total,
    page,
    perPage: limit,
    totalPages: Math.ceil(total / limit),
  }
}

export async function getAdminListingById(
  id: string
): Promise<Database['public']['Tables']['listings']['Row'] | null> {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('listings')
    .select('*')
    .eq('id', id)
    .single()
  if (error) {
    console.error(`Error fetching admin listing by ID ${id}:`, error)
    return null
  }
  return data
}

export async function createListing(
  data: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const supabase = createAdminClient()
  const { data: listing, error } = await supabase
    .from('listings')
    .insert(data as ListingInsert)
    .select()
    .single()
  if (error || !listing)
    throw new Error(`Failed to create listing: ${error?.message}`)
  return listing
}

export async function updateListing(
  id: string,
  data: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const supabase = createAdminClient()
  const { data: listing, error } = await supabase
    .from('listings')
    .update(data as ListingUpdate)
    .eq('id', id)
    .select()
    .single()
  if (error || !listing)
    throw new Error(`Failed to update listing: ${error?.message}`)
  return listing
}

export async function deleteListing(id: string): Promise<boolean> {
  const supabase = createAdminClient()
  const { error } = await supabase.from('listings').delete().eq('id', id)
  if (error) throw new Error(`Failed to delete listing: ${error.message}`)
  return true
}

// ── Products CRUD ──────────────────────────────────────────────────────────

export async function getAdminProducts(
  filters: AdminProductFilters = {}
): Promise<AdminPaginatedResult<AdminProductGridRow>> {
  const supabase = createAdminClient()
  const page = filters.page ?? 1
  const limit = filters.limit ?? 10
  const from = (page - 1) * limit
  const to = from + limit - 1

  let query = supabase
    .from('vw_admin_products_grid')
    .select('*', { count: 'exact' })
    .order('created_at', { ascending: false })

  if (filters.search) {
    const sanitized = filters.search.replace(/[^a-zA-Z0-9\s@._-]/g, '')
    query = query.ilike('name', `%${sanitized}%`)
  }

  query = query.range(from, to)
  const { data, count, error } = await query

  if (error) {
    console.error('Error fetching admin products:', error)
    return { data: [], total: 0, page, perPage: limit, totalPages: 0 }
  }

  const total = count ?? 0
  return {
    data: data ?? [],
    total,
    page,
    perPage: limit,
    totalPages: Math.ceil(total / limit),
  }
}

export async function getAdminProductById(
  id: string
): Promise<Database['public']['Tables']['products']['Row'] | null> {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('products')
    .select('*')
    .eq('id', id)
    .single()
  if (error) {
    console.error(`Error fetching admin product by ID ${id}:`, error)
    return null
  }
  return data
}

export async function createProduct(
  data: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const supabase = createAdminClient()
  const { data: product, error } = await supabase
    .from('products')
    .insert(data as ProductInsert)
    .select()
    .single()
  if (error || !product)
    throw new Error(`Failed to create product: ${error?.message}`)
  return product
}

export async function updateProduct(
  id: string,
  data: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const supabase = createAdminClient()
  const { data: product, error } = await supabase
    .from('products')
    .update(data as ProductUpdate)
    .eq('id', id)
    .select()
    .single()
  if (error || !product)
    throw new Error(`Failed to update product: ${error?.message}`)
  return product
}

export async function deleteProduct(id: string): Promise<boolean> {
  const supabase = createAdminClient()
  const { error } = await supabase.from('products').delete().eq('id', id)
  if (error) throw new Error(`Failed to delete product: ${error.message}`)
  return true
}

// ── Categories CRUD ────────────────────────────────────────────────────────

export async function getAdminCategories(): Promise<CategoryRow[]> {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .order('sort_order', { ascending: true })
  if (error) {
    console.error('Error fetching categories:', error)
    return []
  }
  return data ?? []
}

export async function createCategory(
  data: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const supabase = createAdminClient()
  const { data: category, error } = await supabase
    .from('categories')
    .insert(data as CategoryInsert)
    .select()
    .single()
  if (error || !category)
    throw new Error(`Failed to create category: ${error?.message}`)
  return category
}

export async function updateCategory(
  id: string,
  data: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const supabase = createAdminClient()
  const { data: category, error } = await supabase
    .from('categories')
    .update(data as CategoryUpdate)
    .eq('id', id)
    .select()
    .single()
  if (error || !category)
    throw new Error(`Failed to update category: ${error?.message}`)
  return category
}

export async function deleteCategory(id: string): Promise<boolean> {
  const supabase = createAdminClient()
  const { error } = await supabase.from('categories').delete().eq('id', id)
  if (error) throw new Error(`Failed to delete category: ${error.message}`)
  return true
}

export type ProductForListing = {
  id: string
  name: string
  brand_id: string
}

export async function getProductsForListing(
  limit = 1000
): Promise<ProductForListing[]> {
  const result = await getAdminProducts({ limit })
  if (!result || !Array.isArray(result.data)) {
    return []
  }
  return result.data.map(p => ({
    id: String(p.id || ''),
    name: String(p.name || ''),
    brand_id: String(p.brand_id || ''),
  }))
}

export type SourcingProduct = {
  id: string
  name: string
  product_slug: string
  brand_slug: string
}

export async function getProductsForSourcing(): Promise<SourcingProduct[]> {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('products')
    .select('id, name, slug, brand:brands(slug)')
    .eq('is_active', true)
    .order('name', { ascending: true })

  if (error || !data) {
    console.error('Error fetching products for sourcing:', error)
    return []
  }

  return data.map(p => {
    const brandSlug =
      (Array.isArray(p.brand) ? p.brand[0]?.slug : p.brand?.slug) || ''
    return {
      id: p.id,
      name: p.name,
      product_slug: p.slug,
      brand_slug: brandSlug,
    }
  })
}

export type BrandRow = Database['public']['Tables']['brands']['Row']

export async function getAdminBrands(): Promise<BrandRow[]> {
  const supabase = createAdminClient()
  const { data, error } = await supabase
    .from('brands')
    .select('*')
    .order('sort_order', { ascending: true })
  if (error) {
    console.error('Error fetching brands:', error)
    return []
  }
  return data || []
}

export async function createBrand(
  data: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const supabase = createAdminClient()
  const { data: brand, error } = await supabase
    .from('brands')
    .insert(data as BrandInsert)
    .select()
    .single()
  if (error || !brand)
    throw new Error(`Failed to create brand: ${error?.message}`)
  return brand
}

export async function updateBrand(
  id: string,
  data: Record<string, unknown>
): Promise<Record<string, unknown>> {
  const supabase = createAdminClient()
  const { data: brand, error } = await supabase
    .from('brands')
    .update(data as BrandUpdate)
    .eq('id', id)
    .select()
    .single()
  if (error || !brand)
    throw new Error(`Failed to update brand: ${error?.message}`)
  return brand
}

export async function deleteBrand(id: string): Promise<boolean> {
  const supabase = createAdminClient()
  const { error } = await supabase.from('brands').delete().eq('id', id)
  if (error) throw new Error(`Failed to delete brand: ${error.message}`)
  return true
}
