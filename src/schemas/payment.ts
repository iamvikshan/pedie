import { publicOrdersRowSchema, z } from "@schemas/supazod"

export const paymentErrorResponseSchema = z.object({
  error: z.string().nullable().optional(),
  code: z.string().nullable().optional(),
  attemptId: z.string().nullable().optional(),
  checkoutRequestId: z.string().nullable().optional(),
})

export const mpesaStkRequestSchema = z.object({
  phone: z.string().min(1),
  order_id: publicOrdersRowSchema.shape.id,
})

export const mpesaStatusQuerySchema = z.object({
  checkoutRequestId: z.string().min(1),
})

export const mpesaAckResponseSchema = z.object({
  ResultCode: z.number(),
  ResultDesc: z.string(),
})

export const stkPushResponseSchema = z.object({
  MerchantRequestID: z.string().optional(),
  CheckoutRequestID: z.string(),
  ResponseCode: z.string().optional(),
  ResponseDescription: z.string().optional(),
  CustomerMessage: z.string().optional(),
  _warning: z.string().optional(),
})

export const mpesaSettlementStatusSchema = z.enum([
  "pending",
  "settled",
  "refund_required",
  "failed",
])

export const stkStatusResponseSchema = z.object({
  ResultCode: z.union([z.string(), z.number()]).nullable().optional(),
  MpesaReceiptNumber: z.string().nullable().optional(),
  ResultDesc: z.string().nullable().optional(),
  order_status: publicOrdersRowSchema.shape.status.optional(),
  settlement_status: mpesaSettlementStatusSchema.optional(),
})

export const paypalCreateRequestSchema = z.object({
  order_id: publicOrdersRowSchema.shape.id,
})

export const paypalCreateResponseSchema = z.object({
  approval_url: z.string(),
  paypal_order_id: z.string(),
  status: z.string().optional(),
})

export const paypalStatusResponseSchema = z.object({
  status: z.string(),
})

export const paypalCaptureResponseSchema = z.object({
  success: z.boolean().optional(),
  captureId: z.string().optional(),
  status: z.string(),
})

export const paypalCaptureRequestSchema = z.object({
  paypal_order_id: z.string().min(1),
  order_id: publicOrdersRowSchema.shape.id,
})

export const paypalWebhookSchema = z.object({
  event_type: z.string(),
  resource: z.object({
    id: z.string().optional(),
    status: z.string().optional(),
    amount: z
      .object({
        currency_code: z.string().optional(),
        value: z.string().optional(),
      })
      .optional(),
    custom_id: z.string().optional(),
    purchase_units: z
      .array(
        z.object({
          reference_id: z.string().optional(),
        }),
      )
      .optional(),
    supplementary_data: z
      .object({
        related_ids: z
          .object({
            order_id: z.string().optional(),
          })
          .optional(),
      })
      .optional(),
  }),
})

export const paypalWebhookResponseSchema = z.object({
  received: z.boolean(),
})

export function getPaymentError(payload: unknown, fallback: string): string {
  const parsed = paymentErrorResponseSchema.safeParse(payload)
  return parsed.success && parsed.data.error ? parsed.data.error : fallback
}
