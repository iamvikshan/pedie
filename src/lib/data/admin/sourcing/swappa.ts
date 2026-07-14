// @deprecated - Scheduled for Phase 5 (EverShop 1:1 Port). Do not refactor.
import type { ConditionGrade } from "@app-types/banned/inventory"
import type { SourcingProductConfig } from "./index"

export type ResolvedSourcingTarget = {
  url: string
  schemaPrompt: string
}

export function resolveSwappaTarget(
  config: SourcingProductConfig,
): ResolvedSourcingTarget {
  const baseUrl = `https://swappa.com/listings/${encodeURIComponent(config.brandSlug)}-${encodeURIComponent(config.productSlug)}`

  if (config.category === "smartphones") {
    return {
      url: `${baseUrl}?carrier=unlocked&condition=${config.condition ?? "fair"}&sort=price_low`,
      schemaPrompt:
        "Extract the network carrier status exactly as listed (e.g., 'Unlocked'). Do not confuse network status with screen passcodes or iCloud locks.",
    }
  }

  return {
    url: baseUrl,
    schemaPrompt:
      "Since this category does not use cellular networks, set the carrier field strictly to 'N/A'.",
  }
}

export function normalizeSwappaCondition(
  rawCondition: string | null | undefined,
): ConditionGrade {
  if (!rawCondition) return "good"
  const normalized = rawCondition.toLowerCase().trim()
  const matrix: Record<string, ConditionGrade> = {
    new: "new",
    mint: "premium",
    good: "good",
    fair: "acceptable",
  }
  return matrix[normalized] ?? "good"
}
