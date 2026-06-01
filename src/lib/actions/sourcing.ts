'use server'

import { revalidatePath } from 'next/cache'
import { z } from 'zod'
import { createClient } from '@/lib/supabase/server'
import { requireAdminAction } from '@/lib/auth/adminActionGuard'
import { KES_USD_RATE } from '@/config'
import { COLOR_FAMILY_HEX_MAP } from '@/lib/format/filters'
import {
  getSourcingTarget,
  normalizeSwappaCondition,
  normalizeBackmarketCondition,
  normalizeReebeloCondition,
  normalizeJijiCondition,
  normalizeMpbCondition,
  SourcingProvider,
  SourcingProductConfig,
} from '@/lib/data/admin/sourcing'
import type { TablesInsert } from '@app-types/database'
import type { ConditionGrade } from '@app-types/product'

export interface StagedListingPayload {
  product_id: string
  product_slug: string
  brand_slug: string
  title: string
  condition: ConditionGrade
  color: string | null
  color_family: string | null
  storage: string | null
  battery_health: number | null
  cost_kes: number
  price_kes: number
  images: string[]
  source: string
  source_url: string | null
  price_usd: number
}

function deriveColorFamily(rawColor: string | null): string | null {
  if (!rawColor) return null
  const lower = rawColor.toLowerCase()
  const baseColors = Object.keys(COLOR_FAMILY_HEX_MAP)

  for (const color of baseColors) {
    if (lower.includes(color)) {
      return color.charAt(0).toUpperCase() + color.slice(1)
    }
  }
  return null
}

