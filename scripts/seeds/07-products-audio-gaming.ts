import { createClient } from '@supabase/supabase-js'

// Dependency: Requires Brands and Categories to exist for Foreign Keys.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseServiceKey)

const audioGamingProducts = [
  // --- SONY (GAMING & AUDIO) ---
  {
    brandSlug: 'sony',
    name: 'PlayStation 5 Slim (Disc Edition)',
    slug: 'sony-playstation-5-slim-disc',
    description:
      'Experience lightning-fast loading with an ultra-high-speed SSD, deeper immersion with support for haptic feedback, adaptive triggers, and 3D Audio, and an all-new generation of incredible PlayStation games.',
    key_features: [
      'Slimmer, more compact design',
      '1TB Ultra-high-speed SSD',
      'Ray Tracing support',
      'DualSense wireless controller included',
    ],
    specs: {
      storage: '1TB Custom NVMe SSD',
      video: '4K at 120Hz, 8K output',
      audio: 'Tempest 3D AudioTech',
      drive: 'Ultra HD Blu-ray',
    },
    images: [],
    primaryCategory: 'gaming',
  },
  {
    brandSlug: 'sony',
    name: 'WH-1000XM5 Wireless Headphones',
    slug: 'sony-wh-1000xm5',
    description:
      'Our industry-leading noise cancellation just took its biggest step up. With two processors controlling eight microphones, Auto NC Optimizer, and a new lightweight design.',
    key_features: [
      'Industry-leading noise cancellation',
      'Auto NC Optimizer',
      'Up to 30-hour battery life',
      'Ultra-comfortable, lightweight design',
    ],
    specs: {
      type: 'Closed, dynamic',
      driver_unit: '30mm',
      bluetooth: '5.2',
      weight: '250g',
    },
    images: [],
    primaryCategory: 'audio',
  },
  {
    brandSlug: 'sony',
    name: 'WF-1000XM5 Wireless Earbuds',
    slug: 'sony-wf-1000xm5',
    description:
      'The best truly wireless noise canceling earbuds. Featuring the new Integrated Processor V2, unlocking the full potential of our HD Noise Canceling Processor QN2e.',
    key_features: [
      'Astounding noise cancellation',
      'High-Resolution Audio Wireless',
      'AI-based noise reduction algorithm',
      'IPX4 water resistance',
    ],
    specs: {
      driver: '8.4mm Dynamic Driver X',
      bluetooth: '5.3',
      battery: 'Up to 8 hours (24 hours with case)',
      charging: 'Wireless Qi',
    },
    images: [],
    primaryCategory: 'audio',
  },

  // --- JBL (AUDIO) ---
  {
    brandSlug: 'jbl',
    name: 'Flip 6',
    slug: 'jbl-flip-6',
    description:
      'The beat goes on with the JBL Flip 6 2-way speaker system, engineered to deliver loud, crystal clear, powerful sound. Easy to carry and fully waterproof.',
    key_features: [
      'IP67 waterproof and dustproof',
      '12 hours of playtime',
      'Bold design',
      'PartyBoost compatible',
    ],
    specs: {
      output_power: '20W RMS for woofer, 10W RMS for tweeter',
      bluetooth: '5.1',
      weight: '550g',
    },
    images: [],
    primaryCategory: 'audio',
  },
  {
    brandSlug: 'jbl',
    name: 'Charge 5',
    slug: 'jbl-charge-5',
    description:
      'Take the party with you no matter the weather. The JBL Charge 5 speaker delivers bold JBL Original Pro Sound with a built-in powerbank.',
    key_features: [
      'Built-in powerbank charges devices',
      '20 hours of playtime',
      'IP67 waterproof and dustproof',
      'Wireless Bluetooth streaming',
    ],
    specs: {
      output_power: '30W RMS woofer, 10W RMS tweeter',
      battery: '7500mAh',
      bluetooth: '5.1',
      weight: '960g',
    },
    images: [],
    primaryCategory: 'audio',
  },

  // --- NINTENDO (HANDHELD GAMING) ---
  {
    brandSlug: 'nintendo',
    name: 'Switch OLED Model',
    slug: 'nintendo-switch-oled',
    description:
      'Play at home or on the go with a vibrant 7-inch OLED screen, a wide adjustable stand, a dock with a wired LAN port, and 64 GB of internal storage.',
    key_features: [
      '7-inch OLED screen',
      'Wide, adjustable stand',
      'Built-in wired LAN port',
      '64 GB internal storage',
    ],
    specs: {
      display: '7.0" OLED (1280x720)',
      storage: '64GB',
      battery: '4.5 - 9 hours',
      modes: 'TV, Tabletop, Handheld',
    },
    images: [],
    primaryCategory: 'gaming',
  },
  {
    brandSlug: 'nintendo',
    name: 'Switch Lite',
    slug: 'nintendo-switch-lite',
    description:
      'Dedicated to handheld play. The Nintendo Switch Lite is a compact, lightweight addition to the Switch family with integrated controls.',
    key_features: [
      'Optimized for personal, handheld play',
      'Compact and lightweight',
      'Built-in controllers',
      'Compatible with all handheld Switch games',
    ],
    specs: {
      display: '5.5" LCD Touchscreen',
      storage: '32GB',
      battery: '3 - 7 hours',
      weight: '277g',
    },
    images: [],
    primaryCategory: 'gaming',
  },

  // --- VALVE (HANDHELD PC GAMING) ---
  {
    brandSlug: 'valve',
    name: 'Steam Deck OLED',
    slug: 'valve-steam-deck-oled',
    description:
      'Your Steam library, anywhere. The Steam Deck OLED features a stunning HDR screen, longer battery life, and faster downloads in a deeply customizable handheld PC.',
    key_features: [
      '7.4" HDR OLED display',
      'Custom AMD APU',
      'Up to 12 hours of battery',
      'Wi-Fi 6E for faster downloads',
    ],
    specs: {
      display: '7.4" OLED (1280x800), 90Hz HDR',
      processor: '6 nm AMD APU',
      memory: '16 GB LPDDR5',
      storage: '512GB or 1TB NVMe SSD',
    },
    images: [],
    primaryCategory: 'gaming',
  },
  {
    brandSlug: 'valve',
    name: 'Steam Deck LCD',
    slug: 'valve-steam-deck-lcd',
    description:
      'The ultimate handheld PC gaming experience. The original Steam Deck brings the Steam games you love to a powerful, comfortable form factor.',
    key_features: [
      'Custom AMD APU',
      'Full-size controls with trackpads',
      'Suspend and resume games instantly',
      'SteamOS',
    ],
    specs: {
      display: '7.0" LCD (1280x800), 60Hz',
      processor: '7 nm AMD APU',
      memory: '16 GB LPDDR5',
      storage: '256GB NVMe SSD',
    },
    images: [],
    primaryCategory: 'gaming',
  },
]

async function seedAudioGamingProducts() {
  console.log('🚀 [07] Starting Audio & Gaming products seed process...')

  // 1. Fetch Lookups
  const [{ data: brands }, { data: categories }] = await Promise.all([
    supabase.from('brands').select('id, slug'),
    supabase.from('categories').select('id, slug'),
  ])

  const brandMap = new Map((brands || []).map(b => [b.slug, b.id]))
  const categoryMap = new Map((categories || []).map(c => [c.slug, c.id]))

  // 2. Upsert Products
  for (const product of audioGamingProducts) {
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

seedAudioGamingProducts()
