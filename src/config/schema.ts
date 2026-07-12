import { z } from "zod"

export const publicConfigSchema = z.object({
  environment: z.enum(["local", "production"]),

  siteUrl: z.url(),
  cdnUrl: z.url(),
  siteName: z.string().min(1),
  siteDescription: z.string().min(1),

  supabaseUrl: z.url(),
  supabaseAnonKey: z.string().min(1),

  paypalApiUrl: z.url(),
  mpesaApiUrl: z.url(),
  paypalClientId: z.string().min(1),

  turnstileSiteKey: z.string().min(1),

  resendSenderEmail: z.email(),

  supportEmail: z.email(),
  whatsappNumber: z.string().min(1),

  socialUrls: z.object({
    x: z.url(),
    youtube: z.url(),
    instagram: z.url(),
    whatsapp: z.url(),
    tiktok: z.url(),
  }),

  r2Bucket: z.string().min(1),

  kesUsdRate: z.number().positive(),
  depositThresholdKes: z.number().positive(),
  depositRateLow: z.number().min(0).max(1),
  depositRateHigh: z.number().min(0).max(1),
  shippingDaysMin: z.number().int().positive(),
  shippingDaysMax: z.number().int().positive(),

  authDisabled: z.boolean(),
})

export type PublicConfig = z.infer<typeof publicConfigSchema>
