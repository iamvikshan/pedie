import { describe, expect, test } from "bun:test"
import {
  getPaymentError,
  paypalCaptureRequestSchema,
  stkPushResponseSchema,
} from "./payment"

describe("payment response schemas", () => {
  test("extracts a route error without requiring success-only fields", () => {
    expect(getPaymentError({ error: "Order not found" }, "Fallback")).toBe(
      "Order not found",
    )
  })

  test("uses a safe fallback for malformed error payloads", () => {
    expect(getPaymentError({ message: "unknown" }, "Payment failed")).toBe(
      "Payment failed",
    )
  })

  test("validates PayPal capture identifiers before payment work", () => {
    expect(
      paypalCaptureRequestSchema.safeParse({
        paypal_order_id: "PAYPAL-123",
        order_id: "11111111-1111-4111-8111-111111111111",
      }).success,
    ).toBe(true)
    expect(
      paypalCaptureRequestSchema.safeParse({
        paypal_order_id: "",
        order_id: "not-a-uuid",
      }).success,
    ).toBe(false)
  })

  test("requires CheckoutRequestID only for a successful STK response", () => {
    expect(
      stkPushResponseSchema.safeParse({ CheckoutRequestID: "ws_CO_123" })
        .success,
    ).toBe(true)
    expect(
      stkPushResponseSchema.safeParse({ error: "Unavailable" }).success,
    ).toBe(false)
  })
})
