// @deprecated - Scheduled for Phase 5 (EverShop 1:1 Port). Do not refactor.
import type { ConditionGrade } from "@app-types/banned/inventory"
import type { SourcingProductConfig } from "./index"
import type { ResolvedSourcingTarget } from "./swappa"

export function resolveMpbTarget(
  config: SourcingProductConfig,
): ResolvedSourcingTarget {
  // 1. Condition Facet Mapping (Star Ratings)
  const mpbConditionMap: Record<string, string> = {
    like_new: "5",
    excellent: "4",
    good: "3",
    well_used: "2",
    heavily_used: "1",
    spares_and_repairs: "1",
  }
  const rating = mpbConditionMap[config.condition ?? "good"] ?? "3"

  // 2. URL Product Slug Construction
  const productPath = `${config.brandSlug}-${config.productSlug}`

  // Construct structured PIM facet URL targeting the specific product rating
  const targetUrl = `https://www.mpb.com/en-us/product/${productPath}?sort[productPrice]=ASC&filterQuery[productConditionStarRating]=${rating}`

  const basePrompt =
    "This marketplace sells camera gear. Set the carrier field strictly to 'N/A'."
  const schemaPrompt = `Crucial Filtering Rule: You MUST ONLY extract listings where the condition matches or is the semantic equivalent of: '${config.condition ?? "good"}'. ${basePrompt}`

  return {
    url: targetUrl,
    schemaPrompt,
  }
}

export function normalizeMpbCondition(
  rawCondition: string | null | undefined,
): ConditionGrade {
  if (!rawCondition) return "good"
  const lower = rawCondition.toLowerCase()
  if (lower.includes("like new")) return "premium"
  if (lower.includes("excellent")) return "excellent"
  if (lower.includes("good")) return "good"
  if (lower.includes("well used")) return "good"
  if (lower.includes("heavily used")) return "acceptable"
  if (lower.includes("spares") || lower.includes("repairs")) return "for_parts"
  return "good"
}
