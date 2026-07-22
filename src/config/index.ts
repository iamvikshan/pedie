import { publicConfigSchema } from "./schema"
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

const sharedConfig = {
  siteName: "Pedie",
  siteDescription:
    "Shop quality refurbished smartphones and electronics in Kenya at Pedie. 100% functional devices backed by 3-12 month warranty, guaranteed battery health ≥80%, GSMA-level blacklist check, and real photos of actual units.",
  cdnUrl: "https://stuff.pedie.tech",
  resendSenderEmail: "noreply@pedie.com",
  supportEmail: "pedietech@gmail.com",
  whatsappNumber: "+254799020421",
  socialUrls: {
    x: "https://x.com/thepedie",
    youtube: "https://youtube.com/@thepedie",
    instagram: "https://instagram.com/thepedie",
    whatsapp: "https://whatsapp.com/channel/0029Vb7XcLqId7nJV5ztVs2C",
    tiktok: "https://tiktok.com/@thepedie",
  },
  r2Bucket: "pedie-stuff",
  authDisabled: true,

  // Payment killswitches. NEXT_PUBLIC_* so the flag reaches the client
  // bundle at build time; default TRUE unless the env var is literally
  // the string "false". Flip on Vercel and redeploy to disable a method.
  mpesaEnabled: process.env.NEXT_PUBLIC_MPESA_ENABLED !== "false",
  paypalEnabled: process.env.NEXT_PUBLIC_PAYPAL_ENABLED !== "false",
}

const envConfigs = {
  local: { ...sharedConfig, ...localConfig },
  production: { ...sharedConfig, ...productionConfig },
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
export const PAYPAL_API_URL = config.paypalApiUrl
export const MPESA_API_URL = config.mpesaApiUrl
export const AUTH_DISABLED = config.authDisabled
export const MPESA_ENABLED = config.mpesaEnabled
export const PAYPAL_ENABLED = config.paypalEnabled

// Pre-resolved hostnames (DRY)
export const SITE_DOMAIN = new URL(SITE_URL).hostname
export const SUPABASE_HOSTNAME = new URL(SUPABASE_URL).hostname
export const CDN_HOSTNAME = new URL(CDN_URL).hostname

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
