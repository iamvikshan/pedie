/**
 * Pedie business configuration — non-secret values.
 *
 * Import from '@/config'.
 * For actual secrets use environment variables (.env).
 */

// ── Shared utility helpers & constant configurations ────────────────
const getFirstNonEmpty = (...values: (string | undefined)[]) =>
  values.find(v => v !== undefined && v !== "")

export const CURRENT_ENV =
  getFirstNonEmpty(
    process.env.NEXT_PUBLIC_VERCEL_ENV,
    process.env.VERCEL_ENV,
    process.env.NODE_ENV,
  ) ?? "production"

// ── Exchange & pricing ────────────────────────────────────────────
export const KES_USD_RATE = 130
export const DEPOSIT_THRESHOLD_KES = 70_000
export const DEPOSIT_RATE_LOW = 0.05 // 5% for items < KES 70k
export const DEPOSIT_RATE_HIGH = 0.1 // 10% for items >= KES 70k

// ── Shipping ──────────────────────────────────────────────────────
export const SHIPPING_DAYS_MIN = 7
export const SHIPPING_DAYS_MAX = 14

// ── Google Sheets sync ────────────────────────────────────────────
export const SHEETS_TAB = {
  listings: "Listings",
  brands: "Brands",
  categories: "Categories",
  products: "Products",
  promotions: "Promotions",
} as const

// ── Site metadata (non-secret) ────────────────────────────────────
export const SITE_NAME = "Pedie"
export const SITE_DESCRIPTION =
  "Quality refurbished electronics in Kenya — phones, laptops & tablets with warranty."

/**
 * Determines the site URL based on the current environment.
 * - Development: http://localhost:3000
 * - Vercel Preview: Vercel's generated subdomain (HTTPS)
 * - Production: https://pedie.tech (HTTPS)
 */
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
    return "https://pedie.tech"
  }

  const vercelUrl = getFirstNonEmpty(
    process.env.NEXT_PUBLIC_VERCEL_URL,
    process.env.VERCEL_URL,
  )

  if (
    CURRENT_ENV === "development" ||
    process.env.NODE_ENV === "development" ||
    CURRENT_ENV === "test"
  ) {
    return "http://localhost:3000"
  }

  if (CURRENT_ENV === "preview" && vercelUrl) {
    return `https://${vercelUrl}`
  }

  return "https://pedie.tech"
}

export const SITE_URL = getSiteUrl()
export const CDN_URL = "https://stuff.pedie.tech"

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error(
    "Critical: Missing required NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY environment variables.",
  )
}

export const SUPABASE_URL = supabaseUrl
export const SUPABASE_ANON_KEY = supabaseAnonKey
export const SUPPORT_EMAIL = "pedietech@gmail.com"
export const URGENCY_TEXT = "Selling fast — limited stock!"
export const WHATSAPP_NUMBER = "+254799020421"

export const URLS = {
  social: {
    x: "https://x.com/thepedie",
    youtube: "https://youtube.com/@thepedie",
    instagram: "https://instagram.com/thepedie",
    whatsapp: "https://whatsapp.com/channel/0029Vb7XcLqId7nJV5ztVs2C",
    tiktok: "https://tiktok.com/@thepedie",
  },
} as const

export const R2_BUCKET = "pedie-stuff"

export const PAYPAL_API_URL =
  CURRENT_ENV === "production"
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com"

export const MPESA_API_URL =
  CURRENT_ENV === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke"