export async function extractListingsAction(formData: FormData) {
  await requireAdminAction()

  const productId = formData.get('product_id') as string
  const source = formData.get('source') as SourcingProvider
  const productSlug = formData.get('product_slug') as string
  const brandSlug = formData.get('brand_slug') as string

  const category =
    (formData.get('category') as SourcingProductConfig['category']) || 'phone'
  const condition = formData.get('condition') as string | undefined

  if (!productId || !source || !productSlug || !brandSlug) {
    throw new Error('Missing required fields for sourcing extraction')
  }

  const target = getSourcingTarget(source, {
    brandSlug,
    productSlug,
    category,
    condition,
  })

  const firecrawlResponse = await fetch('https://api.firecrawl.dev/v2/scrape', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${process.env.FIRECRAWL_API_KEY}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      url: target.url,
      onlyMainContent: true,
      formats: [
        {
          type: 'json',
          schema: {
            type: 'object',
            properties: {
              listings: {
                type: 'array',
                items: {
                  type: 'object',
                  properties: {
                    title: { type: 'string' },
                    raw_condition: { type: 'string' },
                    price_usd: { type: 'number' },
                    price_kes: { type: 'number' },
                    storage: { type: 'string' },
                    color: { type: 'string' },
                    carrier: { type: 'string' },
                    battery_health: { type: 'number' },
                    source_url: { type: 'string' },
                  },
                  required: ['title', 'source_url'],
                },
              },
            },
            required: ['listings'],
          },
          prompt: `Extract individual raw product listings found within the layout container elements. Prices must be raw numbers. Battery health must be an integer (0 if hidden/unknown). ${target.schemaPrompt}`,
        },
      ],
    }),
  })

  if (!firecrawlResponse.ok) {
    const errText = await firecrawlResponse.text()
    throw new Error(`Firecrawl API Error: ${errText}`)
  }

  const scrapeResult = await firecrawlResponse.json()
  const extractedJson = scrapeResult.data?.json

  if (!scrapeResult.success || !extractedJson?.listings) {
    throw new Error('Extraction failed or returned an empty set of listings')
  }

  const ScrapedListingSchema = z.object({
    title: z.string(),
    raw_condition: z.string().nullable().optional().default('good'),
    price_usd: z.number().nullable().optional(),
    price_kes: z.number().nullable().optional(),
    storage: z.string().nullable().optional(),
    color: z.string().nullable().optional(),
    carrier: z.string().nullable().optional(),
    battery_health: z.number().min(0).max(100).nullable().optional(),
    source_url: z.string().nullable().optional().default(''),
  })

  const bucketBase =
    'https://opygpszamajcdujoslob.supabase.co/storage/v1/object/public/products-imgs'

  const payload = extractedJson.listings.flatMap((item: unknown) => {
    const result = ScrapedListingSchema.safeParse(item)
    if (!result.success) {
      console.error('Skipping invalid scraped listing item:', result.error)
      return []
    }
    const parsedItem = result.data

    const isLocal = source.toLowerCase() === 'jiji'
    let costKes = parsedItem.price_kes || 0
    let priceKes = 0

    // Force priceUsd to 0 if local, regardless of what the LLM hallucinated
    const priceUsd = isLocal ? 0 : parsedItem.price_usd || 0

    if (!isLocal && priceUsd > 0) {
      costKes = (priceUsd + 50) * KES_USD_RATE
      priceKes = costKes * 1.15 // 15% markup on cost
    } else {
      costKes = parsedItem.price_kes || 0
      priceKes = costKes * 1.075 // 7.5% markup on cost
    }

    const safeColor = parsedItem.color
      ? parsedItem.color.toLowerCase().replace(/\s+/g, '-')
      : 'default'

    const images = [
      `${bucketBase}/${productSlug}/${productSlug}-${safeColor}.jpg`,
      `${bucketBase}/${productSlug}/${productSlug}-${safeColor}-front.jpg`,
      `${bucketBase}/${productSlug}/${productSlug}-${safeColor}-back.jpg`,
    ]

    let condition: ConditionGrade = 'good'
    const rawCond = parsedItem.raw_condition || 'good'
    if (source === 'swappa') {
      condition = normalizeSwappaCondition(rawCond)
    } else if (source === 'backmarket') {
      condition = normalizeBackmarketCondition(rawCond)
    } else if (source === 'reebelo') {
      condition = normalizeReebeloCondition(rawCond)
    } else if (source === 'jiji') {
      condition = normalizeJijiCondition(rawCond)
    } else if (source === 'mpb') {
      condition = normalizeMpbCondition(rawCond)
    }

    return [
      {
        product_id: productId,
        product_slug: productSlug,
        brand_slug: brandSlug,
        title: parsedItem.title,
        condition,
        color: parsedItem.color || null,
        color_family: deriveColorFamily(parsedItem.color || null),
        storage: parsedItem.storage || null,
        battery_health: parsedItem.battery_health || 0,
        cost_kes: Math.round(costKes),
        price_kes: Math.round(priceKes),
        images,
        source: source.toUpperCase(),
        source_url: parsedItem.source_url || null,
        price_usd: priceUsd,
      },
    ]
  })

  return { success: true, listings: payload }
}

export async function commitStagedListingsAction(
  stagedListings: StagedListingPayload[]
) {
  await requireAdminAction()
  const supabase = await createClient()

  const insertPayloads = stagedListings.map(item => ({
    product_id: item.product_id,
    condition: item.condition,
    color: item.color,
    storage: item.storage,
    battery_health: item.battery_health,
    cost_kes: item.cost_kes,
    price_kes: item.price_kes,
    images: item.images,
    source: item.source,
    source_url: item.source_url,
    status: 'draft' as const,
    quantity: 1,
    listing_type:
      item.source === 'JIJI' || item.source === 'MANUAL'
        ? 'standard'
        : 'preorder',
    effective_price_kes: 0,
    discount_pct: 0,
    save_w_pedie_pct: 0,
    is_sale: false,
    featured_deal: false,
    featured_override: false,
  }))

  const { error } = await supabase
    .from('listings')
    .insert(insertPayloads as unknown as TablesInsert<'listings'>[])

  if (error) {
    console.error('Commit Error:', error)
    throw new Error('Failed to commit listings to database execution logs.')
  }

  revalidatePath('/admin/listings')
  return { success: true, count: insertPayloads.length }
}
