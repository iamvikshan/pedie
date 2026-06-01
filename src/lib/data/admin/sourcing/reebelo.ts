import type { ConditionGrade } from '@app-types/product'
import type { SourcingProductConfig } from './index'
import type { ResolvedSourcingTarget } from './swappa'

export function resolveReebeloTarget(
  config: SourcingProductConfig
): ResolvedSourcingTarget {
  const rbConditionMap: Record<string, string> = {
    premium: 'Premium',
    excellent: 'Excellent',
    very_good: 'Very Good',
    good: 'Good',
  }
  const cond = rbConditionMap[config.condition || 'very_good'] || 'Very Good'

  const isPhone = config.category === 'phone'
  const basePrompt = isPhone
    ? "Extract the network carrier status exactly as listed (e.g., 'Unlocked'). Do not confuse network status with screen passcodes."
    : "Since this category does not use cellular networks, set the carrier field strictly to 'N/A'."

  const schemaPrompt = `Crucial Filtering Rule: You MUST ONLY extract listings where the condition matches or is the semantic equivalent of: '${config.condition || 'very_good'}'. ${basePrompt}`

  return {
    url: `https://reebelo.com/collections/${config.brandSlug}-${config.productSlug}?sort_by=price_ascending&condition=${cond}`,
    schemaPrompt,
  }
}

export function normalizeReebeloCondition(
  rawCondition: string | null | undefined
): ConditionGrade {
  if (!rawCondition) return 'good'
  const lower = rawCondition.toLowerCase()
  if (lower.includes('premium')) return 'premium'
  if (lower.includes('excellent')) return 'excellent'
  if (lower.includes('very good')) return 'excellent'
  if (lower.includes('good')) return 'good'
  if (lower.includes('acceptable')) return 'acceptable'
  return 'good'
}
