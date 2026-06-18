import { z } from "zod"
import { strictProductRowSchema } from "./inventory"
import {
  publicListingsRowSchema,
  publicNewsletterSubscribersRowSchema,
  publicOrderItemsRowSchema,
  publicOrdersRowSchema,
  publicOrderStatusSchema,
  publicPaymentMethodSchema,
  publicProfilesRowSchema,
  publicReviewsRowSchema,
  publicUserRoleSchema,
} from "./supazod"

// ============================================================================
// 1. BASE ROW TYPES (Auto-Inferred)
// ============================================================================

export type Profile = z.infer<typeof publicProfilesRowSchema>
export type OrderRow = z.infer<typeof publicOrdersRowSchema>
export type OrderItemRow = z.infer<typeof publicOrderItemsRowSchema>
export type ReviewRow = z.infer<typeof publicReviewsRowSchema>
export type Subscriber = z.infer<typeof publicNewsletterSubscribersRowSchema>

export const orderItemRowSchema = publicOrderItemsRowSchema
export { jsonSchema } from "./supazod"
export { publicOrderStatusSchema, publicPaymentMethodSchema }

// ============================================================================
// 2. ENUMS
// ============================================================================

export type OrderStatus = z.infer<typeof publicOrderStatusSchema>
export type PaymentMethod = z.infer<typeof publicPaymentMethodSchema>
export type UserRole = z.infer<typeof publicUserRoleSchema>

// ============================================================================
// 3. ADDRESS VALIDATION CONTRACTS
// ============================================================================

export const addressSchema = z.object({
  street: z.string().min(1),
  city: z.string().min(1),
  county: z.string().min(1),
  postal_code: z.string().optional(),
  country: z.string().default("Kenya"),
})

export const shippingAddressSchema = addressSchema.extend({
  full_name: z.string().min(1),
  phone: z.string().min(1),
  notes: z.string().nullable().optional(),
})

export type Address = z.infer<typeof addressSchema>
export type ShippingAddress = z.infer<typeof shippingAddressSchema>

// ============================================================================
// 4. COMPOSITE RELATIONAL SCHEMAS
// ============================================================================

export const orderRowSchema = publicOrdersRowSchema.extend({
  shipping_address: shippingAddressSchema,
})

export type Order = z.infer<typeof orderRowSchema>

// Composited using auto-generated bases picked columns (100% DRY)
export const orderItemWithListingSchema = publicOrderItemsRowSchema.extend({
  listing: publicListingsRowSchema
    .pick({ sku: true, images: true })
    .extend({
      product: strictProductRowSchema
        .pick({ name: true, image: true })
        .nullable(),
    })
    .nullable()
    .optional(),
})

export const orderWithItemsAndMediaSchema = orderRowSchema.extend({
  order_items: z.array(orderItemWithListingSchema),
})

export const adminOrderRowSchema = orderRowSchema.extend({
  profile: z
    .object({
      first_name: z.string().nullable(),
      last_name: z.string().nullable(),
    })
    .nullable(),
})

export type AdminOrderRow = z.infer<typeof adminOrderRowSchema>

export const adminReviewRowSchema = publicReviewsRowSchema.extend({
  product: z
    .object({
      name: z.string(),
      brand: z
        .object({
          name: z.string(),
        })
        .nullable(),
    })
    .nullable(),
  profile: z
    .object({
      first_name: z.string().nullable(),
      last_name: z.string().nullable(),
    })
    .nullable(),
})

export type AdminReviewRow = z.infer<typeof adminReviewRowSchema>

export type OrderItem = z.infer<typeof orderItemWithListingSchema>
export type OrderDetail = z.infer<typeof orderWithItemsAndMediaSchema>
