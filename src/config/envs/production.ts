import type { PublicConfig } from "../schema"

// Public Supabase config is hardcoded for production, but a preview/staging
// deployment may point at a different project by setting the standard
// NEXT_PUBLIC_SUPABASE_* env vars. Prefer the env when present, else fall back
// to the production values. Scoped to these two keys only — no wider override.
const envOr = (value: string | undefined, fallback: string): string =>
  value != null && value.length > 0 ? value : fallback

export const productionConfig: PublicConfig = {
  environment: "production",
  siteUrl: "https://pedie.tech",
  cdnUrl: "https://stuff.pedie.tech",
  siteName: "Pedie",
  siteDescription:
    "Quality refurbished electronics in Kenya — phones, laptops & tablets with warranty.",
  supabaseUrl: envOr(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    "https://ufrjlhenaolisyyyiuwa.supabase.co",
  ),
  supabaseAnonKey: envOr(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    "sb_publishable_DD4hbVUBXhoKYlfijQpMOw_3T-30eDe",
  ),
  paypalApiUrl: "https://api-m.paypal.com",
  mpesaApiUrl: "https://api.safaricom.co.ke",
  paypalClientId:
    "ARsZnEbKIy2HcWxIFjs4wB_42sn4PFp9xy2dsd-4SI0nirR2qBYk8Si8FvC8DOBn8XIFtxK3W9_OG6ZX",
  turnstileSiteKey: "0x4AAAAAADXXfWpcSdoYad7x",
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
  kesUsdRate: 130,
  shippingDaysMin: 7,
  shippingDaysMax: 14,
  authDisabled: true,
}
