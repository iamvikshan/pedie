// @deprecated - Scheduled for Phase 5 (EverShop 1:1 Port). Do not refactor.
export * from "./swappa"
export * from "./backmarket"
export * from "./reebelo"
export * from "./jiji"
export * from "./mpb"
export * from "./firecrawl"

export type SourcingProductConfig = {
  brandSlug: string
  productSlug: string
  category:
    | "smartphones"
    | "audio"
    | "laptops"
    | "tablets"
    | "cameras"
    | "smart-watches"
    | "monitors"
    | "computer-hardware"
    | "computer-accessories"
    | "video-games-consoles"
    | "video-games-software"
    | "gaming-accessories"
  condition?: string
}

import { resolveSwappaTarget, ResolvedSourcingTarget } from "./swappa"
import { resolveBackmarketTarget } from "./backmarket"
import { resolveReebeloTarget } from "./reebelo"
import { resolveJijiTarget } from "./jiji"
import { resolveMpbTarget } from "./mpb"

export type SourcingProvider =
  | "swappa"
  | "reebelo"
  | "backmarket"
  | "jiji"
  | "mpb"

export function getSourcingTarget(
  provider: SourcingProvider,
  config: SourcingProductConfig,
): ResolvedSourcingTarget {
  switch (provider) {
    case "swappa":
      return resolveSwappaTarget(config)
    case "backmarket":
      return resolveBackmarketTarget(config)
    case "reebelo":
      return resolveReebeloTarget(config)
    case "jiji":
      return resolveJijiTarget(config)
    case "mpb":
      return resolveMpbTarget(config)
    default:
      throw new Error(`Unsupported sourcing provider: ${provider}`)
  }
}
