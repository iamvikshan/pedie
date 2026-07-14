// @deprecated - Scheduled for Phase 5 (EverShop 1:1 Port). Do not refactor.
import type { ConditionGrade } from "@app-types/banned/inventory"
import type { SourcingProductConfig } from "./index"
import type { ResolvedSourcingTarget } from "./swappa"

export function resolveBackmarketTarget(
  config: SourcingProductConfig,
): ResolvedSourcingTarget {
  const isPhone = config.category === "smartphones"
  const basePrompt = isPhone
    ? "Extract the network carrier status exactly as listed (e.g., 'Unlocked'). Do not confuse network status with screen passcodes."
    : "Since this category does not use cellular networks, set the carrier field strictly to 'N/A'."

  // Removed condition filtering. We now extract the default variant loaded on the page.
  const schemaPrompt = `Extract listing details for the default product variant shown on the page. ${basePrompt}`

  return {
    url: `https://www.backmarket.com/en-us/p/${config.productSlug}`,
    schemaPrompt,
  }
}

export function normalizeBackmarketCondition(
  rawCondition: string | null | undefined,
): ConditionGrade {
  if (!rawCondition) return "good"
  const lower = rawCondition.toLowerCase()
  if (lower.includes("premium")) return "premium"
  if (lower.includes("excellent")) return "excellent"
  if (lower.includes("good")) return "good"
  if (lower.includes("fair") || lower.includes("acceptable"))
    return "acceptable"
  return "good"
}
