import { z } from "zod"
import {
  publicOrdersRowSchema,
  publicPostalAddressesInsertSchema,
  publicPostalAddressesRowSchema,
} from "./supazod"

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
    recipient_phone: z
      .string()
      .regex(
        /^\+?254(7|1)[0-9]{8}$/,
        "Recipient phone must be in Kenyan format (+2547XXXXXXXX or +2541XXXXXXXX)",
      ),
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
    contact_phone: z
      .string()
      .regex(
        /^254(7|1)[0-9]{8}$/,
        "Phone number must be in Kenyan format: 2547XXXXXXXX or 2541XXXXXXXX",
      ),
  })
