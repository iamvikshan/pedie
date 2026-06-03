export function deriveFamily(slug: string): string {
  if (!slug) return 'generic'

  // Custom grouping logic: e.g., iphone-15-pro-max -> iphone-15
  if (slug.startsWith('iphone-')) {
    const parts = slug.split('-')
    if (parts.length >= 2) return `${parts[0]}-${parts[1]}`
  }
  if (slug.startsWith('galaxy-')) {
    const parts = slug.split('-')
    if (parts.length >= 2) return `${parts[0]}-${parts[1]}`
  }
  return slug.split('-')[0] || slug
}

export function isExternalAssetUrl(path: string | null | undefined): boolean {
  if (!path) return false
  const isAbsolute = path.startsWith('http://') || path.startsWith('https://')
  if (!isAbsolute) return false

  const cdnUrl = process.env.NEXT_PUBLIC_CDN_URL || 'https://cdn.pedie.tech'
  let cdnHostname = 'cdn.pedie.tech'
  try {
    cdnHostname = new URL(cdnUrl).hostname
  } catch {
    // Fallback
  }

  return !path.includes(cdnHostname) && !path.includes('localhost')
}

export function getCdnUrl(path: string): string {
  if (isExternalAssetUrl(path)) return path
  const base = process.env.NEXT_PUBLIC_CDN_URL || 'https://cdn.pedie.tech'
  const cleanBase = base.replace(/\/$/, '')
  const cleanPath = path.replace(/^\//, '')
  return `${cleanBase}/${cleanPath}`
}

export function resolveItemImages(
  listing:
    | {
        images?: string[] | null
        sku?: string
        color_family?: string | null
      }
    | null
    | undefined,
  product:
    | {
        image?: string | null
        slug?: string
      }
    | null
    | undefined
): string[] {
  const resolved: string[] = []
  const cdnUrl = process.env.NEXT_PUBLIC_CDN_URL || 'https://cdn.pedie.tech'
  let cdnHostname = 'cdn.pedie.tech'
  try {
    cdnHostname = new URL(cdnUrl).hostname
  } catch {
    // Fallback if cdnUrl is relative or malformed
  }

  // 1. Evaluate listing.images
  if (
    listing?.images &&
    Array.isArray(listing.images) &&
    listing.images.length > 0
  ) {
    for (const img of listing.images) {
      if (!img) continue

      // Tier 1 (External Hotlink): Starts with http AND does not contain our CDN or localhost
      if (
        img.startsWith('http') &&
        !img.includes(cdnHostname) &&
        !img.includes('localhost')
      ) {
        resolved.push(img)
      }
      // Tier 2 (Specific Listing / Product Asset): Contains /listings/ or /products/
      else if (
        img.includes('/listings/') ||
        img.includes('listings/') ||
        img.includes('/products/') ||
        img.includes('products/')
      ) {
        let cleanPath = img
        if (img.startsWith('http')) {
          try {
            const urlObj = new URL(img)
            cleanPath = urlObj.pathname
            if (cleanPath.includes('/object/public/')) {
              cleanPath = cleanPath.split('/object/public/')[1] || cleanPath
            }
          } catch {
            cleanPath = img
          }
        }
        resolved.push(getCdnUrl(cleanPath))
      }
    }
  }

  if (resolved.length > 0) {
    return resolved
  }

  // 2. Evaluate product.image
  if (product?.image) {
    const img = product.image
    // Tier 3 (Catalog Fallback): Contains /products/
    if (
      img.includes('/products/') ||
      img.includes('products/') ||
      img.includes('/products-imgs/') ||
      img.includes('products-imgs/')
    ) {
      let cleanPath = img
      if (img.startsWith('http')) {
        try {
          const urlObj = new URL(img)
          cleanPath = urlObj.pathname
          if (cleanPath.includes('/object/public/')) {
            cleanPath = cleanPath.split('/object/public/')[1] || cleanPath
          }
        } catch {
          cleanPath = img
        }
      }
      // Strip products-imgs bucket name if present to avoid double-bucket pathing
      if (cleanPath.startsWith('/products-imgs/')) {
        cleanPath = cleanPath.substring('/products-imgs/'.length)
      } else if (cleanPath.startsWith('products-imgs/')) {
        cleanPath = cleanPath.substring('products-imgs/'.length)
      }
      resolved.push(getCdnUrl(cleanPath))
      return resolved
    }
  }

  // 3. Fallback: products/{deriveFamily(productSlug)}/{colorFamily}-0.webp
  const family = deriveFamily(product?.slug || 'generic')
  const colorFamily = (listing?.color_family || 'default').toLowerCase()
  resolved.push(getCdnUrl(`products/${family}/${colorFamily}-0.webp`))

  return resolved
}
