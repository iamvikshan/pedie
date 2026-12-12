import {
  resolveBrowserEnvironment,
  resolveServerEnvironment,
} from "./environment"
import { localConfig } from "./envs/local"
import { previewConfig } from "./envs/preview"
import { productionConfig } from "./envs/production"
import { publicConfigSchema } from "./schema"

function detectEnvironment() {
  return typeof window === "undefined"
    ? resolveServerEnvironment(process.env.VERCEL_ENV, process.env.NODE_ENV)
    : resolveBrowserEnvironment(window.location.hostname)
}

/**
 * A payment killswitch is ON unless the env var is literally the string
 * "false" (case-sensitive: `FALSE` does NOT disable).
 *
 * Exported so the contract is testable. The flags below resolve once at module
 * load, so a test cannot re-evaluate them per env permutation — asserting the
 * constant only proves whatever the ambient env happened to be, which is how
 * this guard decayed into a `typeof` check. Test the predicate instead.
 */
export function isPaymentMethodEnabled(raw: string | undefined): boolean {
  return raw !== "false"
}

const sharedConfig = {
  siteName: "Pedie",
  siteDescription:
    "Shop quality refurbished smartphones and electronics in Kenya at Pedie. 100% functional devices backed by 3-12 month warranty, guaranteed battery health ≥80%, GSMA-level blacklist check, and real photos of actual units.",
  cdnUrl: "https://stuff.pedie.tech",
  resendSenderEmail: "support@pedie.tech",
  supportEmail: "support@pedie.tech",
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
  // The `process.env.NEXT_PUBLIC_*` reads stay inline so Next still inlines
  // them into the client bundle at build time; only the comparison moved.
  mpesaEnabled: isPaymentMethodEnabled(process.env.NEXT_PUBLIC_MPESA_ENABLED),
  paypalEnabled: isPaymentMethodEnabled(process.env.NEXT_PUBLIC_PAYPAL_ENABLED),
}

const envConfigs = {
  local: { ...sharedConfig, ...localConfig },
  preview: { ...sharedConfig, ...previewConfig },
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
export const IMAGE_REMOTE_PATTERNS = [
  {
    protocol: "https" as const,
    hostname: SUPABASE_HOSTNAME,
    pathname: "/storage/v1/object/public/**",
  },
  {
    protocol: "https" as const,
    hostname: CDN_HOSTNAME,
  },
]

export function getSiteUrl(): string {
  if (typeof window !== "undefined") {
    return CURRENT_ENV === "production"
      ? config.siteUrl
      : window.location.origin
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
