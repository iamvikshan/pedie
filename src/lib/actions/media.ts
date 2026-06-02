'use server'

import { createClient } from '@/lib/supabase/server'
import { getCdnUrl } from '@/lib/utils/asset'
import { getR2Client } from '@/lib/utils/r2'
import { requireAdminAction } from '@/lib/auth/adminActionGuard'
import { sanitizeForPostgrest } from '@/lib/supabase/utils'

export async function uploadMediaAction(formData: FormData) {
  // 1. Secure action
  await requireAdminAction()

  // 2. Extract FormData
  const file = formData.get('file') as File | null
  const entityType = formData.get('entityType') as string | null // product, listing, brand, category
  const identifier = formData.get('identifier') as string | null // slug or sku

  if (!file || !entityType || !identifier) {
    throw new Error('Missing file, entity type, or identifier for media upload')
  }

  // Validate file type
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif']
  if (!allowedTypes.includes(file.type)) {
    throw new Error(
      `Invalid file type: ${file.type}. Allowed types: ${allowedTypes.join(', ')}`
    )
  }

  // Validate file size (10MB max)
  const maxSize = 10 * 1024 * 1024
  if (file.size > maxSize) {
    throw new Error(
      `File too large: ${file.size} bytes. Max size allowed is ${maxSize} bytes`
    )
  }

  // 3. Process image to Buffer
  const arrayBuffer = await file.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  // 4. Optimize with Sharp (transcode to WebP at 80% quality)
  const sharp = (await import('sharp')).default
  const optimizedBuffer = await sharp(buffer).webp({ quality: 80 }).toBuffer()

  // 5. Construct Key
  const extension = 'webp'
  const cleanFileName = file.name
    .replace(/\.[^/.]+$/, '')
    .toLowerCase()
    .replace(/\s+/g, '-')

  let Key = ''
  if (entityType === 'brand') {
    Key = `brand-logos/${identifier}.${extension}`
  } else if (entityType === 'category') {
    Key = `categories/${identifier}.${extension}`
  } else if (entityType === 'product') {
    Key = `products/${identifier}/${cleanFileName}.${extension}`
  } else if (entityType === 'listing') {
    Key = `listings/${identifier}/${cleanFileName}.${extension}`
  } else {
    Key = `uploads/${identifier}/${cleanFileName}.${extension}`
  }

  // 6. Dynamically import S3 command and send payload
  const { PutObjectCommand } = await import('@aws-sdk/client-s3')
  const client = await getR2Client()

  const Bucket = process.env.R2_BUCKET_NAME || 'pedie-stuff'
  await client.send(
    new PutObjectCommand({
      Bucket,
      Key,
      Body: optimizedBuffer,
      ContentType: 'image/webp',
    })
  )

  const absolutePath = getCdnUrl(Key)
  const supabase = await createClient()

  // 7. Relational Database updates
  try {
    if (entityType === 'product') {
      const { error } = await supabase
        .from('products')
        .update({ image: absolutePath })
        .eq('slug', identifier)

      if (error) {
        throw new Error(`Database error updating product: ${error.message}`)
      }
    } else if (entityType === 'listing') {
      const { error } = await supabase.rpc('append_listing_image', {
        p_sku: identifier,
        p_url: absolutePath,
      })

      if (error) {
        throw new Error(
          `Database error appending listing image via RPC: ${error.message}`
        )
      }
    }
  } catch (dbError) {
    // Clean up uploaded R2 object on database update failure
    try {
      const { DeleteObjectCommand } = await import('@aws-sdk/client-s3')
      await client.send(
        new DeleteObjectCommand({
          Bucket,
          Key,
        })
      )
      console.warn(
        `Successfully cleaned up R2 key ${Key} after database write failure.`
      )
    } catch (cleanupError) {
      console.error(
        `Failed to clean up R2 key ${Key} after database write failure:`,
        cleanupError
      )
    }
    throw dbError
  }

  return { success: true, path: Key, absoluteUrl: absolutePath }
}

export async function searchEntitiesAction(query: string) {
  await requireAdminAction()
  if (!query || query.trim().length < 2) return { products: [], listings: [] }

  const cleanQuery = sanitizeForPostgrest(query.trim())
  if (!cleanQuery || cleanQuery.length < 2)
    return { products: [], listings: [] }

  const supabase = await createClient()

  // Search products (slug, name)
  const { data: products } = await supabase
    .from('products')
    .select('id, name, slug, image')
    .or(`name.ilike.%${cleanQuery}%,slug.ilike.%${cleanQuery}%`)
    .limit(8)

  // Search listings (sku) joining products for name info
  const { data: listings } = await supabase
    .from('listings')
    .select('id, sku, color_family, images, products(name)')
    .ilike('sku', `%${cleanQuery}%`)
    .limit(8)

  return {
    products: products || [],
    listings: (listings || []).map(l => ({
      id: l.id,
      sku: l.sku,
      color_family: l.color_family,
      images: l.images,
      productName:
        (l.products as unknown as { name: string } | null)?.name ||
        'Unknown Product',
    })),
  }
}
