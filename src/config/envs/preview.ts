import type { EnvSpecificConfig } from "../schema"
import { envOr } from "./utils"

const previewSiteUrl = process.env.VERCEL_URL
  ? `https://${process.env.VERCEL_URL}`
  : "https://v3.pedie.tech"

export const previewConfig: EnvSpecificConfig = {
  environment: "preview",
  siteUrl: envOr(process.env.NEXT_PUBLIC_SITE_URL, previewSiteUrl),
  supabaseUrl: envOr(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    "https://pckcmfvqsqwcgfybweos.supabase.co",
  ),
  supabaseAnonKey: envOr(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    "sb_publishable_myh9jMZ85czuMdTBjGDYtA_nIrSmWgx",
  ),
  paypalApiUrl: envOr(
    process.env.PAYPAL_API_URL,
    "https://api-m.sandbox.paypal.com",
  ),
  mpesaApiUrl: envOr(
    process.env.MPESA_API_URL,
    "https://sandbox.safaricom.co.ke",
  ),
  paypalClientId: envOr(
    process.env.PAYPAL_CLIENT_ID,
    "ARsZnEbKIy2HcWxIFjs4wB_42sn4PFp9xy2dsd-4SI0nirR2qBYk8Si8FvC8DOBn8XIFtxK3W9_OG6ZX",
  ),
  turnstileSiteKey: envOr(
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    "3x00000000000000000000FF",
  ),
}
