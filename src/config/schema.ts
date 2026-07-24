import { z } from "../schemas/supazod"

export const publicConfigSchema = z.object({
  environment: z.enum(["local", "preview", "production"]),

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

  authDisabled: z.boolean(),

  // Payment method feature flags — flip off during outages without a deploy.
  // Both default to on; set NEXT_PUBLIC_MPESA_ENABLED=false (or paypal) to
  // hide the option in the picker and short-circuit the server route.
  mpesaEnabled: z.boolean(),
  paypalEnabled: z.boolean(),
})

export type PublicConfig = z.infer<typeof publicConfigSchema>

export const envSpecificConfigSchema = z.object({
  environment: z.enum(["local", "preview", "production"]),
  siteUrl: z.url(),
  supabaseUrl: z.url(),
  supabaseAnonKey: z.string().min(1),
  paypalApiUrl: z.url(),
  mpesaApiUrl: z.url(),
  paypalClientId: z.string().min(1),
  turnstileSiteKey: z.string().min(1),
})

export type EnvSpecificConfig = z.infer<typeof envSpecificConfigSchema>
