'use server'

import { revalidatePath } from 'next/cache'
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
  firecrawlExtractor,
  type ExtractionTelemetry,
} from '@/lib/data/admin/sourcing'
import type { TablesInsert } from '@app-types/database'
import type { ConditionGrade } from '@app-types/product'
import {
  scrapedListingSchema,
  stagedListingPayloadSchema,
} from '@app-types/schemas'

export type StagedListingPayload = {
  product_id: string
  product_slug: string
  brand_slug: string
  title: string
  condition: ConditionGrade
  color: string | null
  color_family: string | null
  storage: string | null
  battery_health: number | null
  landed_cost: number
  retail_price: number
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

export async function extractListingsAction(formData: FormData): Promise<
  | {
      success: true
      listings: StagedListingPayload[]
      telemetry: ExtractionTelemetry
    }
  | { success: false; error: string; telemetry: ExtractionTelemetry }
> {
  await requireAdminAction()

  const productId = formData.get('product_id')
  const sourceVal = formData.get('source')
  const productSlug = formData.get('product_slug')
  const brandSlug = formData.get('brand_slug')
  const condition = formData.get('condition') as string | undefined

  if (
    typeof productId !== 'string' ||
    typeof sourceVal !== 'string' ||
    typeof productSlug !== 'string' ||
    typeof brandSlug !== 'string'
  ) {
    throw new Error('Missing required fields for sourcing extraction')
  }

  const source = sourceVal as SourcingProvider

  // 1. Dynamic Category Resolution
  const supabase = await createClient()
  const { data: catData, error: catError } = await supabase
    .from('product_categories')
    .select('category:categories(slug)')
    .eq('product_id', productId)
    .eq('is_primary', true)
    .single()

  let resolvedSlug: string | null = null
  if (!catError) {
    resolvedSlug = catData.category.slug
  }

  const resolvedCategory = (resolvedSlug ??
    'smartphones') as SourcingProductConfig['category']

  const target = getSourcingTarget(source, {
    brandSlug,
    productSlug,
    category: resolvedCategory,
    ...(condition !== undefined ? { condition } : {}),
  })

  const customUrl = formData.get('custom_url') as string | null
  if (customUrl?.trim()) {
    const trimmedUrl = customUrl.trim()
    try {
      const parsedUrl = new URL(trimmedUrl)
      if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
        return {
          success: false,
          error: `Unsafe URL protocol: ${parsedUrl.protocol}. Only http:// and https:// are permitted.`,
          telemetry: {
            targetUrl: trimmedUrl,
            httpStatus: null,
            schemaPrompt: '',
            rawResponse: null,
            extractedCount: 0,
          },
        }
      }

      const hostname = parsedUrl.hostname.toLowerCase()
      const providerDomains: Record<SourcingProvider, string> = {
        swappa: 'swappa.com',
        backmarket: 'backmarket.com',
        reebelo: 'reebelo.com',
        jiji: 'jiji.co.ke',
        mpb: 'mpb.com',
      }

      const expectedDomain = providerDomains[source]
      if (
        expectedDomain &&
        !(
          hostname === expectedDomain || hostname.endsWith('.' + expectedDomain)
        )
      ) {
        return {
          success: false,
          error: `Marketplace source domain mismatch: The pasted URL does not belong to ${expectedDomain} for the selected source ${source.toUpperCase()}.`,
          telemetry: {
            targetUrl: trimmedUrl,
            httpStatus: null,
            schemaPrompt: '',
            rawResponse: null,
            extractedCount: 0,
          },
        }
      }

      target.url = trimmedUrl
    } catch {
      return {
        success: false,
        error: 'Invalid custom URL format provided.',
        telemetry: {
          targetUrl: trimmedUrl,
          httpStatus: null,
          schemaPrompt: '',
          rawResponse: null,
          extractedCount: 0,
        },
      }
    }
  }

  // 2. Polymorphic Extraction via Modular Firecrawl Client
  const extractorResult = await firecrawlExtractor(target)

  if (!extractorResult.success || !extractorResult.data?.listings) {
    return {
      success: false,
      error: extractorResult.error ?? 'Extraction failed',
      telemetry: extractorResult.telemetry,
    }
  }

  const extractedJson = extractorResult.data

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
        const val = attrs.storage
        if (
          typeof val === 'string' ||
          typeof val === 'number' ||
          typeof val === 'boolean'
        ) {
          flattenedItem.storage = String(val)
        }
      }
      if (attrs.color !== undefined && attrs.color !== null) {
        const val = attrs.color
        if (
          typeof val === 'string' ||
          typeof val === 'number' ||
          typeof val === 'boolean'
        ) {
          flattenedItem.color = String(val)
        }
      }
      if (attrs.carrier !== undefined && attrs.carrier !== null) {
        const val = attrs.carrier
        if (
          typeof val === 'string' ||
          typeof val === 'number' ||
          typeof val === 'boolean'
        ) {
          flattenedItem.carrier = String(val)
        }
      }
      if (attrs.battery_health !== undefined && attrs.battery_health !== null) {
        const rawHealth = attrs.battery_health
        let parsed: number | undefined
        if (typeof rawHealth === 'number') {
          parsed = rawHealth
        } else if (
          typeof rawHealth === 'string' ||
          typeof rawHealth === 'boolean'
        ) {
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

    const result = scrapedListingSchema.safeParse(flattenedItem)
    if (!result.success) {
      console.error('Skipping invalid scraped listing item:', result.error)
      return []
    }
    const parsedItem = result.data

    const isLocal = source.toLowerCase() === 'jiji'
    let costKes = parsedItem.price_kes ?? 0
    let priceKes = 0

    // Force priceUsd to 0 if local, regardless of what the LLM hallucinated
    const priceUsd = isLocal ? 0 : (parsedItem.price_usd ?? 0)

    if (!isLocal && priceUsd > 0) {
      costKes = (priceUsd + 50) * KES_USD_RATE
      priceKes = costKes * 1.15 // 15% markup on cost
    } else {
      costKes = parsedItem.price_kes ?? 0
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
    const rawCond = parsedItem.raw_condition ?? 'good'
    if (source === 'swappa') {
      condition = normalizeSwappaCondition(rawCond)
    } else if (source === 'backmarket') {
      condition = normalizeBackmarketCondition(rawCond)
    } else if (source === 'reebelo') {
      condition = normalizeReebeloCondition(rawCond)
    } else if (source === 'jiji') {
      condition = normalizeJijiCondition(rawCond)
    } else {
      condition = normalizeMpbCondition(rawCond)
    }

    return [
      {
        product_id: productId,
        product_slug: productSlug,
        brand_slug: brandSlug,
        title: parsedItem.title,
        condition,
        color: parsedItem.color ?? null,
        color_family: deriveColorFamily(parsedItem.color ?? null),
        storage: parsedItem.storage ?? null,
        battery_health: parsedItem.battery_health ?? null,
        landed_cost: Math.round(costKes),
        retail_price: Math.round(priceKes),
        images,
        source: source.toUpperCase(),
        source_url: parsedItem.source_url ?? null,
        price_usd: priceUsd,
      },
    ]
  })

  const telemetry = {
    ...extractorResult.telemetry,
    extractedCount: payload.length,
  }

  return { success: true, listings: payload, telemetry }
}

