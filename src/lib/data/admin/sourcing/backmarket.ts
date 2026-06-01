import type { ConditionGrade } from '@app-types/product'
import type { SourcingProductConfig } from './index'
import type { ResolvedSourcingTarget } from './swappa'

export function resolveBackmarketTarget(
  config: SourcingProductConfig
): ResolvedSourcingTarget {
  const bmConditionMap: Record<string, string> = {
    premium: '16',
    excellent: '15',
    good: '14',
    acceptable: '13',
    fair: '13',
  }
  const grade = bmConditionMap[config.condition || 'fair'] || '13'

  const isPhone = config.category === 'phone'
  const basePrompt = isPhone
    ? "Extract the network carrier status exactly as listed (e.g., 'Unlocked'). Do not confuse network status with screen passcodes."
    : "Since this category does not use cellular networks, set the carrier field strictly to 'N/A'."

  const schemaPrompt = `Crucial Filtering Rule: You MUST ONLY extract listings where the condition matches or is the semantic equivalent of: '${config.condition || 'fair'}'. ${basePrompt}`

  return {
    url: `https://www.backmarket.com/en-us/search?q=${config.brandSlug}-${config.productSlug}&sort=price_asc&grade=${grade}`,
    schemaPrompt,
  }
}

export function normalizeBackmarketCondition(
  rawCondition: string | null | undefined
): ConditionGrade {
  if (!rawCondition) return 'good'
  const lower = rawCondition.toLowerCase()
  if (lower.includes('premium')) return 'premium'
  if (lower.includes('excellent')) return 'excellent'
  if (lower.includes('good')) return 'good'
  if (lower.includes('fair')) return 'acceptable'
  if (lower.includes('acceptable')) return 'acceptable'
  return 'good'
}
