'use server'

import { createClient } from '@/lib/supabase/server'
import { createAdminClient } from '@/lib/supabase/admin'
import { getCdnUrl, deriveFamily, isExternalAssetUrl } from '@/lib/utils/asset'
import { uploadAsset, deleteAsset, copyAsset } from '@/lib/utils/r2-edge'
import { requireAdminAction } from '@/lib/auth/adminActionGuard'

/**
 * Detects the MIME type of a file buffer by inspecting its magic numbers (signatures).
 * Supports JPEG, PNG, GIF, and WebP.
 */
function detectMimeType(buffer: Buffer): string | null {
  if (buffer.length < 12) return null

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'image/jpeg'
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return 'image/png'
  }

  // GIF: GIF87a / GIF89a
  if (
    buffer[0] === 0x47 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x38 &&
    (buffer[4] === 0x37 || buffer[4] === 0x39) &&
    buffer[5] === 0x61
  ) {
    return 'image/gif'
  }

  // WebP: RIFF (4 bytes) + WEBP (4 bytes)
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'image/webp'
  }

  return null
}

export async function uploadMediaAction(formData: FormData) {
  // 1. Secure action
  await requireAdminAction()

  try {
    // 2. Extract FormData
    const file = formData.get('file') as File | null
    const hotlinkUrl = formData.get('hotlinkUrl') as string | null
    const entityType = formData.get('entityType') as string | null // product, listing, brand, category
    const identifier = formData.get('identifier') as string | null // slug or sku

    if (!entityType || !identifier) {
      throw new Error('Missing entity type or identifier for media upload')
    }

    if (file && hotlinkUrl && hotlinkUrl.trim()) {
      throw new Error(
        'Provide either a local file or an external hotlink URL, not both.'
      )
    }

    if (!file && (!hotlinkUrl || !hotlinkUrl.trim())) {
      throw new Error('Missing file or hotlink URL for media upload')
    }

    let Key = ''

    if (hotlinkUrl && hotlinkUrl.trim()) {
      const urlStr = hotlinkUrl.trim()
      if (!urlStr.startsWith('http://') && !urlStr.startsWith('https://')) {
        throw new Error(
          'Invalid hotlink URL. Must start with http:// or https://'
        )
      }
      Key = urlStr
    } else if (file) {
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

      // Detect MIME type from buffer signatures
      const detectedMime = detectMimeType(buffer)
      if (!detectedMime) {
        throw new Error(
          'Invalid file type: Could not detect a valid image signature'
        )
      }

      const allowedTypes = [
        'image/jpeg',
        'image/png',
        'image/webp',
        'image/gif',
      ]
      if (!allowedTypes.includes(detectedMime)) {
        throw new Error(
          `Invalid file type: Detected ${detectedMime}. Allowed types: ${allowedTypes.join(', ')}`
        )
      }

      // 4. Optimize with Sharp (transcode to WebP at 80% quality)
      const sharp = (await import('sharp')).default
      const optimizedBuffer = await sharp(buffer)
        .webp({ quality: 80 })
        .toBuffer()

      const crypto = await import('crypto')
      const fileHash = crypto
        .createHash('sha256')
        .update(optimizedBuffer)
        .digest('hex')
        .slice(0, 16)

      const supabase = await createClient()

      // 5. Construct Key and Resolve Path via deterministic matrix rules
      if (entityType === 'brand') {
        Key = `brands/${identifier}.webp`
      } else if (entityType === 'category') {
        Key = `categories/${identifier}.webp`
      } else if (entityType === 'product') {
        Key = `products/${deriveFamily(identifier)}/${identifier}-0.webp`
      } else if (entityType === 'listing') {
        const { data: listingData, error: listingError } = await supabase
          .from('listings')
          .select('images')
          .eq('sku', identifier)
          .maybeSingle()

        if (listingError) {
          throw new Error(
            `Database error fetching listing images: ${listingError.message}`
          )
        }
        const imagesArray = listingData?.images || []

        // Check if this file hash is already in the list of images
        const isDuplicate = imagesArray.some(
          img => typeof img === 'string' && img.endsWith(`-${fileHash}.webp`)
        )
        if (isDuplicate) {
          throw new Error(
            'Duplicate asset: This file has already been uploaded for this listing.'
          )
        }

        Key = `listings/${identifier}/${identifier}-${fileHash}.webp`
      } else {
        const extension = 'webp'
        Key = `uploads/${identifier}/${fileHash}.${extension}`
      }

      // 6. Send payload to R2 using edge-native client
      await uploadAsset(Key, optimizedBuffer, 'image/webp')
    }

    const absolutePath = getCdnUrl(Key)
    const supabase = await createClient()

    // 7. Relational Database updates saving Key
    try {
      if (entityType === 'product') {
        const { error } = await supabase
          .from('products')
          .update({ image: Key })
          .eq('slug', identifier)

        if (error) {
          throw new Error(`Database error updating product: ${error.message}`)
        }
      } else if (entityType === 'listing') {
        const { error } = await supabase.rpc('append_listing_image', {
          p_sku: identifier,
          p_url: Key,
        })

        if (error) {
          throw new Error(
            `Database error appending listing image via RPC: ${error.message}`
          )
        }
      } else if (entityType === 'brand') {
        const { error } = await supabase
          .from('brands')
          .update({ logo: Key })
          .eq('slug', identifier)

        if (error) {
          throw new Error(`Database error updating brand: ${error.message}`)
        }
      } else if (entityType === 'category') {
        const { error } = await supabase
          .from('categories')
          .update({ image: Key })
          .eq('slug', identifier)

        if (error) {
          throw new Error(`Database error updating category: ${error.message}`)
        }
      }
    } catch (dbError) {
      // Clean up uploaded R2 object on database update failure
      if (file) {
        try {
          await deleteAsset(Key)
          console.warn(
            `Successfully cleaned up R2 key ${Key} after database write failure.`
          )
        } catch (cleanupError) {
          console.error(
            `Failed to clean up R2 key ${Key} after database write failure:`,
            cleanupError
          )
        }
      }
      throw dbError
    }

    return { success: true as const, path: Key, absoluteUrl: absolutePath }
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Upload failed'
    const isDuplicate = message.toLowerCase().includes('duplicate asset')
    return {
      success: false as const,
      error: isDuplicate
        ? ('DUPLICATE_ERROR' as const)
        : ('UPLOAD_ERROR' as const),
      message,
    }
  }
}

