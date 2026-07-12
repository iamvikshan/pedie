import { type PublicConfig, publicConfigSchema } from "./schema"
import { localConfig } from "./envs/local"
import { productionConfig } from "./envs/production"

function detectEnvironment(): "local" | "production" {
  if (typeof window === "undefined") {
    if (process.env.VERCEL_ENV === "production") return "production"
    if (process.env.NODE_ENV === "production") return "production"
    return "local"
  }
  const host = window.location.hostname
  if (host === "localhost" || host === "127.0.0.1") return "local"
  return "production"
}

const envConfigs: Record<string, PublicConfig> = {
  local: localConfig,
  production: productionConfig,
}

const environment = detectEnvironment()

export const config = publicConfigSchema.parse(envConfigs[environment])

export const CURRENT_ENV = config.environment
export const SITE_URL = config.siteUrl
export const CDN_URL = config.cdnUrl
export const SUPABASE_URL = config.supabaseUrl
export const SUPABASE_ANON_KEY = config.supabaseAnonKey
export const SITE_NAME = config.siteName
export const SITE_DESCRIPTION = config.siteDescription
export const SUPPORT_EMAIL = config.supportEmail
export const WHATSAPP_NUMBER = config.whatsappNumber
export const URLS = { social: config.socialUrls } as const
export const R2_BUCKET = config.r2Bucket
export const KES_USD_RATE = config.kesUsdRate
export const DEPOSIT_THRESHOLD_KES = config.depositThresholdKes
export const DEPOSIT_RATE_LOW = config.depositRateLow
export const DEPOSIT_RATE_HIGH = config.depositRateHigh
export const SHIPPING_DAYS_MIN = config.shippingDaysMin
export const SHIPPING_DAYS_MAX = config.shippingDaysMax
export const PAYPAL_API_URL = config.paypalApiUrl
export const MPESA_API_URL = config.mpesaApiUrl
export const AUTH_DISABLED = config.authDisabled

export const SHEETS_TAB = {
  listings: "Listings",
  brands: "Brands",
  categories: "Categories",
  products: "Products",
  promotions: "Promotions",
} as const

export const URGENCY_TEXT = "Selling fast — limited stock!"

export function getSiteUrl(): string {
  if (typeof window !== "undefined") {
    const { hostname, origin } = window.location
    if (hostname === "localhost" || hostname === "127.0.0.1") {
      return origin
    }
    if (
      hostname.endsWith(".vercel.app") &&
      !hostname.startsWith("pedie-store-")
    ) {
      return origin
    }
    return config.siteUrl
  }

  if (
    CURRENT_ENV === "local" ||
    process.env.NODE_ENV === "development" ||
    process.env.NODE_ENV === "test"
  ) {
    return "http://localhost:3000"
  }

  return config.siteUrl
}
