/**
 * BANNED STUB — DO NOT IMPORT, USE, OR EDIT.
 *
 * This file exists solely to document what the admin layer expects from
 * modules that were never built. It must never be imported anywhere in the
 * codebase. If you need these types, the feature must be implemented first
 * (see roadmap Phase 8).
 *
 * Last reviewed: 2026-07-14
 */
import { z } from "zod"

export type UserRole = "customer" | "admin"

export type OrderStatus =
  | "draft"
  | "payment_due"
  | "processing"
  | "fulfilled"
  | "cancelled"
  | "refunded"
  | "abandoned"

export type Profile = {
  id: string
  first_name: string
  last_name: string
  email: string
  phone: string
  avatar_url: string
  role: UserRole
  is_active: boolean
  created_at: string
  updated_at: string
}

export const orderRowSchema = z.object({
  id: z.uuid(),
  order_number: z.string().nullable().optional(),
  user_id: z.uuid().nullable(),
  contact_email: z.string().nullable().optional(),
  contact_phone: z.string().nullable().optional(),
  status: z.string(),
  currency: z.string().nullable().optional(),
  subtotal_amount: z.number().nullable().optional(),
  discount_amount: z.number().nullable().optional(),
  shipping_amount: z.number().nullable().optional(),
  total_amount: z.number().nullable().optional(),
  created_at: z.string(),
  updated_at: z.string(),
})
export type OrderRow = z.infer<typeof orderRowSchema>

export const adminOrderRowSchema = orderRowSchema.extend({
  item_count: z.number().nullable().optional(),
  customer_name: z.string().nullable().optional(),
})
export type AdminOrderRow = z.infer<typeof adminOrderRowSchema>

export const orderItemRowSchema = z.object({
  id: z.uuid(),
  order_id: z.uuid(),
  offer_id: z.uuid(),
  quantity: z.number(),
  unit_price: z.number(),
  total_price: z.number(),
})
export type OrderItemRow = z.infer<typeof orderItemRowSchema>

export type AdminReviewRow = {
  id: string
  product_id: string
  product_name: string
  user_id: string
  user_name: string
  rating: number
  title: string | null
  body: string | null
  status: string
  created_at: string
}

export type OrderItem = {
  id: string
  order_id: string
  offer_id: string
  quantity: number
  unit_price: number
  total_price: number
  product_name: string
  offer_images: string[]
  sku: string
}
