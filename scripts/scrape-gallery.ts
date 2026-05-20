import fs from 'fs'
import path from 'path'
import puppeteer from 'puppeteer-extra'
import StealthPlugin from 'puppeteer-extra-plugin-stealth'

// Add stealth plugin to bypass Cloudflare / Bot protection
puppeteer.use(StealthPlugin())

const OUTPUT_DIR = path.join(process.cwd(), 'public', 'images', 'listings')

function extractCleanUrl(rawUrl: string): string {
  if (!rawUrl) return ''
  try {
    const urlObj = new URL(rawUrl)

    // Reebelo Next.js wrapper
    if (
      urlObj.hostname.includes('reebelo.com') &&
      urlObj.pathname === '/_next/image'
    ) {
      const innerUrl = urlObj.searchParams.get('url')
      if (innerUrl) return innerUrl
    }

    // Back Market CDN wrapper
    if (rawUrl.includes('/cdn-cgi/image/') && rawUrl.includes('/https://')) {
      const parts = rawUrl.split('/https://')
      if (parts.length > 1) {
        return 'https://' + parts[1]
      }
    }

    return rawUrl
  } catch (error) {
    return rawUrl
  }
}

async function scrapeGallery() {
  const targetUrl = process.argv[2]
  const productSlug = process.argv[3]

  if (!targetUrl || !productSlug) {
    console.error('❌ Missing arguments.')
    console.log('Usage: bun run scrape-gallery.ts <URL> <PRODUCT_SLUG>')
    console.log(
      'Example: bun run scrape-gallery.ts "https://www.backmarket.com/..." "apple-iphone-15"'
    )
    process.exit(1)
  }

  console.log(`🚀 Launching stealth browser for: ${productSlug}...`)

  if (!fs.existsSync(OUTPUT_DIR)) {
    fs.mkdirSync(OUTPUT_DIR, { recursive: true })
  }

  const browser = await puppeteer.launch({
    headless: true, // Set to false if you want to watch it work
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })

  const page = await browser.newPage()

  // Set a realistic viewport
  await page.setViewport({ width: 1280, height: 800 })

  console.log('🌐 Navigating to URL (waiting for network idle)...')
  try {
    await page.goto(targetUrl, { waitUntil: 'networkidle2', timeout: 30000 })
  } catch (error: any) {
    console.warn('⚠️ Navigation timed out, but proceeding to extract anyway...')
  }

  console.log('📸 Extracting product images...')

  // Extract all image URLs from the page
  const rawUrls = await page.evaluate(() => {
    const imgs = Array.from(document.querySelectorAll('img'))
    return imgs
      .map(img => img.src)
      .filter(src => {
        // Filter heuristics: keep likely product images, drop logos/icons
        return (
          src.includes('cloudfront.net') || // Backmarket
          src.includes('reebelo.com/pim') || // Reebelo
          src.includes('product') ||
          src.includes('gallery')
        )
      })
  })

  await browser.close()

  // Clean URLs and remove duplicates
  const cleanUrls = [...new Set(rawUrls.map(extractCleanUrl))].filter(Boolean)

  if (cleanUrls.length === 0) {
    console.log('❌ No high-res product images found on that page.')
    process.exit(1)
  }

  console.log(
    `📥 Found ${cleanUrls.length} unique images. Starting download...`
  )

  let successCount = 0

  for (let i = 0; i < cleanUrls.length; i++) {
    const url = cleanUrls[i]

    // Guess extension
    let ext = '.jpg'
    if (url.toLowerCase().includes('.png')) ext = '.png'
    else if (url.toLowerCase().includes('.webp')) ext = '.webp'

    // Name format: product-slug-1.jpg, product-slug-2.jpg
    const fileName = `${productSlug}-${i + 1}${ext}`
    const savePath = path.join(OUTPUT_DIR, fileName)

    try {
      const response = await fetch(url)
      if (!response.ok) throw new Error(`Status ${response.status}`)

      const buffer = await response.arrayBuffer()
      await Bun.write(savePath, buffer)

      console.log(`  ✅ Saved: ${fileName}`)
      successCount++

      // Anti-ban delay
      await new Promise(res => setTimeout(res, 300))
    } catch (error: any) {
      console.error(`  ❌ Failed to download ${url}: ${error.message}`)
    }
  }

  console.log(
    `\n🎉 Success! Downloaded ${successCount} images to public/images/listings/`
  )
}

scrapeGallery()
