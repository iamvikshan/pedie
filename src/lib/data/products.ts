import type {
  Listing,
  ProductFamily,
  ProductWithBrand,
} from '@app-types/product'
import {
  listingWithProductSchema,
  productWithBrandSchema,
  listingRowSchema,
} from '@app-types/schemas'
import { getCategoryAndDescendantIds } from '@data/categories'
import { createClient } from '@lib/supabase/server'
import { selectRepresentative } from '@lib/products'
import { cache } from 'react'
import { z } from 'zod'

const PRODUCT_SELECT = '*, brand:brands!inner(*)'
const LISTING_WITH_PRODUCT_SELECT =
  '*, product:products!inner(*, brand:brands!inner(*))'

/**
 * Get a product family by product slug.
 * Returns the product with all its available listings and the representative.
 */
export const getFamilyBySlug = cache(async function getFamilyBySlug(
  slug: string
): Promise<ProductFamily | null> {
  const supabase = await createClient()

  const { data: product, error: productError } = await supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .eq('slug', slug)
    .eq('is_active', true)
    .eq('brand.is_active', true)
    .single()

  if (productError) return null

  const { data: listings, error: listingsError } = await supabase
    .from('listings')
    .select('*')
    .eq('product_id', product.id)
    .eq('status', 'active')
    .order('retail_price', { ascending: true })

  if (listingsError) return null

  try {
    const parsedProduct = productWithBrandSchema.parse(product)
    const allListings: Listing[] = listings.map(l => {
      const parsedRow = listingRowSchema.parse(l)
      return {
        ...parsedRow,
        product: parsedProduct,
      }
    })

    const representative = selectRepresentative(allListings)
    if (!representative) return null

    return {
      product: parsedProduct,
      listings: allListings,
      representative,
      variantCount: allListings.length,
    }
  } catch (err) {
    console.error('Schema validation error inside getFamilyBySlug:', err)
    return null
  }
})

/**
 * Get all product families (for homepage, collection pages).
 * Each product is represented by its best listing.
 * Uses a single batch query for all listings to avoid N+1.
 */
export async function getProductFamilies(
  limit?: number
): Promise<ProductFamily[]> {
  const supabase = await createClient()

  const [productsResult, listingsResult] = await Promise.all([
    supabase
      .from('products')
      .select(PRODUCT_SELECT)
      .eq('is_active', true)
      .eq('brand.is_active', true)
      .order('name', { ascending: true }),
    supabase
      .from('listings')
      .select('*')
      .eq('status', 'active')
      .order('retail_price', { ascending: true }),
  ])

  if (productsResult.error) return []
  if (listingsResult.error) return []

  try {
    const parsedProducts = productsResult.data.map(p =>
      productWithBrandSchema.parse(p)
    )
    const productsMap = new Map<string, ProductWithBrand>()
    for (const p of parsedProducts) {
      productsMap.set(p.id, p)
    }

    const listingsByProduct = new Map<string, Listing[]>()
    for (const l of listingsResult.data) {
      const parentProduct = productsMap.get(l.product_id)
      if (!parentProduct) continue
      const parsedListing = listingWithProductSchema.parse({
        ...l,
        product: parentProduct,
      })
      const existing = listingsByProduct.get(parsedListing.product_id) ?? []
      existing.push(parsedListing)
      listingsByProduct.set(parsedListing.product_id, existing)
    }

    const families: ProductFamily[] = []

    for (const product of parsedProducts) {
      const allListings = listingsByProduct.get(product.id) ?? []
      const representative = selectRepresentative(allListings)
      if (!representative) continue

      families.push({
        product,
        listings: allListings,
        representative,
        variantCount: allListings.length,
      })
    }

    return limit ? families.slice(0, limit) : families
  } catch (err) {
    console.error('Schema validation error inside getProductFamilies:', err)
    return []
  }
}

/**
 * Get related product families that share a category via product_categories junction table.
 */
