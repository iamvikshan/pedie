import { createClient } from '@supabase/supabase-js'

// Dependency: Requires Brands and Categories to exist for Foreign Keys.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseServiceKey)

const cameraProducts = [
  // --- CANON ---
  {
    brandSlug: 'canon',
    name: 'EOS R5 Mark II',
    slug: 'canon-eos-r5-mark-ii',
    description:
      'Master the moment. Powerful performance built on advanced technology featuring a 45MP stacked sensor, revolutionary Eye-Control AF, and 8K 60p RAW internal video.',
    key_features: [
      '45MP Full-Frame Stacked BSI CMOS',
      '8K 60p RAW / 4K 120p 10-Bit Video',
      'Eye-Control AF & Dual Pixel Intelligent AF',
      'Up to 30 fps continuous shooting',
    ],
    specs: {
      sensor: '45.0 Megapixel Full-Frame CMOS',
      processor: 'DIGIC Accelerator + DIGIC X',
      stabilization: '5-Axis Sensor-Shift (Up to 8.5 stops)',
      mount: 'Canon RF',
    },
    images: [],
    primaryCategory: 'cameras',
  },
  {
    brandSlug: 'canon',
    name: 'EOS R6 Mark II',
    slug: 'canon-eos-r6-mark-ii',
    description:
      'A versatile hybrid mirrorless camera delivering blistering speed, class-leading autofocus, and pristine 4K 60p video oversampled from 6K.',
    key_features: [
      '24.2MP Full-Frame CMOS Sensor',
      '40 fps electronic shutter',
      'Oversampled 4K 60p video',
      'Advanced subject tracking',
    ],
    specs: {
      sensor: '24.2 Megapixel Full-Frame CMOS',
      processor: 'DIGIC X',
      stabilization: '5-Axis Sensor-Shift',
      mount: 'Canon RF',
    },
    images: [],
    primaryCategory: 'cameras',
  },

  // --- NIKON ---
  {
    brandSlug: 'nikon',
    name: 'Z8',
    slug: 'nikon-z8',
    description:
      'The ultimate hybrid camera. The Z8 packs the flagship performance of the Z9 into a smaller, lighter body, delivering stunning 45.7MP stills and 8K 60p video.',
    key_features: [
      '45.7MP Stacked CMOS Sensor',
      '8K 60p and 4K 120p video',
      'Deep Learning AF with 9 subject types',
      'Compact, weather-sealed body',
    ],
    specs: {
      sensor: '45.7 Megapixel Full-Frame Stacked CMOS',
      processor: 'EXPEED 7',
      video: 'Internal 8K 60p N-RAW',
      mount: 'Nikon Z',
    },
    images: [],
    primaryCategory: 'cameras',
  },
  {
    brandSlug: 'nikon',
    name: 'Z6 III',
    slug: 'nikon-z6-iii',
    description:
      'Outperform your expectations. Featuring a world-first partially-stacked CMOS sensor, the Z6 III unlocks blistering autofocus, a 4000-nit ultra-bright EVF, and internal 6K RAW video.',
    key_features: [
      '24.5MP Partially-Stacked CMOS Sensor',
      'Internal 6K 60p N-RAW & ProRes RAW HQ',
      '4000-nit OLED EVF',
      'Up to 120 fps continuous shooting',
    ],
    specs: {
      sensor: '24.5 Megapixel Full-Frame CMOS',
      processor: 'EXPEED 7',
      stabilization: '5-Axis Sensor-Shift',
      mount: 'Nikon Z',
    },
    images: [],
    primaryCategory: 'cameras',
  },

  // --- GOPRO ---
  {
    brandSlug: 'gopro',
    name: 'Hero 14 Black',
    slug: 'gopro-hero-14-black',
    description:
      'The most powerful action camera ever built. Powered by the GP3 processor, featuring a massive 1-inch sensor for cinematic low-light performance and mind-bending 8K resolution.',
    key_features: [
      '27MP 1-Inch Sensor',
      'GP3 Processor with AI Neural Engine',
      '8K 30p and 5.3K 120p video',
      'HyperSmooth 7.0 stabilization',
    ],
    specs: {
      sensor: '27MP 1-Inch CMOS',
      processor: 'GoPro GP3',
      video: 'Up to 8K 30p',
      durability: 'Waterproof to 33ft (10m)',
    },
    images: [],
    primaryCategory: 'cameras',
  },
  {
    brandSlug: 'gopro',
    name: 'Hero 12 Black',
    slug: 'gopro-hero-12-black',
    description:
      'Incredible image quality, even better HyperSmooth video stabilization, and a huge boost in battery life. A refurbished classic built to withstand the elements.',
    key_features: [
      '5.3K60 + 4K120 video',
      'HyperSmooth 6.0 video stabilization',
      'HDR Video & Photo',
      'Bluetooth audio support',
    ],
    specs: {
      sensor: '27MP CMOS',
      processor: 'GoPro GP2',
      video: '5.3K at 60fps',
      durability: 'Waterproof to 33ft (10m)',
    },
    images: [],
    primaryCategory: 'cameras',
  },
]

async function seedCameraProducts() {
  console.log('🚀 [08] Starting Camera products seed process...')

  // 1. Fetch Lookups
  const [{ data: brands }, { data: categories }] = await Promise.all([
    supabase.from('brands').select('id, slug'),
    supabase.from('categories').select('id, slug'),
  ])

  const brandMap = new Map((brands || []).map(b => [b.slug, b.id]))
  const categoryMap = new Map((categories || []).map(c => [c.slug, c.id]))

  // 2. Upsert Products
  for (const product of cameraProducts) {
    try {
      const brandId = brandMap.get(product.brandSlug)
      if (!brandId) {
        console.warn(
          `⚠️ Skipping ${product.name}: Brand '${product.brandSlug}' not found in DB.`
        )
        continue
      }

      const { data: savedProduct, error: prodError } = await supabase
        .from('products')
        .upsert(
          {
            brand_id: brandId,
            name: product.name,
            slug: product.slug,
            description: product.description,
            key_features: product.key_features,
            specs: product.specs,
            images: product.images,
            is_active: true,
          },
          { onConflict: 'slug' }
        )
        .select('id')
        .single()

      if (prodError) throw prodError

      const categoryId = categoryMap.get(product.primaryCategory)
      if (categoryId && savedProduct) {
        await supabase.from('product_categories').upsert(
          {
            product_id: savedProduct.id,
            category_id: categoryId,
            is_primary: true,
          },
          { onConflict: 'product_id,category_id' }
        )
      }

      console.log(`✅ Seeded: ${product.name}`)
    } catch (error) {
      console.error(`❌ Failed: ${product.name}`, error)
    }
  }
}

seedCameraProducts()
