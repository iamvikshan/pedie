import type { EnvSpecificConfig } from "../schema"
import { envOr } from "./utils"

export const productionConfig: EnvSpecificConfig = {
  environment: "production",
  siteUrl: envOr(process.env.NEXT_PUBLIC_SITE_URL, "https://pedie.tech"),
  supabaseUrl: envOr(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    "https://ufrjlhenaolisyyyiuwa.supabase.co",
  ),
  supabaseAnonKey: envOr(
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    "sb_publishable_DD4hbVUBXhoKYlfijQpMOw_3T-30eDe",
  ),
  paypalApiUrl: envOr(process.env.PAYPAL_API_URL, "https://api-m.paypal.com"),
  mpesaApiUrl: envOr(process.env.MPESA_API_URL, "https://api.safaricom.co.ke"),
  paypalClientId: envOr(
    process.env.PAYPAL_CLIENT_ID,
    "ARZwqZAPMTYjvE1O7rlIzvGvlLzKygB45j5vuh--hf4fL37vSaqyT3QnuN9ipFofIW5OhDel58rNnWOF",
  ),
  turnstileSiteKey: envOr(
    process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY,
    "0x4AAAAAADXXfWpcSdoYad7x",
  ),
}
