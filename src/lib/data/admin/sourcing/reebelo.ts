// @deprecated - Scheduled for Phase 5 (EverShop 1:1 Port). Do not refactor.
import type { ConditionGrade } from "@app-types/banned/inventory"
import type { SourcingProductConfig } from "./index"
import { formatBrand } from "./jiji"
import type { ResolvedSourcingTarget } from "./swappa"

export function resolveReebeloTarget(
  config: SourcingProductConfig,
): ResolvedSourcingTarget {
  const rbConditionMap: Record<string, string> = {
    premium: "Premium",
    excellent: "Excellent",
    very_good: "Very Good",
    good: "Good",
  }
  const cond = rbConditionMap[config.condition ?? "very_good"] ?? "Very Good"

  const brand = formatBrand(config.brandSlug)
  const isPhone = config.category === "smartphones"

  const reebeloRouteDictionary: Record<
    SourcingProductConfig["category"],
    string
  > = {
    smartphones: "Smartphones",
    audio: "Audio",
    laptops: "Laptops",
    tablets: "Tablets",
    cameras: "Cameras",
    "smart-watches": "Smartwatches",
    monitors: "Monitors",
    "computer-hardware": "Computer Accessories",
    "computer-accessories": "Computer Keyboards Mice and Accessories",
    "video-games-consoles": "Game Consoles",
    "video-games-software": "Video Games",
    "gaming-accessories": "Game Consoles Accessories",
  }

  const categoryParam = reebeloRouteDictionary[config.category]

  // Construct the manual search target URL
  let targetUrl = `https://reebelo.com/search?query=${encodeURIComponent(
    config.productSlug.replace(/-/g, " "),
  )}&brand=${encodeURIComponent(brand)}&condition=${encodeURIComponent(cond)}`
  if (isPhone) {
    targetUrl += `&serviceProviders=Unlocked`
  }
  targetUrl += `&categories=${encodeURIComponent(categoryParam)}`

  const basePrompt = isPhone
    ? "Extract the network carrier status exactly as listed (e.g., 'Unlocked'). Do not confuse network status with screen passcodes."
    : "Since this category does not use cellular networks, set the carrier field strictly to 'N/A'."

  const schemaPrompt = `Extract individual raw product listings found within the layout container elements. Prices must be raw numbers. Battery health must be an integer (0 if hidden/unknown). Crucial Filtering Rule: You MUST ONLY extract listings where the condition matches or is the semantic equivalent of: '${config.condition ?? "very_good"}'. ${basePrompt}`

  return {
    url: targetUrl,
    schemaPrompt,
  }
}

export function normalizeReebeloCondition(
  rawCondition: string | null | undefined,
): ConditionGrade {
  if (!rawCondition) return "good"
  const lower = rawCondition.toLowerCase()
  if (lower.includes("premium")) return "premium"
  if (lower.includes("excellent")) return "excellent"
  if (lower.includes("very good")) return "excellent"
  if (lower.includes("good")) return "good"
  if (lower.includes("acceptable")) return "acceptable"
  return "good"
}
