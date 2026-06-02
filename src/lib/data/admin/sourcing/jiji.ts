import type { ConditionGrade } from '@app-types/product'
import type { SourcingProductConfig } from './index'
import type { ResolvedSourcingTarget } from './swappa'

export function formatBrand(brandSlug: string): string {
  const slug = brandSlug.trim().toLowerCase()
  const specialBrands: Record<string, string> = {
    hp: 'HP',
    asus: 'ASUS',
    gopro: 'GoPro',
    'case-mate': 'Case-Mate',
    'ubio-labs': 'Ubio Labs',
    oneplus: 'OnePlus',
  }
  if (specialBrands[slug]) {
    return specialBrands[slug]
  }
  return slug
    .split(/([ -])/)
    .map(word => {
      if (word === '-' || word === ' ') return word
      return word.charAt(0).toUpperCase() + word.slice(1)
    })
    .join('')
}

export function resolveJijiTarget(
  config: SourcingProductConfig
): ResolvedSourcingTarget {
  // 1. Condition Facet Mapping
  const jijiConditionMap: Record<string, string> = {
    new: 'Brand New',
    refurbished: 'Refurbished',
    used: 'Used',
  }
  const cond = jijiConditionMap[config.condition || 'used'] || 'Used'

  // 2. Brand Facet Mapping
  const brand = formatBrand(config.brandSlug)

  // 3. Model Facet Mapping (Title Case & Space-Separated)
  const model = config.productSlug
    .split('-')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ')

  const jijiRouteDictionary: Record<
    SourcingProductConfig['category'],
    { path: string; facets?: Record<string, string> }
  > = {
    smartphones: { path: 'mobile-phones' },
    audio: { path: 'audio-and-music-equipment' },
    laptops: {
      path: 'computers-and-laptops',
      facets: { filter_attr_176_type: 'Laptop' },
    },
    tablets: {
      path: 'computers-and-laptops',
      facets: { filter_attr_176_type: 'Tablet' },
    },
    cameras: { path: 'cameras' },
    monitors: {
      path: 'computer-hardware',
      facets: { filter_attr_1549_type: 'Monitors' },
    },
    'computer-hardware': { path: 'computer-hardware' },
    'computer-accessories': { path: 'computer-accessories' },
    'video-games-consoles': {
      path: 'video-games-and-consoles',
      facets: { filter_attr_2004_type: 'Consoles' },
    },
    'video-games-software': {
      path: 'video-games-and-consoles',
      facets: { filter_attr_2004_type: 'Video Games' },
    },
    'gaming-accessories': {
      path: 'accessories-and-supplies-for-electronics',
      facets: { filter_attr_1570_type: 'Game Consoles Accessories' },
    },
    'smart-watches': {
      path: 'smartwatches-and-trackers',
      facets: { filter_attr_2193_type: 'Smartwatches' },
    },
  }

  const route =
    jijiRouteDictionary[config.category] || jijiRouteDictionary['smartphones']

  let targetUrl = `https://jiji.co.ke/nairobi/${route.path}?filter_attr_45_brand=${encodeURIComponent(brand)}&filter_attr_515_model=${encodeURIComponent(model)}&filter_attr_221_condition=${encodeURIComponent(cond)}`

  if (route.facets) {
    for (const [key, val] of Object.entries(route.facets)) {
      targetUrl += `&${encodeURIComponent(key)}=${encodeURIComponent(val)}`
    }
  }
  targetUrl += `&sort=price`

  const basePrompt =
    "This is a local Kenyan marketplace. Set the carrier field strictly to 'Unlocked'."
  const jijiPrompt =
    "Crucial Rule: This is a local Kenyan marketplace. ALL prices are natively in KES. You MUST extract the raw numeric price into 'price_kes' and explicitly set 'price_usd' to 0. Do NOT perform any currency conversion."
  const schemaPrompt = `${jijiPrompt} Crucial Filtering Rule: You MUST ONLY extract listings where the condition matches or is the semantic equivalent of: '${config.condition || 'used'}'. ${basePrompt}`

  return {
    url: targetUrl,
    schemaPrompt,
  }
}

export function normalizeJijiCondition(
  rawCondition: string | null | undefined
): ConditionGrade {
  if (!rawCondition) return 'acceptable'
  const lower = rawCondition.toLowerCase()
  if (lower.includes('new')) return 'new'
  if (lower.includes('refurbished')) return 'excellent'
  if (lower.includes('used')) return 'acceptable'
  return 'acceptable'
}
