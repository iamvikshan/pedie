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
    "ARZwqZAPMTYjvE1O7rlIzvGvlLzKygB45j5vuh--hf4fL37vSaqyT3QnuN9ipFofIW5OhDel58rNnWOF",
  turnstileSiteKey: "0x4AAAAAADXXfWpcSdoYad7x",
}
