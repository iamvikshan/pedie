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
  const condition = formData.get('condition') as string | undefined

  if (!productId || !source || !productSlug || !brandSlug) {
    throw new Error('Missing required fields for sourcing extraction')
  }

  // 1. Dynamic Category Resolution
  const supabase = await createClient()
  const { data: catData, error: catError } = await supabase
    .from('product_categories')
    .select('category:categories(slug)')
    .eq('product_id', productId)
    .eq('is_primary', true)
    .single()

  let resolvedSlug: string | null = null
  if (!catError && catData) {
    const rawCategory = catData.category
    if (rawCategory) {
      if (Array.isArray(rawCategory)) {
        const first = rawCategory[0]
        if (first && typeof first === 'object' && 'slug' in first) {
          resolvedSlug = (first as { slug: string }).slug
        }
      } else if (typeof rawCategory === 'object' && 'slug' in rawCategory) {
        resolvedSlug = (rawCategory as { slug: string }).slug
      }
    }
  }

  const resolvedCategory = (resolvedSlug ||
    'smartphones') as SourcingProductConfig['category']

  const target = getSourcingTarget(source, {
    brandSlug,
    productSlug,
    category: resolvedCategory,
    condition,
  })

  // 2. Polymorphic Extraction Schema
  const schema = {
    type: 'object',
    properties: {
      listings: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            raw_condition: { type: 'string' },
            price_usd: {
              type: 'number',
              description:
                'Numeric price in USD. Extract exactly for international sites (Swappa, BackMarket, Reebelo, MPB). For Kenyan sites (Jiji), explicitly set to 0. NO currency math.',
            },
            price_kes: {
              type: 'number',
              description:
                'Numeric price in KES. Extract exactly for Kenyan marketplaces (Jiji). For international sites, explicitly set to 0. NO currency math.',
            },
            source_url: { type: 'string' },
            attributes: {
              type: 'object',
              properties: {
                storage: {
                  type: 'string',
                  description:
                    'The storage capacity of the device (e.g., 128GB, 256GB).',
                },
                color: {
                  type: 'string',
                  description:
                    'The color name of the device (e.g., Space Gray, Titanium, Silver).',
                },
                carrier: {
                  type: 'string',
                  description:
                    'The network carrier status (e.g., Unlocked, AT&T).',
                },
                battery_health: {
                  type: 'integer',
                  description: 'The battery health percentage if available.',
                },
              },
              description:
                'Optional category-specific key-value attribute details. Extract available specifications. For phones: battery_health, storage, carrier, color. For cameras: shutter_count, lens_mount, color. For laptops: ram, processor, color.',
              additionalProperties: { type: 'string' },
            },
          },
          required: [
            'title',
            'raw_condition',
            'price_usd',
            'price_kes',
            'source_url',
          ],
        },
      },
    },
    required: ['listings'],
  }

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
          schema,
          prompt: `Extract individual raw product listings found within the layout container elements. Prices must be raw numbers. Under the attributes object, explicitly capture color, storage, carrier, and battery health if available. Battery health must be an integer (0 if hidden/unknown). ${target.schemaPrompt}`,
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

  const payload = extractedJson.listings.flatMap((item: unknown) => {
    const flattenedItem = {
      ...(typeof item === 'object' && item !== null ? item : {}),
    } as Record<string, unknown>
    if (
      item &&
      typeof item === 'object' &&
      'attributes' in item &&
      item.attributes &&
      typeof item.attributes === 'object'
    ) {
      const attrs = item.attributes as Record<string, unknown>
      if (attrs.storage !== undefined && attrs.storage !== null) {
        flattenedItem.storage = String(attrs.storage)
      }
      if (attrs.color !== undefined && attrs.color !== null) {
        flattenedItem.color = String(attrs.color)
      }
      if (attrs.carrier !== undefined && attrs.carrier !== null) {
        flattenedItem.carrier = String(attrs.carrier)
      }
      if (attrs.battery_health !== undefined && attrs.battery_health !== null) {
        const rawHealth = attrs.battery_health
        let parsed: number | undefined
        if (typeof rawHealth === 'number') {
          parsed = rawHealth
        } else {
          const p = parseInt(String(rawHealth), 10)
          parsed = isNaN(p) ? undefined : p
        }
        if (parsed !== undefined && parsed >= 0 && parsed <= 100) {
          flattenedItem.battery_health = parsed
        } else {
          flattenedItem.battery_health = undefined
        }
      }
    }

    const result = ScrapedListingSchema.safeParse(flattenedItem)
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
      `products/${productSlug}/${productSlug}-${safeColor}.webp`,
      `products/${productSlug}/${productSlug}-${safeColor}-front.webp`,
      `products/${productSlug}/${productSlug}-${safeColor}-back.webp`,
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