export async function getRelatedFamilies(
  productId: string,
  limit = 4
): Promise<ProductFamily[]> {
  const supabase = await createClient()

  const { data: productCats } = await supabase
    .from('product_categories')
    .select('category_id')
    .eq('product_id', productId)

  if (!productCats || productCats.length === 0) return []

  const categoryIds = productCats.map(pc => pc.category_id)

  const allCatIds = await Promise.all(
    categoryIds.map(id => getCategoryAndDescendantIds(id))
  )
  const expandedCatIds = [...new Set(allCatIds.flat())]

  const { data: relatedJunction } = await supabase
    .from('product_categories')
    .select('product_id')
    .in('category_id', expandedCatIds)

  const relatedProductIds = [
    ...new Set(
      (relatedJunction ?? [])
        .map(j => j.product_id)
        .filter(id => id !== productId)
    ),
  ]

  if (relatedProductIds.length === 0) return []

  const { data: products, error: productsError } = await supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .in('id', relatedProductIds)

  if (productsError || products.length === 0) return []

  const productIds = products.map(p => p.id)

  const { data: listings, error: listingsError } = await supabase
    .from('listings')
    .select('*')
    .in('product_id', productIds)
    .eq('status', 'active')
    .order('retail_price', { ascending: true })

  if (listingsError) return []

  try {
    const parsedProducts = products.map(p => productWithBrandSchema.parse(p))
    const productsMap = new Map<string, ProductWithBrand>()
    for (const p of parsedProducts) {
      productsMap.set(p.id, p)
    }

    const listingsByProduct = new Map<string, Listing[]>()
    for (const l of listings) {
      const parentProduct = productsMap.get(l.product_id)
      if (!parentProduct) continue
      const parsedListing = listingWithProductSchema.parse({
        ...l,
        product: parentProduct,
      })
      const existing = listingsByProduct.get(parsedListing.product_id) ?? []
      existing.push(parsedListing)
      listingsByProduct.set(parsedListing.product_id, existing)
    }

    const families: ProductFamily[] = []

    for (const product of parsedProducts) {
      const allListings = listingsByProduct.get(product.id) ?? []
      const representative = selectRepresentative(allListings)
      if (!representative) continue

      families.push({
        product,
        listings: allListings,
        representative,
        variantCount: allListings.length,
      })
    }

    return families.slice(0, limit)
  } catch (err) {
    console.error('Schema validation error inside getRelatedFamilies:', err)
    return []
  }
}

/**
 * Get related individual listings that share a category, excluding a specific product.
 */
export async function getRelatedListings(
  productId: string,
  limit = 4
): Promise<Listing[]> {
  const supabase = await createClient()

  const { data: productCats } = await supabase
    .from('product_categories')
    .select('category_id')
    .eq('product_id', productId)

  if (!productCats || productCats.length === 0) return []

  const categoryIds = productCats.map(pc => pc.category_id)
  const allCatIds = await Promise.all(
    categoryIds.map(id => getCategoryAndDescendantIds(id))
  )
  const expandedCatIds = [...new Set(allCatIds.flat())]

  const { data: relatedJunction } = await supabase
    .from('product_categories')
    .select('product_id')
    .in('category_id', expandedCatIds)

  const relatedProductIds = [
    ...new Set(
      (relatedJunction ?? [])
        .map(j => j.product_id)
        .filter(id => id !== productId)
    ),
  ]

  if (relatedProductIds.length === 0) return []

  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_WITH_PRODUCT_SELECT)
    .eq('status', 'active')
    .in('product_id', relatedProductIds)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('Error fetching related listings:', error)
    return []
  }

  try {
    return z.array(listingWithProductSchema).parse(data)
  } catch (err) {
    console.error('Schema validation error inside getRelatedListings:', err)
    return []
  }
}

/**
 * Get product families for a specific category by slug.
 * Uses product_categories junction table.
 */
