import type { ConditionGrade } from '@app-types/product'
import type { SourcingProductConfig } from './index'
import type { ResolvedSourcingTarget } from './swappa'

export function resolveJijiTarget(
  config: SourcingProductConfig
): ResolvedSourcingTarget {
  const jijiConditionMap: Record<string, string> = {
    new: 'New',
    refurbished: 'Refurbished',
    used: 'Used',
  }
  const cond = jijiConditionMap[config.condition || 'used'] || 'Used'

  const basePrompt =
    "This is a local Kenyan marketplace. Set the carrier field strictly to 'Unlocked'."
  const jijiPrompt =
    "Crucial Rule: This is a local Kenyan marketplace. ALL prices are natively in KES. You MUST extract the raw numeric price into 'price_kes' and explicitly set 'price_usd' to 0. Do NOT perform any currency conversion."
  const schemaPrompt = `${jijiPrompt} Crucial Filtering Rule: You MUST ONLY extract listings where the condition matches or is the semantic equivalent of: '${config.condition || 'used'}'. ${basePrompt}`

  return {
    url: `https://jiji.co.ke/search?query=${config.brandSlug}-${config.productSlug}&filter_attr_1_location=Nairobi&filter_attr_condition=${cond}&sort=price_asc`,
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
