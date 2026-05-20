import { createClient } from '@supabase/supabase-js'

// Dependency: Requires Brands and Categories to exist for Foreign Keys.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseServiceKey)

const lenovoProducts = [
  // --- BUSINESS (THINKPAD) ---
  {
    brandSlug: 'lenovo',
    name: 'ThinkPad X1 Carbon Gen 11',
    slug: 'lenovo-thinkpad-x1-carbon-gen-11',
    description:
      'The ultimate ultraportable business laptop. Forged from carbon fiber and magnesium, it delivers legendary durability, an unmatched keyboard, and all-day battery life.',
    key_features: [
      'Ultralight carbon fiber chassis',
      'Legendary spill-resistant keyboard',
      'Intel Evo certified',
      'Advanced ThinkShield security',
    ],
    specs: {
      display: '14" WUXGA or OLED',
      processor: 'Up to 13th Gen Intel Core i7',
      memory: 'Up to 64GB LPDDR5',
      weight: '1.12 kg',
    },
    images: [],
    primaryCategory: 'laptops',
  },
  {
    brandSlug: 'lenovo',
    name: 'ThinkPad T14 Gen 4',
    slug: 'lenovo-thinkpad-t14-gen-4',
    description:
      'The reliable workhorse of the corporate world. Built to perform, endure, and secure your most important work.',
    key_features: [
      'MIL-STD 810H tested durability',
      'Extensive port selection',
      'Rapid Charge support',
      'FHD infrared camera',
    ],
    specs: {
      display: '14" WUXGA',
      processor: 'Intel Core or AMD Ryzen Pro',
      memory: 'Up to 32GB',
      os: 'Windows 11 Pro',
    },
    images: [],
    primaryCategory: 'laptops',
  },

  // --- GAMING (LEGION) ---
  {
    brandSlug: 'lenovo',
    name: 'Legion Pro 7i Gen 8',
    slug: 'lenovo-legion-pro-7i-gen-8',
    description:
      'A desktop-caliber gaming powerhouse. Featuring the Lenovo AI Engine+ to dynamically optimize frame rates and cooling for maximum performance.',
    key_features: [
      'NVIDIA GeForce RTX 4080/4090',
      'ColdFront 5.0 cooling system',
      'Lenovo AI Engine+',
      'Per-key RGB keyboard',
    ],
    specs: {
      display: '16" WQXGA, 240Hz, 500 nits',
      processor: 'Intel Core i9-13900HX',
      memory: 'Up to 32GB DDR5',
      graphics: 'Up to RTX 4090 175W',
    },
    images: [],
    primaryCategory: 'laptops',
  },
  {
    brandSlug: 'lenovo',
    name: 'Legion Slim 5 Gen 8',
    slug: 'lenovo-legion-slim-5-gen-8',
    description:
      'Incredible gaming performance wrapped in a stealthy, portable chassis that fits perfectly into a classroom or boardroom.',
    key_features: [
      'Slim, stealthy design',
      'NVIDIA GeForce RTX 40-Series',
      'Legion TrueStrike keyboard',
      'Fast charging',
    ],
    specs: {
      display: '16" WQXGA, 165Hz',
      processor: 'AMD Ryzen 7 7840HS',
      graphics: 'RTX 4060',
      weight: '2.4 kg',
    },
    images: [],
    primaryCategory: 'laptops',
  },

  // --- CREATOR (YOGA) ---
  {
    brandSlug: 'lenovo',
    name: 'Yoga 9i Gen 8',
    slug: 'lenovo-yoga-9i-gen-8',
    description:
      'The pinnacle of 2-in-1 design. Featuring a breathtaking OLED display and a rotating Bowers & Wilkins soundbar seamlessly built into the hinge.',
    key_features: [
      'Rotating Bowers & Wilkins soundbar',
      '4K OLED touchscreen',
      'Comfort-edge design',
      'Precision Pen included',
    ],
    specs: {
      display: '14" 4K OLED, 90Hz',
      processor: 'Intel Core i7-1360P',
      memory: '16GB LPDDR5',
      form_factor: '2-in-1 Convertible',
    },
    images: [],
    primaryCategory: 'laptops',
  },

  // --- HANDHELD GAMING ---
  {
    brandSlug: 'lenovo',
    name: 'Legion Go',
    slug: 'lenovo-legion-go',
    description:
      'PC gaming goes mobile. A massive 8.8-inch QHD+ display, detachable TrueStrike controllers, and the power of AMD Ryzen Z1 Extreme in your hands.',
    key_features: [
      '8.8" QHD+ 144Hz display',
      'Detachable controllers with Hall Effect joysticks',
      'FPS mode with controller base',
      'AMD Ryzen Z1 Extreme',
    ],
    specs: {
      display: '8.8" QHD+ (2560x1600), 144Hz',
      processor: 'AMD Ryzen Z1 Extreme',
      memory: '16GB LPDDR5X',
      os: 'Windows 11',
    },
    images: [],
    primaryCategory: 'gaming', // Maps beautifully to your gaming category!
  },
]

async function seedLenovoProducts() {
  console.log('🚀 [06] Starting Lenovo products seed process...')

  // 1. Fetch Lookups
  const [{ data: brands }, { data: categories }] = await Promise.all([
    supabase.from('brands').select('id, slug'),
    supabase.from('categories').select('id, slug'),
  ])

  const brandMap = new Map((brands || []).map(b => [b.slug, b.id]))
  const categoryMap = new Map((categories || []).map(c => [c.slug, c.id]))

  // 2. Upsert Products
  for (const product of lenovoProducts) {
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

seedLenovoProducts()
