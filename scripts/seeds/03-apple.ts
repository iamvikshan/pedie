import { createClient } from '@supabase/supabase-js'

// Dependency: Requires Brands and Categories to exist for Foreign Keys.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseServiceKey)

const appleProducts = [
  // --- SMARTPHONES ---
  {
    brandSlug: 'apple',
    name: 'iPhone 15 Pro Max',
    slug: 'apple-iphone-15-pro-max',
    description:
      'Forged in titanium. Featuring the groundbreaking A17 Pro chip, a customizable Action button, and the most powerful iPhone camera system ever.',
    key_features: [
      'A17 Pro chip with 6-core GPU',
      'Titanium design with Action button',
      '48MP Main camera with 5x Telephoto',
      'USB-C with USB 3 speeds',
    ],
    specs: {
      display: '6.7" Super Retina XDR OLED, 120Hz',
      chip: 'A17 Pro',
      camera: '48MP Main | 12MP Ultra Wide | 12MP 5x Telephoto',
      biometrics: 'Face ID',
      os: 'iOS',
    },
    images: [],
    primaryCategory: 'smartphones',
  },
  {
    brandSlug: 'apple',
    name: 'iPhone 15 Pro',
    slug: 'apple-iphone-15-pro',
    description:
      'The first iPhone to feature an aerospace-grade titanium design, using the same alloy that spacecraft use for missions to Mars.',
    key_features: [
      'A17 Pro chip',
      'Titanium design',
      'USB-C connector',
      'Action button',
    ],
    specs: {
      display: '6.1" Super Retina XDR OLED, 120Hz',
      chip: 'A17 Pro',
      camera: '48MP Main | 12MP Ultra Wide | 12MP 3x Telephoto',
      biometrics: 'Face ID',
      os: 'iOS',
    },
    images: [],
    primaryCategory: 'smartphones',
  },
  {
    brandSlug: 'apple',
    name: 'iPhone 15',
    slug: 'apple-iphone-15',
    description:
      'Dynamic Island bubbles up alerts and Live Activities. A new 48MP Main camera captures super-high-resolution photos.',
    key_features: [
      'Dynamic Island',
      '48MP Main camera',
      'A16 Bionic chip',
      'USB-C connector',
    ],
    specs: {
      display: '6.1" Super Retina XDR OLED',
      chip: 'A16 Bionic',
      camera: '48MP Main | 12MP Ultra Wide',
      biometrics: 'Face ID',
      os: 'iOS',
    },
    images: [],
    primaryCategory: 'smartphones',
  },
  {
    brandSlug: 'apple',
    name: 'iPhone 14 Pro',
    slug: 'apple-iphone-14-pro',
    description:
      'A magical new way to interact with iPhone. Groundbreaking safety features designed to save lives. An innovative 48MP camera.',
    key_features: [
      'Dynamic Island',
      'Always-On display',
      'Crash Detection',
      'A16 Bionic chip',
    ],
    specs: {
      display: '6.1" Super Retina XDR OLED, 120Hz',
      chip: 'A16 Bionic',
      camera: '48MP Main | 12MP Ultra Wide | 12MP Telephoto',
      biometrics: 'Face ID',
      os: 'iOS',
    },
    images: [],
    primaryCategory: 'smartphones',
  },
  {
    brandSlug: 'apple',
    name: 'iPhone 13',
    slug: 'apple-iphone-13',
    description:
      'The most advanced dual-camera system ever on iPhone. Lightning-fast A15 Bionic chip. A huge leap in battery life.',
    key_features: [
      'Cinematic mode',
      'A15 Bionic chip',
      'Advanced dual-camera system',
      'Super Retina XDR display',
    ],
    specs: {
      display: '6.1" Super Retina XDR OLED',
      chip: 'A15 Bionic',
      camera: '12MP Main | 12MP Ultra Wide',
      biometrics: 'Face ID',
      os: 'iOS',
    },
    images: [],
    primaryCategory: 'smartphones',
  },

  // --- LAPTOPS ---
  {
    brandSlug: 'apple',
    name: 'MacBook Pro 14-inch (M3 Pro)',
    slug: 'apple-macbook-pro-14-m3-pro',
    description:
      'Mind-blowing. Head-turning. MacBook Pro blasts forward with the M3 Pro and M3 Max chips, the most advanced ever built for a personal computer.',
    key_features: [
      'M3 Pro or M3 Max chip',
      'Liquid Retina XDR display',
      'Up to 18 hours battery life',
      '1080p FaceTime HD camera',
    ],
    specs: {
      display: '14.2" Liquid Retina XDR, ProMotion 120Hz',
      chip: 'Apple M3 Pro / M3 Max',
      memory: 'Up to 36GB Unified Memory',
      storage: 'Up to 4TB SSD',
      weight: '1.61 kg',
    },
    images: [],
    primaryCategory: 'laptops',
  },
  {
    brandSlug: 'apple',
    name: 'MacBook Air 13-inch (M3)',
    slug: 'apple-macbook-air-13-m3',
    description:
      'Lean. Mean. M3 machine. The MacBook Air breezes through work and play, now featuring support for dual external displays.',
    key_features: [
      'M3 chip',
      'Support for two external displays',
      'Up to 18 hours battery life',
      'Fanless, silent design',
    ],
    specs: {
      display: '13.6" Liquid Retina',
      chip: 'Apple M3',
      memory: 'Up to 24GB Unified Memory',
      storage: 'Up to 2TB SSD',
      weight: '1.24 kg',
    },
    images: [],
    primaryCategory: 'laptops',
  },
  {
    brandSlug: 'apple',
    name: 'MacBook Air 13-inch (M1)',
    slug: 'apple-macbook-air-13-m1',
    description:
      'Our thinnest, lightest notebook, completely transformed by the Apple M1 chip. A refurbished classic offering incredible value.',
    key_features: [
      'Apple M1 chip',
      'Fanless design',
      'Up to 18 hours battery life',
      'Retina display',
    ],
    specs: {
      display: '13.3" Retina display',
      chip: 'Apple M1',
      memory: '8GB or 16GB Unified Memory',
      storage: 'Up to 2TB SSD',
      weight: '1.29 kg',
    },
    images: [],
    primaryCategory: 'laptops',
  },

  // --- TABLETS ---
  {
    brandSlug: 'apple',
    name: 'iPad Pro 11-inch (M4)',
    slug: 'apple-ipad-pro-11-m4',
    description:
      'The ultimate iPad experience with the most advanced display, the M4 chip, and the Apple Pencil Pro.',
    key_features: [
      'M4 chip',
      'Ultra Retina XDR display (OLED)',
      'Support for Apple Pencil Pro',
      'Impossibly thin design',
    ],
    specs: {
      display: '11" Ultra Retina XDR (Tandem OLED)',
      chip: 'Apple M4',
      camera: '12MP Wide | LiDAR Scanner',
      connector: 'USB-C (Thunderbolt)',
      os: 'iPadOS',
    },
    images: [],
    primaryCategory: 'tablets',
  },
  {
    brandSlug: 'apple',
    name: 'iPad Air 11-inch (M2)',
    slug: 'apple-ipad-air-11-m2',
    description:
      'Supercharged by M2. Featuring a beautiful Liquid Retina display, a new landscape camera, and support for Apple Pencil Pro.',
    key_features: [
      'M2 chip',
      'Landscape 12MP Ultra Wide front camera',
      'Support for Apple Pencil Pro',
      'Touch ID',
    ],
    specs: {
      display: '11" Liquid Retina',
      chip: 'Apple M2',
      camera: '12MP Wide',
      biometrics: 'Touch ID',
      os: 'iPadOS',
    },
    images: [],
    primaryCategory: 'tablets',
  },

  // --- AUDIO & WEARABLES ---
  {
    brandSlug: 'apple',
    name: 'AirPods Pro (2nd generation)',
    slug: 'apple-airpods-pro-2',
    description:
      'Reengineered for richer audio, up to 2x more Active Noise Cancellation, and Adaptive Transparency.',
    key_features: [
      'H2 chip',
      'Up to 2x more Active Noise Cancellation',
      'Adaptive Audio',
      'MagSafe Charging Case (USB-C)',
    ],
    specs: {
      chip: 'Apple H2',
      connection: 'Bluetooth 5.3',
      battery: 'Up to 6 hours listening time',
      charging: 'USB-C / MagSafe',
    },
    images: [],
    primaryCategory: 'audio',
  },
  {
    brandSlug: 'apple',
    name: 'Apple Watch Ultra 2',
    slug: 'apple-watch-ultra-2',
    description:
      'The most rugged and capable Apple Watch pushes the limits again. Featuring the all-new S9 SiP and our brightest display ever.',
    key_features: [
      'S9 SiP',
      '3000 nits peak brightness',
      'Precision dual-frequency GPS',
      'Up to 36 hours battery life',
    ],
    specs: {
      case: '49mm Titanium',
      display: 'Always-On Retina, 3000 nits',
      chip: 'S9 SiP',
      durability: 'WR100, IP6X, MIL-STD 810H',
    },
    images: [],
    primaryCategory: 'wearables',
  },
]

async function seedAppleProducts() {
  console.log('🚀 [03] Starting Apple products seed process...')

  // 1. Fetch Lookups
  const [{ data: brands }, { data: categories }] = await Promise.all([
    supabase.from('brands').select('id, slug'),
    supabase.from('categories').select('id, slug'),
  ])

  const brandMap = new Map((brands || []).map(b => [b.slug, b.id]))
  const categoryMap = new Map((categories || []).map(c => [c.slug, c.id]))

  // 2. Upsert Products
  for (const product of appleProducts) {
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

seedAppleProducts()
