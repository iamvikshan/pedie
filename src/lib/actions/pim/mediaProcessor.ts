import { uploadAsset } from '@/lib/utils/r2-edge'

export type MediaProcessResult = {
  sourceUrl: string
  status: 'success' | 'error'
  storedPath?: string
  error?: string
}

const MAX_CONTENT_BYTES = 10 * 1024 * 1024 // 10MB default cap
const FETCH_TIMEOUT_MS = 10000 // 10s default timeout

export async function processPimMedia(
  urls: string[],
  entityType: string,
  identifier: string,
  ingestMode: 'download' | 'hotlink'
): Promise<MediaProcessResult[]> {
  if (ingestMode === 'hotlink') {
    return urls.map(url => ({
      sourceUrl: url,
      status: 'success',
      storedPath: url,
    }))
  }

  const sharp = (await import('sharp')).default
  const results: MediaProcessResult[] = []

  for (let i = 0; i < urls.length; i++) {
    const url = urls[i]
    if (!url) continue

    const controller = new AbortController()
    const timeoutId = setTimeout(() => {
      controller.abort()
    }, FETCH_TIMEOUT_MS)

    try {
      // 1. Validate URL scheme
      const parsedUrl = new URL(url)
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        throw new Error(`Unsupported protocol: ${parsedUrl.protocol}`)
      }

      // 2. Wrap outbound fetch with AbortController signal
      const response = await fetch(url, { signal: controller.signal })
      clearTimeout(timeoutId)

      if (!response.ok) {
        throw new Error(
          `Failed to fetch image from URL: ${url} (Status: ${response.status})`
        )
      }

      // 3. Early check Content-Length header
      const contentLength = response.headers.get('content-length')
      if (contentLength && parseInt(contentLength, 10) > MAX_CONTENT_BYTES) {
        throw new Error(
          `File size exceeds maximum limit of ${MAX_CONTENT_BYTES} bytes`
        )
      }

      // 4. Read response body as stream to enforce byte cap on missing Content-Length
      if (!response.body) {
        throw new Error('Response body is empty')
      }

      const reader = response.body.getReader()
      const chunks: Uint8Array[] = []
      let bytesRead = 0

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        if (value) {
          bytesRead += value.length
          if (bytesRead > MAX_CONTENT_BYTES) {
            await reader.cancel()
            throw new Error(
              `Stream size exceeded maximum limit of ${MAX_CONTENT_BYTES} bytes`
            )
          }
          chunks.push(value)
        }
      }

      const buffer = Buffer.concat(chunks)

      // Compress with sharp to WebP
      const optimizedBuffer = await sharp(buffer)
        .webp({ quality: 80 })
        .toBuffer()

      // Pluralize the entity type: Map product -> products, brand -> brands, category -> categories, listing -> listings
      const entityMap: Record<string, string> = {
        product: 'products',
        brand: 'brands',
        category: 'categories',
        listing: 'listings',
      }
      const entity =
        entityMap[entityType.toLowerCase()] || entityType.toLowerCase()

      // Compute deterministic R2 path. If identifier contains slashes, the directory structure is preserved.
      const key = `${entity}/${identifier}-${i}.webp`

      // Upload to R2
      await uploadAsset(key, optimizedBuffer, 'image/webp')

      results.push({
        sourceUrl: url,
        status: 'success',
        storedPath: key,
      })
    } catch (error) {
      clearTimeout(timeoutId)
      let errorMessage = 'Unknown error during PIM media processing'
      if (error instanceof Error) {
        if (error.name === 'AbortError') {
          errorMessage = `Connection timed out fetching image from URL: ${url}`
        } else {
          errorMessage = error.message
        }
      }
      console.error(`Error processing PIM media from ${url}:`, error)
      results.push({
        sourceUrl: url,
        status: 'error',
        error: errorMessage,
      })
    }
  }

  return results
}
