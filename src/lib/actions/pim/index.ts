'use server'

import type { Database, Json } from '@app-types/database'
import { requireAdminAction } from '@/lib/auth/adminActionGuard'
import { createClient } from '@/lib/supabase/server'
import { processPimMedia } from './mediaProcessor'
import { pimActionSchema } from './schemas'

export async function executePimAction(
  rawPayload: unknown
): Promise<{ success: boolean; entityId?: string; error?: string }> {
  // 1. Authenticate user as admin
  await requireAdminAction()

  // 2. Validate payload
  const parsed = pimActionSchema.safeParse(rawPayload)
  if (!parsed.success) {
    return {
      success: false,
      error: `Validation failed: ${parsed.error.issues.map(issue => issue.message).join(', ')}`,
    }
  }

  const payload = parsed.data
  const supabase = await createClient()

  try {
    switch (payload.action) {
      case 'upsert_brand': {
        const { data, error } = await supabase
          .from('brands')
          .upsert(
            {
              name: payload.name,
              slug: payload.slug,
              logo: payload.logo || null,
              website: payload.website || null,
              sort_order: payload.sort_order,
            },
            { onConflict: 'slug' }
          )
          .select('id')
          .single()

        if (error) throw error
        return { success: true, entityId: data.id }
      }

      case 'upsert_category': {
        let parentId: string | null = null
        if (payload.parent_slug) {
          const { data: parentCat } = await supabase
            .from('categories')
            .select('id')
            .eq('slug', payload.parent_slug)
            .maybeSingle()

          if (!parentCat) {
            throw new Error(
              `Parent category slug not found: ${payload.parent_slug}`
            )
          }
          parentId = parentCat.id
        }

        const { data, error } = await supabase
          .from('categories')
          .upsert(
            {
              name: payload.name,
              slug: payload.slug,
              description: payload.description || null,
              image: payload.image || null,
              parent_id: parentId,
              sort_order: payload.sort_order,
            },
            { onConflict: 'slug' }
          )
          .select('id')
          .single()

        if (error) throw error
        return { success: true, entityId: data.id }
      }

      case 'upsert_product': {
        const { data: brand } = await supabase
          .from('brands')
          .select('id')
          .eq('slug', payload.brand_slug)
          .maybeSingle()

        if (!brand) {
          throw new Error(`Brand slug not found: ${payload.brand_slug}`)
        }

        // Pre-validate categories if provided
        let categoryMap: Record<string, string> = {}
        if (payload.category_slugs && payload.category_slugs.length > 0) {
          const validSlugs = payload.category_slugs.filter(Boolean) as string[]
          if (validSlugs.length > 0) {
            const { data: categories, error: catError } = await supabase
              .from('categories')
              .select('id, slug')
              .in('slug', validSlugs)

            if (catError) throw catError

            const foundSlugsMap = new Map(categories?.map(c => [c.slug, c.id]))
            for (const slug of validSlugs) {
              if (!foundSlugsMap.has(slug)) {
                throw new Error(`Category slug not found: ${slug}`)
              }
            }
            categoryMap = Object.fromEntries(foundSlugsMap)
          }
        }

        const { data, error } = await supabase
          .from('products')
          .upsert(
            {
              brand_id: brand.id,
              name: payload.name,
              slug: payload.slug,
              description: payload.description || null,
              specs: payload.specs as Json,
              image: payload.image || null,
            },
            { onConflict: 'slug' }
          )
          .select('id')
          .single()

        if (error) throw error

        // Link categories
        if (payload.category_slugs && payload.category_slugs.length > 0) {
          for (let i = 0; i < payload.category_slugs.length; i++) {
            const catSlug = payload.category_slugs[i]
            if (!catSlug) continue

            const categoryId = categoryMap[catSlug]
            if (!categoryId) {
              throw new Error(`Category slug not found: ${catSlug}`)
            }

            const { error: juncError } = await supabase
              .from('product_categories')
              .upsert(
                {
                  product_id: data.id,
                  category_id: categoryId,
                  is_primary: i === 0,
                },
                { onConflict: 'product_id,category_id' }
              )

            if (juncError) throw juncError
          }
        }

        return { success: true, entityId: data.id }
      }

      case 'upsert_listing': {
        const { data: product } = await supabase
          .from('products')
          .select('id')
          .eq('slug', payload.product_slug)
          .maybeSingle()

        if (!product) {
          throw new Error(`Product slug not found: ${payload.product_slug}`)
        }

        // Process images with mediaProcessor helper
        const mediaResults = await processPimMedia(
          payload.images,
          'listing',
          payload.sku || payload.product_slug,
          payload.ingest_mode
        )

        const failedImage = mediaResults.find(r => r.status === 'error')
        if (failedImage) {
          throw new Error(
            `Media processing failed for ${failedImage.sourceUrl}: ${failedImage.error}`
          )
        }

        const processedImages = mediaResults
          .map(r => r.storedPath)
          .filter((p): p is string => !!p)

        const listingData = {
          product_id: product.id,
          price_kes: payload.price_kes,
          condition: payload.condition,
          color: payload.color || null,
          color_family: payload.color_family || null,
          storage: payload.storage || null,
          ram: payload.ram || null,
          battery_health: payload.battery_health ?? null,
          cost_kes: payload.cost_kes ?? null,
          local_price_kes: payload.local_price_kes ?? null,
          sale_price_kes: payload.sale_price_kes ?? null,
          images: processedImages,
          quantity: payload.quantity,
          listing_type: payload.listing_type,
          status: payload.status,
          admin_notes: payload.admin_notes || null,
          notes: payload.notes,
          includes: payload.includes,
          source: payload.source || null,
          source_url: payload.source_url || null,
        }

        if (payload.sku) {
          const { data: listing, error } = await supabase
            .from('listings')
            .upsert(
              {
                ...listingData,
                sku: payload.sku,
              } as unknown as Database['public']['Tables']['listings']['Insert'],
              { onConflict: 'sku' }
            )
            .select('id')
            .single()

          if (error) throw error
          return { success: true, entityId: listing.id }
        } else {
          // If no SKU is supplied, prevent duplication by querying existing listings.
          // Note: A composite unique constraint on (product_id, condition, color, storage, ram, color_family)
          // is highly recommended in the database schema to prevent TOCTOU race conditions under heavy concurrent import batches.
          const queryBuilder = supabase
            .from('listings')
            .select('id')
            .eq('product_id', product.id)
            .eq('condition', payload.condition)

          if (payload.color) {
            queryBuilder.eq('color', payload.color)
          } else {
            queryBuilder.is('color', null)
          }

          if (payload.storage) {
            queryBuilder.eq('storage', payload.storage)
          } else {
            queryBuilder.is('storage', null)
          }

          if (payload.ram) {
            queryBuilder.eq('ram', payload.ram)
          } else {
            queryBuilder.is('ram', null)
          }

          if (payload.color_family) {
            queryBuilder.eq('color_family', payload.color_family)
          } else {
            queryBuilder.is('color_family', null)
          }

          const { data: existingListing } = await queryBuilder
            .limit(1)
            .maybeSingle()

          if (existingListing) {
            const { data: listing, error } = await supabase
              .from('listings')
              .update(
                listingData as unknown as Database['public']['Tables']['listings']['Update']
              )
              .eq('id', existingListing.id)
              .select('id')
              .single()

            if (error) throw error
            return { success: true, entityId: listing.id }
          } else {
            const { data: listing, error } = await supabase
              .from('listings')
              .insert(
                listingData as unknown as Database['public']['Tables']['listings']['Insert']
              )
              .select('id')
              .single()

            if (error) throw error
            return { success: true, entityId: listing.id }
          }
        }
      }

      case 'append_media': {
        const mediaResults = await processPimMedia(
          payload.urls,
          payload.entity_type,
          payload.identifier,
          payload.ingest_mode
        )

        const failedImage = mediaResults.find(r => r.status === 'error')
        if (failedImage) {
          throw new Error(
            `Media processing failed for ${failedImage.sourceUrl}: ${failedImage.error}`
          )
        }

        const processedUrls = mediaResults
          .map(r => r.storedPath)
          .filter((p): p is string => !!p)

        if (payload.entity_type === 'listing') {
          let resolvedSku = payload.identifier
          const uuidRegex =
            /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
          if (uuidRegex.test(payload.identifier)) {
            const { data } = await supabase
              .from('listings')
              .select('sku')
              .eq('id', payload.identifier)
              .maybeSingle()

            if (data?.sku) {
              resolvedSku = data.sku
            }
          }

          for (const url of processedUrls) {
            const { error } = await supabase.rpc('append_listing_image', {
              p_sku: resolvedSku,
              p_url: url,
            })
            if (error) throw error
          }
        } else if (payload.entity_type === 'brand') {
          // The database schema stores a single logo image URL for brands.
          // Therefore, we intentionally assign only the first processed URL.
          const { error } = await supabase
            .from('brands')
            .update({ logo: processedUrls[0] || null })
            .eq('slug', payload.identifier)
          if (error) throw error
        } else if (payload.entity_type === 'category') {
          // The database schema stores a single category banner image URL.
          // Therefore, we intentionally assign only the first processed URL.
          const { error } = await supabase
            .from('categories')
            .update({ image: processedUrls[0] || null })
            .eq('slug', payload.identifier)
          if (error) throw error
        } else if (payload.entity_type === 'product') {
          // The database schema stores a single hero image URL for products.
          // Therefore, we intentionally assign only the first processed URL.
          const { error } = await supabase
            .from('products')
            .update({ image: processedUrls[0] || null })
            .eq('slug', payload.identifier)
          if (error) throw error
        }

        return { success: true, entityId: payload.identifier }
      }

      default:
        throw new Error('Unsupported PIM action')
    }
  } catch (error) {
    console.error('PIM Action execution error:', error)
    return {
      success: false,
      error:
        error instanceof Error ? error.message : 'Database execution failure',
    }
  }
}