export async function searchEntitiesAction(query: string) {
  await requireAdminAction()
  if (!query || query.trim().length < 2) return []

  const supabase = await createClient()
  const { data, error } = await supabase.rpc('search_catalog', {
    search_term: query.trim(),
    p_limit: 8,
    p_offset: 0,
  })

  if (error) {
    throw new Error(`Database error in search_catalog RPC: ${error.message}`)
  }

  return data || []
}

export async function renameMediaAction(formData: FormData) {
  // 1. Secure action
  await requireAdminAction()

  // 2. Extract values
  const oldKey = formData.get('oldKey') as string | null
  const newKey = formData.get('newKey') as string | null

  if (!oldKey || !newKey) {
    throw new Error('Missing oldKey or newKey for media rename')
  }

  // 3. Storage Copy
  await copyAsset(oldKey, newKey)

  // 4. DB update inside try-catch for rollback
  try {
    const supabase = createAdminClient()
    const { error } = await supabase.rpc('global_rename_asset', {
      p_old_path: oldKey,
      p_new_path: newKey,
    })

    if (error) {
      throw new Error(
        `Database error updating database references: ${error.message}`
      )
    }
  } catch (dbError) {
    // DB failed: Clean up the new asset and throw
    try {
      await deleteAsset(newKey)
    } catch (cleanupError) {
      console.error(
        `Failed to clean up new asset ${newKey} after DB write failure:`,
        cleanupError
      )
    }
    throw dbError
  }

  // DB succeeded: Clean up the old asset
  try {
    await deleteAsset(oldKey)
  } catch (cleanupError) {
    console.warn(
      `Failed to clean up old asset ${oldKey} after successful rename:`,
      cleanupError
    )
  }

  return { success: true }
}

export async function deleteMediaAction(path: string) {
  // 1. Auth Guard
  await requireAdminAction()

  if (!path) {
    throw new Error('Missing path for media deletion')
  }

  const supabase = createAdminClient()

  // 2. Decouple database references globally
  const { error } = await supabase.rpc('global_decouple_asset', {
    p_image_path: path,
  })

  if (error) {
    throw new Error(`Database error decoupling asset: ${error.message}`)
  }

  // 3. Delete physical R2 asset if not an external hotlink
  if (!isExternalAssetUrl(path)) {
    try {
      await deleteAsset(path)
    } catch (r2Error) {
      console.warn(
        `Decoupled DB but failed to delete R2 asset ${path}:`,
        r2Error
      )
    }
  }

  return { success: true }
}
