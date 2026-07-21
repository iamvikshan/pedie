import type { EnvSpecificConfig } from "../schema"

export const localConfig: EnvSpecificConfig = {
  environment: "local",
  siteUrl: "http://localhost:3000",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY as string,
  paypalApiUrl: "https://api-m.sandbox.paypal.com",
  mpesaApiUrl: "https://sandbox.safaricom.co.ke",
  paypalClientId:
    "ARsZnEbKIy2HcWxIFjs4wB_42sn4PFp9xy2dsd-4SI0nirR2qBYk8Si8FvC8DOBn8XIFtxK3W9_OG6ZX",
  turnstileSiteKey: "3x00000000000000000000FF",
}
