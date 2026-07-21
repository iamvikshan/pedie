import type { EnvSpecificConfig } from "../schema"

const envOr = (value: string | undefined, fallback: string): string =>
  value != null && value.length > 0 ? value : fallback

export const productionConfig: EnvSpecificConfig = {
  environment: "production",
  siteUrl: "https://pedie.tech",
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
}