export async function commitStagedListingsAction(
  stagedListings: StagedListingPayload[]
) {
  await requireAdminAction()

  const parsedResult = stagedListingPayloadSchema
    .array()
    .safeParse(stagedListings)
  if (!parsedResult.success) {
    console.error('Commit validation failed:', parsedResult.error)
    return {
      success: false,
      error: `Invalid staged listings format: ${parsedResult.error.message}`,
    }
  }
  const validatedListings = parsedResult.data

  const supabase = await createClient()

  const insertPayloads = validatedListings.map(item => ({
    product_id: item.product_id,
    condition: item.condition,
    color: item.color,
    storage: item.storage,
    battery_health: item.battery_health,
    landed_cost: item.landed_cost,
    retail_price: item.retail_price,
    images: item.images,
    source: item.source,
    source_url: item.source_url,
    status: 'draft' as const,
    quantity: 1,
    listing_type:
      item.source === 'JIJI' || item.source === 'MANUAL'
        ? 'standard'
        : 'preorder',
    featured_override: false,
  }))

  const { error } = await supabase
    .from('listings')
    .insert(insertPayloads as unknown as TablesInsert<'listings'>[])

  if (error) {
    console.error('Commit Error:', error)
    return {
      success: false,
      error: 'Failed to commit listings to database.',
    }
  }

  revalidatePath('/admin/listings')
  return { success: true, count: insertPayloads.length }
}
