import path from 'path'
import fs from 'fs'
import Papa from 'papaparse'

const CSV_FILENAME =
  'Pedie Listings Master Template - Pedie Listings Master Template.csv'
const OUTPUT_DIR = path.join(process.cwd(), 'public', 'images', 'products')

/**
 * Extracts the raw, high-res image URL from CDN wrappers
 */
function extractCleanUrl(rawUrl: string): string {
  if (!rawUrl) return ''

  try {
    const urlObj = new URL(rawUrl)

    // 1. Reebelo Next.js Image Optimizer
    // Extracts: https://cdn.reebelo.com/...jpg
    if (
      urlObj.hostname.includes('reebelo.com') &&
      urlObj.pathname === '/_next/image'
    ) {
      const innerUrl = urlObj.searchParams.get('url')
      if (innerUrl) return innerUrl // searchParams.get automatically decodes the URL!
    }

    // 2. Back Market CDN
    // Extracts the second https://... link
    if (rawUrl.includes('/cdn-cgi/image/') && rawUrl.includes('/https://')) {
      const parts = rawUrl.split('/https://')
      if (parts.length > 1) {
        return 'https://' + parts[1]
      }
    }

    // Return as-is for MPB and direct links
    return rawUrl
  } catch (error) {
    return rawUrl
  }
}

async function downloadImages() {
  console.log('🚀 Starting image download pipeline...')

  // Ensure public/images/products exists
  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true })
  }

  const csvPath = path.join(process.cwd(), CSV_FILENAME)

  if (!fs.existsSync(csvPath)) {
    console.error(
      `❌ CSV not found at ${csvPath}. Please ensure the file name matches.`
    )
    process.exit(1)
  }

  // Parse CSV
  const csvText = await Bun.file(csvPath).text()
  const parsed = Papa.parse(csvText, {
    header: true,
    skipEmptyLines: true,
  })

  const rows = parsed.data as Record<string, string>[]
  let successCount = 0

  for (const row of rows) {
    const productName = row['Product Name']
    const productSlug = row['Product Slug']
    const rawImageUrl = row['Product Image']

    if (!rawImageUrl || !productSlug) continue

    const cleanUrl = extractCleanUrl(rawImageUrl)

    // Guess extension (default to .jpg)
    let ext = '.jpg'
    if (cleanUrl.toLowerCase().includes('.png')) ext = '.png'
    else if (cleanUrl.toLowerCase().includes('.webp')) ext = '.webp'

    const fileName = `${productSlug}${ext}`
    const savePath = path.join(OUTPUT_DIR, fileName)

    console.log(`📥 Downloading: ${productName}`)
    console.log(`   🔗 URL: ${cleanUrl}`)

    try {
      const response = await fetch(cleanUrl)

      if (!response.ok) {
        throw new Error(`HTTP Status ${response.status}`)
      }

      const buffer = await response.arrayBuffer()
      await Bun.write(savePath, buffer)

      console.log(`   ✅ Saved as: ${fileName}\n`)
      successCount++

      // Sleep for 300ms to avoid getting rate-limited or IP-banned by CDNs
      await new Promise(resolve => setTimeout(resolve, 300))
    } catch (error: any) {
      console.error(`   ❌ Failed: ${error.message}\n`)
    }
  }

  console.log(
    `🎉 Download complete! Successfully grabbed ${successCount} images.`
  )
}

downloadImages()
