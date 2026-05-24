import Papa from 'papaparse'
import { createClient } from '@supabase/supabase-js'

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!
const supabase = createClient(supabaseUrl, supabaseServiceKey)

const CSV_PATH = './iphone 15 family - Sheet1.csv'
const BUCKET_PUBLIC_URL = `${supabaseUrl}/storage/v1/object/public/products-imgs/iphone-15`

// --- Utility Formatters ---

function parseKes(val: string): number | null {
  if (!val || val === 'N/A') return null
  // Strip "KES", commas, spaces, and "$", then parse
  const clean = val.replace(/[A-Za-z\$,\s]/g, '')
  const num = parseFloat(clean)
  return isNaN(num) ? null : Math.round(num)
}

function parseBattery(val: string): number | null {
  if (!val || val === 'N/A') return null
  const num = parseInt(val, 10)
  return isNaN(num) ? null : num
}

function mapCondition(val: string): string {
  const lower = val.toLowerCase().trim()
  if (lower === 'fair') return 'acceptable'
  return lower // new, premium, excellent, good
}

function mapColor(slug: string, rawColor: string) {
  const isPro = slug.includes('pro')
  const lower = rawColor.toLowerCase()

  if (isPro) {
    if (lower.includes('blue'))
      return {
        color: 'Blue Titanium',
        family: 'Blue',
        fileKey: 'blue-titanium',
      }
    if (lower.includes('black'))
      return {
        color: 'Black Titanium',
        family: 'Black',
        fileKey: 'black-titanium',
      }
    if (lower.includes('natural'))
      return {
        color: 'Natural Titanium',
        family: 'Natural',
        fileKey: 'natural-titanium',
      }
    if (lower.includes('white') || lower.includes('silver'))
      return {
        color: 'White Titanium',
        family: 'White',
        fileKey: 'white-titanium',
      }
  } else {
    if (lower.includes('black'))
      return { color: 'Black', family: 'Black', fileKey: 'black' }
    if (lower.includes('blue'))
      return { color: 'Blue', family: 'Blue', fileKey: 'blue' }
    if (lower.includes('green'))
      return { color: 'Green', family: 'Green', fileKey: 'green' }
    if (lower.includes('pink'))
      return { color: 'Pink', family: 'Pink', fileKey: 'pink' }
    if (lower.includes('yellow'))
      return { color: 'Yellow', family: 'Yellow', fileKey: 'yellow' }
  }

  return {
    color: rawColor,
    family: rawColor,
    fileKey: rawColor.toLowerCase().replace(/\s+/g, '-'),
  }
}

// --- Main Execution ---

async function run() {
  console.log('🚀 Starting Listings Ingestion (Bun Native)...')

  const csvFile = Bun.file(CSV_PATH)
  if (!(await csvFile.exists())) {
    console.error(`❌ CSV not found at ${CSV_PATH}`)
    process.exit(1)
  }

  // 1. Fetch Product IDs
  console.log('🔗 Fetching product map...')
  const { data: products, error: prodErr } = await supabase
    .from('products')
    .select('id, slug')
  if (prodErr) throw prodErr

  const productMap = products.reduce(
    (acc, p) => {
      acc[p.slug] = p.id
      return acc
    },
    {} as Record<string, string>
  )

  // 2. Parse CSV using Bun.file().text()
  console.log('📄 Parsing CSV...')
  const fileContent = await csvFile.text()
  const { data: rows, errors } = Papa.parse(fileContent, {
    header: true,
    skipEmptyLines: true,
  })

  if (errors.length) {
    console.warn('⚠️ CSV Parsing Warnings:', errors)
  }

  const listingsToInsert = []

  // 3. Map Data
  for (const row of rows as Record<string, string>[]) {
    const slug = row['Product Slug']
    const productId = productMap[slug]

    if (!productId) {
      console.warn(`⚠️ Skipping row: Product not found for slug '${slug}'`)
      continue
    }

    const { color, family, fileKey } = mapColor(slug, row['Color'])

    // Construct the 3 image URLs linking directly to your Supabase bucket
    const images = [
      `${BUCKET_PUBLIC_URL}/${slug}-${fileKey}.jpg`,
      `${BUCKET_PUBLIC_URL}/${slug}-${fileKey}-front.jpg`,
      `${BUCKET_PUBLIC_URL}/${slug}-${fileKey}-back.jpg`,
    ]

    const notes = row['Notes']
      ? row['Notes']
          .split('\n')
          .map((n: string) => n.trim())
          .filter(Boolean)
      : []
    const includes = row['Includes']
      ? row['Includes']
          .split(';')
          .map((i: string) => i.trim())
          .filter(Boolean)
      : []

    listingsToInsert.push({
      product_id: productId,
      condition: mapCondition(row['Condition']),
      color: color,
      color_family: family,
      storage: row['Storage'],
      ram: row['RAM'] !== 'N/A' ? row['RAM'] : null,
      battery_health: parseBattery(row['Battery Health %']),
      cost_kes: parseKes(row['Cost (KES)']),
      local_price_kes: parseKes(row['Local Price (KES)']),
      price_kes: parseKes(row['Price (KES)']),
      sale_price_kes: null,
      images,
      quantity: 1,
      listing_type: 'standard',
      status: 'active',
      notes,
      includes,
      source: row['Source'],
      source_url: row['Source URL'],
    })
  }

  console.log(
    `📦 Prepared ${listingsToInsert.length} listings. Inserting to database...`
  )

  // 4. Insert Listings
  const { data: insertedListings, error: insertErr } = await supabase
    .from('listings')
    .insert(listingsToInsert)
    .select('sku, source')

  if (insertErr) {
    console.error('❌ Database insertion failed:', insertErr)
    process.exit(1)
  }

  // 5. Create Import Metadata (Audit Trail)
  console.log('📝 Writing import metadata...')
  const metadataToInsert = insertedListings.map(listing => ({
    listing_sku: listing.sku,
    source: 'csv_upload',
    source_id: 'iphone-15-family-seed',
    raw_data: { origin_source: listing.source },
  }))

  const { error: metaErr } = await supabase
    .from('import_metadata')
    .insert(metadataToInsert)
  if (metaErr) {
    console.warn(
      '⚠️ Failed to write import metadata, but listings succeeded:',
      metaErr
    )
  }

  console.log(`\n🎉 Success! Inserted ${insertedListings.length} listings.`)
  console.log(
    `🤖 The PostgreSQL trigger automatically generated SKUs and calculated all pricing/deal flags!`
  )
}

run()
