import { createClient } from '@supabase/supabase-js'

// Dependency: Requires Brands and Categories to exist for Foreign Keys.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseServiceKey)

const googleMsProducts = [
  // --- GOOGLE SMARTPHONES ---
  {
    brandSlug: 'google',
    name: 'Pixel 9 Pro',
    slug: 'google-pixel-9-pro',
    description:
      'The ultimate AI smartphone. Featuring the Google Tensor G4 chip, an award-winning camera system, and a stunning new design.',
    key_features: [
      'Google Tensor G4 chip',
      'Pro-level triple camera system',
      'Built-in Gemini Nano AI',
      '7 years of OS updates',
    ],
    specs: {
      display: '6.3" Super Actua display, 120Hz',
      camera: '50MP Main | 48MP Ultra Wide | 48MP Telephoto',
      memory: '16GB RAM',
      os: 'Android',
    },
    images: [],
    primaryCategory: 'smartphones',
  },
  {
    brandSlug: 'google',
    name: 'Pixel 9 Pro Fold',
    slug: 'google-pixel-9-pro-fold',
    description:
      'Google’s thinnest foldable yet. Unfold a massive, immersive display powered by Google AI for ultimate multitasking.',
    key_features: [
      '8" Super Actua Flex inner display',
      'Ultra-thin foldable design',
      'Tensor G4 processor',
      'Advanced multitasking',
    ],
    specs: {
      display_main: '8.0" OLED, 120Hz',
      display_cover: '6.3" OLED, 120Hz',
      camera: '48MP Main',
      os: 'Android',
    },
    images: [],
    primaryCategory: 'smartphones',
  },
  {
    brandSlug: 'google',
    name: 'Pixel 8a',
    slug: 'google-pixel-8a',
    description:
      'Incredible AI features at an unbeatable price. The Pixel 8a brings the best of Google into a durable, colorful design.',
    key_features: [
      'Google Tensor G3 chip',
      'Best-in-class camera',
      'Audio Magic Eraser',
      'IP67 water resistance',
    ],
    specs: {
      display: '6.1" Actua display, 120Hz',
      camera: '64MP Main | 13MP Ultra Wide',
      battery: '24+ hour battery life',
      os: 'Android',
    },
    images: [],
    primaryCategory: 'smartphones',
  },

  // --- GOOGLE TABLETS & AUDIO ---
  {
    brandSlug: 'google',
    name: 'Pixel Tablet',
    slug: 'google-pixel-tablet',
    description:
      'Engineered by Google to be uniquely helpful at home and on the go. Comes with a Charging Speaker Dock.',
    key_features: [
      '11-inch screen',
      'Charging Speaker Dock included',
      'Built-in Chromecast',
      'Tensor G2 chip',
    ],
    specs: {
      display: '10.95" LCD',
      camera: '8MP Front | 8MP Rear',
      audio: 'Quad-speaker system',
      os: 'Android',
    },
    images: [],
    primaryCategory: 'tablets',
  },
  {
    brandSlug: 'google',
    name: 'Pixel Buds Pro',
    slug: 'google-pixel-buds-pro',
    description:
      'Premium wireless earbuds with Silent Seal Active Noise Cancellation and immersive spatial audio.',
    key_features: [
      'Active Noise Cancellation with Silent Seal',
      '11mm custom speaker drivers',
      'Up to 31 hours of total listening time',
      'Volume EQ',
    ],
    specs: {
      battery: 'Up to 11 hours (ANC off)',
      connection: 'Bluetooth 5.0',
      features: 'Multipoint connectivity',
      charging: 'Wireless charging case',
    },
    images: [],
    primaryCategory: 'audio',
  },

  // --- MICROSOFT LAPTOPS ---
  {
    brandSlug: 'microsoft',
    name: 'Surface Pro 11',
    slug: 'microsoft-surface-pro-11',
    description:
      'The most flexible, AI-powered 2-in-1 laptop. Featuring Snapdragon X Elite processors and a stunning OLED display.',
    key_features: [
      'Copilot+ PC',
      'OLED display option',
      'Snapdragon X Elite processor',
      'All-day battery life',
    ],
    specs: {
      display: '13" PixelSense Flow OLED, 120Hz',
      processor: 'Snapdragon X Elite / Plus',
      memory: 'Up to 32GB LPDDR5x',
      weight: '895g',
    },
    images: [],
    primaryCategory: 'laptops',
  },
  {
    brandSlug: 'microsoft',
    name: 'Surface Laptop 7',
    slug: 'microsoft-surface-laptop-7',
    description:
      'Sleek, incredibly fast, and built for AI. The Surface Laptop 7 brings record-breaking battery life to a premium ultraportable design.',
    key_features: [
      'Copilot+ PC',
      'Ultra-thin and lightweight',
      'Exceptional typing experience',
      'Up to 22 hours of battery',
    ],
    specs: {
      display: '13.8" or 15" PixelSense touchscreen',
      processor: 'Snapdragon X Elite',
      memory: 'Up to 32GB',
      os: 'Windows 11 Home',
    },
    images: [],
    primaryCategory: 'laptops',
  },
  {
    brandSlug: 'microsoft',
    name: 'Surface Laptop Studio 2',
    slug: 'microsoft-surface-laptop-studio-2',
    description:
      'The ultimate powerhouse for creators. Transition seamlessly from a high-performance laptop to an immersive creative canvas.',
    key_features: [
      'Dynamic woven hinge',
      'NVIDIA GeForce RTX 4050/4060',
      '13th Gen Intel Core i7',
      'Surface Slim Pen 2 storage',
    ],
    specs: {
      display: '14.4" PixelSense Flow, 120Hz',
      processor: 'Intel Core i7-13700H',
      graphics: 'RTX 4060',
      memory: 'Up to 64GB RAM',
    },
    images: [],
    primaryCategory: 'laptops',
  },
]

async function seedGoogleMsProducts() {
  console.log('🚀 [05] Starting Google & Microsoft products seed process...')

  // 1. Fetch Lookups
  const [{ data: brands }, { data: categories }] = await Promise.all([
    supabase.from('brands').select('id, slug'),
    supabase.from('categories').select('id, slug'),
  ])

  const brandMap = new Map((brands || []).map(b => [b.slug, b.id]))
  const categoryMap = new Map((categories || []).map(c => [c.slug, c.id]))

  // 2. Upsert Products
  for (const product of googleMsProducts) {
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

seedGoogleMsProducts()
