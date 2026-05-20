import { createClient } from '@supabase/supabase-js'
import fs from 'fs'
import path from 'path'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseServiceKey)

const BUCKET_NAME = 'product-images'
const IMAGES_DIR = path.join(process.cwd(), 'public', 'images', 'products')

function getContentType(filename: string): string {
  const ext = path.extname(filename).toLowerCase()
  if (ext === '.png') return 'image/png'
  if (ext === '.webp') return 'image/webp'
  return 'image/jpeg' // Default for .jpg / .jpeg / .JPG
}

async function seedProductImages() {
  console.log('🚀 [09] Starting Product Images Upload & Bind Process...')

  // 1. Ensure bucket exists
  const { data: buckets } = await supabase.storage.listBuckets()
  if (!buckets?.some(b => b.name === BUCKET_NAME)) {
    console.log(`🪣 Creating public bucket: '${BUCKET_NAME}'...`)
    await supabase.storage.createBucket(BUCKET_NAME, {
      public: true,
      allowedMimeTypes: ['image/png', 'image/jpeg', 'image/webp'],
    })
  }

  // 2. Read local directory
  if (!fs.existsSync(IMAGES_DIR)) {
    console.error(`❌ Directory not found: ${IMAGES_DIR}`)
    process.exit(1)
  }

  const files = fs.readdirSync(IMAGES_DIR).filter(file => {
    const ext = path.extname(file).toLowerCase()
    return ['.jpg', '.jpeg', '.png', '.webp'].includes(ext)
  })

  console.log(`📁 Found ${files.length} images. Processing...`)

  // We map them by slug because a product might have multiple images
  // e.g., canon-eos-r5-mark-ii.jpg AND canon-eos-r5-mark-ii-2.jpg
  const slugToImages = new Map<string, string[]>()

  for (const file of files) {
    // Basic slug extraction: "apple-iphone-15.jpg" -> "apple-iphone-15"
    // Also handles cases like "canon-eos-r5.JPG" -> "canon-eos-r5"
    let slug = path.parse(file).name.toLowerCase()

    // If you ever add suffixes like "-2" for a gallery, we can strip them here if needed,
    // but assuming your current list is 1:1, this works perfectly.

    try {
      const filePath = path.join(IMAGES_DIR, file)
      const fileBuffer = await Bun.file(filePath).arrayBuffer()
      const contentType = getContentType(file)

      console.log(`📤 Uploading: ${file}`)
      const { error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(file, fileBuffer, { contentType, upsert: true })

      if (uploadError) throw uploadError

      const {
        data: { publicUrl },
      } = supabase.storage.from(BUCKET_NAME).getPublicUrl(file)

      // Store the URL in our map
      if (!slugToImages.has(slug)) {
        slugToImages.set(slug, [])
      }
      slugToImages.get(slug)!.push(publicUrl)
    } catch (error) {
      console.error(`❌ Failed to process ${file}:`, error)
    }
  }

  // 3. Update the Database Products
  console.log('\n🔗 Binding Images to Database Products...')

  for (const [slug, urls] of slugToImages.entries()) {
    try {
      const { data, error } = await supabase
        .from('products')
        .update({ images: urls }) // Overwrites the empty [] with our new URLs array
        .eq('slug', slug)
        .select('id, name')

      if (error) throw error

      if (data && data.length > 0) {
        console.log(`✅ Bound ${urls.length} image(s) to: ${data[0].name}`)
      } else {
        console.warn(
          `⚠️ Warning: Image uploaded but no matching product found for slug '${slug}'`
        )
      }
    } catch (error) {
      console.error(`❌ Failed to update DB for slug ${slug}:`, error)
    }
  }

  console.log('🎉 Product image binding complete!')
}

seedProductImages()
