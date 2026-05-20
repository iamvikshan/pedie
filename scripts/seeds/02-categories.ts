import { createClient } from '@supabase/supabase-js'

// Dependency: None. Sets up the taxonomy for product junction tables.
const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseServiceKey)

const categoriesToSeed = [
  {
    name: 'Cameras',
    slug: 'cameras',
    description: 'Mirrorless, DSLR, and action cameras',
    icon: 'TbCamera',
  },
  {
    name: 'Smartphones',
    slug: 'smartphones',
    description: 'Refurbished flagship phones',
    icon: 'TbDeviceMobile',
  },
  {
    name: 'Tablets',
    slug: 'tablets',
    description: 'iPads, Galaxy Tabs, and more',
    icon: 'TbDeviceIpad',
  },
  {
    name: 'Laptops',
    slug: 'laptops',
    description: 'High-performance laptops',
    icon: 'TbLaptop',
  },
  {
    name: 'Wearables',
    slug: 'wearables',
    description: 'Smartwatches and fitness trackers',
    icon: 'TbDeviceWatch',
  },
  {
    name: 'Audio',
    slug: 'audio',
    description: 'Headphones, earbuds, and speakers',
    icon: 'TbHeadphones',
  },
  {
    name: 'Gaming',
    slug: 'gaming',
    description: 'Consoles and accessories',
    icon: 'TbDeviceGamepad',
  },
  {
    name: 'Accessories',
    slug: 'accessories',
    description: 'Chargers, cases, and cables',
    icon: 'TbPlug',
  },
]

async function seedCategories() {
  console.log('🚀 [02] Starting categories seed process...')
  const { error } = await supabase
    .from('categories')
    .upsert(categoriesToSeed, { onConflict: 'slug' })

  if (error) {
    console.error('❌ Failed to seed categories:', error)
  } else {
    console.log('✅ Categories successfully seeded!')
  }
}

seedCategories()
