import type { ConditionGrade } from '@app-types/product'
import type { SourcingProductConfig } from './index'
import type { ResolvedSourcingTarget } from './swappa'

export function resolveMpbTarget(
  config: SourcingProductConfig
): ResolvedSourcingTarget {
  const mpbConditionMap: Record<string, string> = {
    like_new: 'Like+new',
    excellent: 'Excellent',
    good: 'Good',
    well_used: 'Well+used',
    heavily_used: 'Heavily+used',
    spares_and_repairs: 'Well+used',
  }
  const cond = mpbConditionMap[config.condition || 'good'] || 'Good'

  const basePrompt =
    "This marketplace sells camera gear. Set the carrier field strictly to 'N/A'."
  const schemaPrompt = `Crucial Filtering Rule: You MUST ONLY extract listings where the condition matches or is the semantic equivalent of: '${config.condition || 'good'}'. ${basePrompt}`

  return {
    url: `https://www.mpb.com/en-us/search?q=${config.brandSlug}-${config.productSlug}&sort[price]=ASC&modelCondition=${cond}`,
    schemaPrompt,
  }
}

export function normalizeMpbCondition(
  rawCondition: string | null | undefined
): ConditionGrade {
  if (!rawCondition) return 'good'
  const lower = rawCondition.toLowerCase()
  if (lower.includes('like new')) return 'premium'
  if (lower.includes('excellent')) return 'excellent'
  if (lower.includes('good')) return 'good'
  if (lower.includes('well used')) return 'good'
  if (lower.includes('heavily used')) return 'acceptable'
  if (lower.includes('spares') || lower.includes('repairs')) return 'for_parts'
  return 'good'
}
