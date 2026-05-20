import { createClient } from '@supabase/supabase-js'
import path from 'path'

// Dependency: None. This is the foundation.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseServiceKey)
const BUCKET_NAME = 'brand-logos'

const brandsToSeed = [
  {
    name: 'Apple',
    slug: 'apple',
    filename: 'apple-13.svg',
    website_url: 'https://apple.com',
    sort_order: 0,
  },
  {
    name: 'Samsung',
    slug: 'samsung',
    filename: 'samsung-8.svg',
    website_url: 'https://samsung.com',
    sort_order: 1,
  },
  {
    name: 'Google',
    slug: 'google',
    filename: 'google-g-2015.svg',
    website_url: 'https://store.google.com',
    sort_order: 2,
  },
  {
    name: 'Lenovo',
    slug: 'lenovo',
    filename: 'lenovo-logo-2015.svg',
    website_url: 'https://lenovo.com',
    sort_order: 3,
  },
  {
    name: 'Nintendo',
    slug: 'nintendo',
    filename: 'nintendo-2.svg',
    website_url: 'https://nintendo.com',
    sort_order: 4,
  },
  {
    name: 'Sony',
    slug: 'sony',
    filename: 'sony-logo-1.svg',
    website_url: 'https://sony.com',
    sort_order: 5,
  },
  {
    name: 'Valve',
    slug: 'valve',
    filename: 'valve-4.svg',
    website_url: 'https://valvesoftware.com',
    sort_order: 6,
  },
  {
    name: 'Microsoft',
    slug: 'microsoft',
    filename: 'microsoft-5.svg',
    website_url: 'https://microsoft.com',
    sort_order: 7,
  },
  {
    name: 'JBL',
    slug: 'jbl',
    filename: 'jbl-2.svg',
    website_url: 'https://jbl.com',
    sort_order: 8,
  },
  {
    name: 'GoPro',
    slug: 'gopro',
    filename: 'gopro-hero.svg',
    website_url: 'https://gopro.com',
    sort_order: 9,
  },
  {
    name: 'Canon',
    slug: 'canon',
    filename: 'canon-wordmark-1.svg',
    website_url: 'https://canon.com',
    sort_order: 10,
  },
  {
    name: 'Nikon',
    slug: 'nikon',
    filename: 'nikon-2.svg',
    website_url: 'https://nikon.com',
    sort_order: 11,
  },
]

async function seedBrands() {
  console.log('🚀 [01] Starting brand seed process...')

  // 1. Initialize Bucket
  const { data: buckets } = await supabase.storage.listBuckets()
  if (!buckets?.some(b => b.name === BUCKET_NAME)) {
    console.log(`🪣 Creating public bucket: '${BUCKET_NAME}'...`)
    await supabase.storage.createBucket(BUCKET_NAME, {
      public: true,
      allowedMimeTypes: [
        'image/svg+xml',
        'image/png',
        'image/jpeg',
        'image/webp',
      ],
    })
  }

  // 2. Upload & Upsert
  for (const brand of brandsToSeed) {
    try {
      const filePath = path.join(
        process.cwd(),
        'public',
        'images',
        'brands',
        brand.filename
      )

      // Use Bun's native, highly optimized file reader
      const fileBuffer = await Bun.file(filePath).arrayBuffer()

      const { error: uploadError } = await supabase.storage
        .from(BUCKET_NAME)
        .upload(brand.filename, fileBuffer, {
          contentType: 'image/svg+xml',
          upsert: true,
        })

      if (uploadError) throw uploadError

      const {
        data: { publicUrl },
      } = supabase.storage.from(BUCKET_NAME).getPublicUrl(brand.filename)

      const { error: dbError } = await supabase.from('brands').upsert(
        {
          name: brand.name,
          slug: brand.slug,
          logo_url: publicUrl,
          website_url: brand.website_url,
          sort_order: brand.sort_order,
          is_active: true,
        },
        { onConflict: 'slug' }
      )

      if (dbError) throw dbError
      console.log(`✅ Seeded: ${brand.name}`)
    } catch (error) {
      console.error(`❌ Failed: ${brand.name}`, error)
    }
  }
}

seedBrands()
