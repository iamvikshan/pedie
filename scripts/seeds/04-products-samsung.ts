import { createClient } from '@supabase/supabase-js'

// Dependency: Requires Brands and Categories to exist for Foreign Keys.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseServiceKey)

const samsungProducts = [
  // --- SMARTPHONES ---
  {
    brandSlug: 'samsung',
    name: 'Galaxy S26 Ultra',
    slug: 'samsung-galaxy-s26-ultra',
    description:
      'The pinnacle of Galaxy AI. Redefining what a smartphone can do with next-generation processing, a refined titanium chassis, and unmatched zoom capabilities.',
    key_features: [
      'Next-Gen Galaxy AI',
      'Integrated S Pen',
      'Titanium frame',
      'Quad Telephoto System',
    ],
    specs: {
      display: '6.8" Dynamic AMOLED 2X, 144Hz',
      camera: '200MP Main | 50MP 5x Telephoto',
      biometrics: 'Ultrasonic Fingerprint',
      os: 'Android',
    },
    images: [],
    primaryCategory: 'smartphones',
  },
  {
    brandSlug: 'samsung',
    name: 'Galaxy S25 Ultra',
    slug: 'samsung-galaxy-s25-ultra',
    description:
      'A masterpiece of mobile engineering. The S25 Ultra combines a flattened titanium design with revolutionary AI features and a 200MP camera.',
    key_features: [
      'Galaxy AI features',
      'Flat display design',
      'Snapdragon 8 Gen 4 for Galaxy',
      'Built-in S Pen',
    ],
    specs: {
      display: '6.8" Dynamic AMOLED 2X, 120Hz',
      camera: '200MP Main | 50MP 5x Telephoto',
      battery: '5000mAh',
      os: 'Android',
    },
    images: [],
    primaryCategory: 'smartphones',
  },
  {
    brandSlug: 'samsung',
    name: 'Galaxy S24 Ultra',
    slug: 'samsung-galaxy-s24-ultra',
    description:
      'Welcome to the era of mobile AI. Empower yourself with the Galaxy S24 Ultra, featuring a tough titanium exterior and a brilliant flat display.',
    key_features: [
      'Circle to Search with Google',
      'Live Translate',
      'Corning Gorilla Armor',
      'Snapdragon 8 Gen 3',
    ],
    specs: {
      display: '6.8" Dynamic AMOLED 2X',
      camera: '200MP Main | 50MP 5x Telephoto',
      battery: '5000mAh',
      os: 'Android',
    },
    images: [],
    primaryCategory: 'smartphones',
  },
  {
    brandSlug: 'samsung',
    name: 'Galaxy Z Fold 6',
    slug: 'samsung-galaxy-z-fold-6',
    description:
      'The ultimate multitasking machine. Unfold a massive 7.6-inch screen and experience PC-like power in your pocket.',
    key_features: [
      'Lighter and thinner design',
      '7.6" Main Display',
      'Advanced multitasking',
      'Armor Aluminum frame',
    ],
    specs: {
      display_main: '7.6" AMOLED 2X',
      display_cover: '6.3" AMOLED 2X',
      camera: '50MP Main',
      os: 'Android',
    },
    images: [],
    primaryCategory: 'smartphones',
  },
  {
    brandSlug: 'samsung',
    name: 'Galaxy Z Flip 6',
    slug: 'samsung-galaxy-z-flip-6',
    description:
      'Self-expression folded into a pocket-perfect design. The Z Flip 6 brings a massive Flex Window and an upgraded 50MP camera.',
    key_features: [
      '3.4" Flex Window',
      'Improved 50MP camera',
      'All-day battery life',
      'Compact folding design',
    ],
    specs: {
      display_main: '6.7" AMOLED 2X',
      display_cover: '3.4" AMOLED',
      camera: '50MP Main | 12MP Ultra Wide',
      os: 'Android',
    },
    images: [],
    primaryCategory: 'smartphones',
  },
  {
    brandSlug: 'samsung',
    name: 'Galaxy S23 Ultra',
    slug: 'samsung-galaxy-s23-ultra',
    description:
      'Epic nights are here. Capture incredible low-light photos and video with Nightography and a massive 200MP sensor.',
    key_features: [
      'Nightography camera',
      'Snapdragon 8 Gen 2',
      'S Pen included',
      'Eco-conscious design',
    ],
    specs: {
      display: '6.8" Edge QHD+',
      camera: '200MP Main | 10x Optical Zoom',
      battery: '5000mAh',
      os: 'Android',
    },
    images: [],
    primaryCategory: 'smartphones',
  },

  // --- LAPTOPS ---
  {
    brandSlug: 'samsung',
    name: 'Galaxy Book4 Pro',
    slug: 'samsung-galaxy-book4-pro',
    description:
      'Powerful performance meets a stunning AMOLED touchscreen in an ultra-thin and light design.',
    key_features: [
      'Intel Core Ultra processor',
      'Dynamic AMOLED 2X touchscreen',
      'Anti-reflective glass',
      'Knox security',
    ],
    specs: {
      display: '14" or 16" AMOLED 2X, 120Hz',
      processor: 'Intel Core Ultra 7',
      memory: '16GB or 32GB LPDDR5X',
      storage: 'Up to 1TB NVMe',
    },
    images: [],
    primaryCategory: 'laptops',
  },
  {
    brandSlug: 'samsung',
    name: 'Galaxy Book3 Ultra',
    slug: 'samsung-galaxy-book3-ultra',
    description:
      'Unleash your creativity with NVIDIA GeForce RTX graphics and a blazing-fast Intel Core H-series processor.',
    key_features: [
      'NVIDIA GeForce RTX 4050/4070',
      '16-inch 3K AMOLED display',
      'Quad speaker system',
      'Ultra-slim aluminum body',
    ],
    specs: {
      display: '16" 3K AMOLED, 120Hz',
      processor: 'Intel Core i7/i9',
      graphics: 'RTX 4070',
      weight: '1.79 kg',
    },
    images: [],
    primaryCategory: 'laptops',
  },

  // --- TABLETS ---
  {
    brandSlug: 'samsung',
    name: 'Galaxy Tab S10 Ultra',
    slug: 'samsung-galaxy-tab-s10-ultra',
    description:
      'The ultimate canvas for creators. A massive display, unmatched power, and the responsive S Pen make this the king of Android tablets.',
    key_features: [
      '14.6" Dynamic AMOLED 2X',
      'MediaTek Dimensity 9300+',
      'S Pen included',
      'IP68 water and dust resistance',
    ],
    specs: {
      display: '14.6" AMOLED, 120Hz',
      memory: 'Up to 16GB RAM',
      storage: 'Up to 1TB',
      durability: 'IP68',
    },
    images: [],
    primaryCategory: 'tablets',
  },
  {
    brandSlug: 'samsung',
    name: 'Galaxy Tab S9 FE',
    slug: 'samsung-galaxy-tab-s9-fe',
    description:
      'Colorful design, immersive display, and IP68 water resistance. The perfect tablet for everyday entertainment and study.',
    key_features: [
      '10.9" display',
      'S Pen included',
      'IP68 rating',
      'Long-lasting battery',
    ],
    specs: {
      display: '10.9" LCD, 90Hz',
      memory: '6GB or 8GB RAM',
      battery: '8000mAh',
      os: 'Android',
    },
    images: [],
    primaryCategory: 'tablets',
  },

  // --- AUDIO & WEARABLES ---
  {
    brandSlug: 'samsung',
    name: 'Galaxy Buds3 Pro',
    slug: 'samsung-galaxy-buds3-pro',
    description:
      'Studio-quality sound, personalized for you. Featuring a stunning new design with blade lights and unparalleled Active Noise Canceling.',
    key_features: [
      'Ultimate Hi-Fi sound',
      'Blade design with LED lights',
      'Adaptive ANC',
      'Galaxy AI integration',
    ],
    specs: {
      audio: '24-bit/96kHz Hi-Fi',
      battery: 'Up to 7 hours (ANC off)',
      connection: 'Bluetooth 5.4',
    },
    images: [],
    primaryCategory: 'audio',
  },
  {
    brandSlug: 'samsung',
    name: 'Galaxy Watch 6 Classic',
    slug: 'samsung-galaxy-watch-6-classic',
    description:
      'The iconic rotating bezel returns. Track your workouts, monitor your sleep, and look great doing it with this timeless design.',
    key_features: [
      'Rotating bezel',
      'Sapphire crystal glass',
      'Advanced sleep tracking',
      'Body composition analysis',
    ],
    specs: {
      case: '43mm or 47mm Stainless Steel',
      display: 'Super AMOLED',
      durability: '5ATM + IP68',
      os: 'Wear OS',
    },
    images: [],
    primaryCategory: 'wearables',
  },
]

async function seedSamsungProducts() {
  console.log('🚀 [04] Starting Samsung products seed process...')

  // 1. Fetch Lookups
  const [{ data: brands }, { data: categories }] = await Promise.all([
    supabase.from('brands').select('id, slug'),
    supabase.from('categories').select('id, slug'),
  ])

  const brandMap = new Map((brands || []).map(b => [b.slug, b.id]))
  const categoryMap = new Map((categories || []).map(c => [c.slug, c.id]))

  // 2. Upsert Products
  for (const product of samsungProducts) {
    try {
      const brandId = brandMap.get(product.brandSlug)
      if (!brandId)
        throw new Error(`Brand ${product.brandSlug} not found in DB`)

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

seedSamsungProducts()
