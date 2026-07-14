import type { PublicConfig } from "../schema"

export const localConfig: PublicConfig = {
  environment: "local",
  siteUrl: "http://localhost:3000",
  cdnUrl: "https://stuff.pedie.tech",
  siteName: "Pedie",
  siteDescription:
    "Quality refurbished electronics in Kenya — phones, laptops & tablets with warranty.",
  supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  supabaseAnonKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY as string,
  paypalApiUrl: "https://api-m.sandbox.paypal.com",
  mpesaApiUrl: "https://sandbox.safaricom.co.ke",
  paypalClientId:
    "ARsZnEbKIy2HcWxIFjs4wB_42sn4PFp9xy2dsd-4SI0nirR2qBYk8Si8FvC8DOBn8XIFtxK3W9_OG6ZX",
  turnstileSiteKey: "3x00000000000000000000FF",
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
  depositThresholdKes: 70_000,
  depositRateLow: 0.05,
  depositRateHigh: 0.1,
  shippingDaysMin: 7,
  shippingDaysMax: 14,
  authDisabled: true,
}
