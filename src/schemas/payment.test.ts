import { describe, expect, test } from "bun:test"
import { paypalWebhookSchema } from "./payment"

describe("PayPal Webhook Schema", () => {
  test("validates valid CHECKOUT.ORDER.APPROVED event payload", () => {
    const payload = {
      event_type: "CHECKOUT.ORDER.APPROVED",
      resource: {
        id: "PAYPAL-123",
        purchase_units: [{ reference_id: "ORD-001" }],
      },
    }
    const result = paypalWebhookSchema.safeParse(payload)
    expect(result.success).toBe(true)
  })
})