export async function getProductFamiliesByCategory(
  categorySlug: string,
  limit = 8
): Promise<ProductFamily[]> {
  const supabase = await createClient()

  const { data: categoryData, error: categoryError } = await supabase
    .from('categories')
    .select('id')
    .eq('slug', categorySlug)
    .single()

  if (categoryError) return []

  const categoryIds = await getCategoryAndDescendantIds(categoryData.id)

  const { data: junctionData } = await supabase
    .from('product_categories')
    .select('product_id')
    .in('category_id', categoryIds)

  const junctionProductIds = [
    ...new Set((junctionData ?? []).map(j => j.product_id)),
  ]

  if (junctionProductIds.length === 0) return []

  const { data: products, error: productsError } = await supabase
    .from('products')
    .select(PRODUCT_SELECT)
    .in('id', junctionProductIds)

  if (productsError || products.length === 0) return []

  const productIds = products.map(p => p.id)

  const { data: listings, error: listingsError } = await supabase
    .from('listings')
    .select('*')
    .in('product_id', productIds)
    .eq('status', 'active')
    .order('retail_price', { ascending: true })

  if (listingsError) return []

  try {
    const parsedProducts = products.map(p => productWithBrandSchema.parse(p))
    const productsMap = new Map<string, ProductWithBrand>()
    for (const p of parsedProducts) {
      productsMap.set(p.id, p)
    }

    const listingsByProduct = new Map<string, Listing[]>()
    for (const l of listings) {
      const parentProduct = productsMap.get(l.product_id)
      if (!parentProduct) continue
      const parsedListing = listingWithProductSchema.parse({
        ...l,
        product: parentProduct,
      })
      const existing = listingsByProduct.get(parsedListing.product_id) ?? []
      existing.push(parsedListing)
      listingsByProduct.set(parsedListing.product_id, existing)
    }

    const families: ProductFamily[] = []

    for (const product of parsedProducts) {
      const allListings = listingsByProduct.get(product.id) ?? []
      const representative = selectRepresentative(allListings)
      if (!representative) continue

      families.push({
        product,
        listings: allListings,
        representative,
        variantCount: allListings.length,
      })
    }

    return families.slice(0, limit)
  } catch (err) {
    console.error(
      'Schema validation error inside getProductFamiliesByCategory:',
      err
    )
    return []
  }
}

/* ------------------------------------------------------------------ */
/* Individual listing queries (hot deals, /deals, latest)            */
/* ------------------------------------------------------------------ */

export async function getFeaturedListings(limit = 10): Promise<Listing[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_WITH_PRODUCT_SELECT)
    .or('featured_deal.eq.true,featured_override.eq.true')
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('Error fetching featured listings:', error)
    return []
  }

  try {
    return z.array(listingWithProductSchema).parse(data)
  } catch (err) {
    console.error('Schema validation error inside getFeaturedListings:', err)
    return []
  }
}

export async function getLatestListings(limit = 10): Promise<Listing[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_WITH_PRODUCT_SELECT)
    .eq('status', 'active')
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error('Error fetching latest listings:', error)
    return []
  }

  try {
    return z.array(listingWithProductSchema).parse(data)
  } catch (err) {
    console.error('Schema validation error inside getLatestListings:', err)
    return []
  }
}

export async function getListingsByCategory(
  categorySlug: string,
  limit = 10
): Promise<Listing[]> {
  const supabase = await createClient()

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
    return []
  }

  const categoryIds = await getCategoryAndDescendantIds(categoryData.id)

  const { data: junctionData } = await supabase
    .from('product_categories')
    .select('product_id')
    .in('category_id', categoryIds)

  const productIds = [...new Set((junctionData ?? []).map(j => j.product_id))]

  if (productIds.length === 0) return []

  const { data, error } = await supabase
    .from('listings')
    .select(LISTING_WITH_PRODUCT_SELECT)
    .eq('status', 'active')
    .in('product_id', productIds)
    .order('created_at', { ascending: false })
    .limit(limit)

  if (error) {
    console.error(
      `Error fetching listings for category ${categorySlug}:`,
      error
    )
    return []
  }

  try {
    return z.array(listingWithProductSchema).parse(data)
  } catch (err) {
    console.error('Schema validation error inside getListingsByCategory:', err)
    return []
  }
}
