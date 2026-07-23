import { publicOrdersRowSchema, z } from "@schemas/supazod"

export const paymentErrorResponseSchema = z.object({
  error: z.string().nullable().optional(),
})

export const mpesaStkRequestSchema = z.object({
  phone: z.string().min(1),
  order_id: publicOrdersRowSchema.shape.id,
})

export const stkPushResponseSchema = z.object({
  CheckoutRequestID: z.string(),
})

export const stkStatusResponseSchema = z.object({
  ResultCode: z.union([z.string(), z.number()]).nullable().optional(),
  MpesaReceiptNumber: z.string().nullable().optional(),
  ResultDesc: z.string().nullable().optional(),
})

export const paypalCreateResponseSchema = z.object({
  approval_url: z.string(),
  paypal_order_id: z.string(),
})

export const paypalStatusResponseSchema = z.object({
  status: z.string(),
})

export const paypalCaptureResponseSchema = z.object({
  status: z.string(),
})

export const paypalCaptureRequestSchema = z.object({
  paypal_order_id: z.string().min(1),
  order_id: publicOrdersRowSchema.shape.id,
})

export function getPaymentError(payload: unknown, fallback: string): string {
  const parsed = paymentErrorResponseSchema.safeParse(payload)
  return parsed.success && parsed.data.error ? parsed.data.error : fallback
}
