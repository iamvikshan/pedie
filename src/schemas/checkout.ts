import { z } from "zod"
import {
  publicOrdersRowSchema,
  publicPostalAddressesInsertSchema,
  publicPostalAddressesRowSchema,
} from "./supazod"

/**
 * Normalize a raw phone input to canonical Kenyan MSISDN form (254XXXXXXXXX).
 * The premium checkout register (Apple, Stripe) accepts what the customer
 * naturally types — with a leading +, a leading 0, spaces, or dashes — and
 * silently coerces to storage form. We only surface a validation error if the
 * result still isn't a valid Kenyan mobile (Safaricom 7XX, Airtel 1XX).
 */
const normalizeKenyanPhone = (value: unknown): unknown => {
  if (typeof value !== "string") return value
  const stripped = value.trim().replace(/[\s-]/g, "")
  if (stripped.startsWith("+")) return stripped.slice(1)
  if (stripped.startsWith("0")) return "254" + stripped.slice(1)
  return stripped
}

const KENYAN_MSISDN_REGEX = /^254(7|1)[0-9]{8}$/
const KENYAN_PHONE_MESSAGE =
  "Enter a Kenyan mobile — e.g. 0712 345 678 or +254 712 345 678"

const kenyanPhoneSchema = z.preprocess(
  normalizeKenyanPhone,
  z.string().regex(KENYAN_MSISDN_REGEX, KENYAN_PHONE_MESSAGE),
)

export const postalAddressSchema = publicPostalAddressesRowSchema
  .pick({
    recipient_name: true,
    recipient_phone: true,
    road_or_street: true,
    city_or_town: true,
    county: true,
    landmark: true,
  })
  .extend({
    "@type": z.literal("PostalAddress"),
    address_country: z.literal("KE"),
    recipient_name: z.string().min(2, "Recipient name is required"),
    recipient_phone: kenyanPhoneSchema,
    road_or_street: z.string().min(3, "Street address / Road is required"),
    city_or_town: z.string().min(2, "City or town is required"),
    county: z.string().min(2, "County is required"),
    landmark: z.string().min(2, "Delivery landmark is required"),
  })

export type PostalAddress = z.infer<typeof postalAddressSchema>

export const shippingAddressSchema = publicPostalAddressesInsertSchema.pick({
  recipient_name: true,
  recipient_phone: true,
  county: true,
  city_or_town: true,
  building_name: true,
  road_or_street: true,
  landmark: true,
  estate_or_suburb: true,
  house_or_office_number: true,
  alternative_phone: true,
})

export type ShippingAddress = z.infer<typeof shippingAddressSchema>

export const contactSchema = publicOrdersRowSchema
  .pick({
    contact_email: true,
    contact_phone: true,
  })
  .extend({
    contact_email: z
      .string()
      .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Invalid email address"),
    contact_phone: kenyanPhoneSchema,
  })
