import { describe, expect, test } from "bun:test"
import { checkCaptureBinding } from "./payments"

describe("PayPal capture transaction binding", () => {
  test("rejects capture when reference_id does not match order id", () => {
    const order = {
      id: "ord_123",
      gateway_transaction_id: "PAYPAL-ORDER-123",
    }
    const result = {
      purchase_units: [{ reference_id: "ord_DIFFERENT" }],
    }
    const check = checkCaptureBinding(order, result, "PAYPAL-ORDER-123")
    expect(check).not.toBeNull()
    if (check && !check.ok) {
      expect(check.error).toBe("reference_mismatch")
    }
  })

  test("rejects capture when gateway_transaction_id does not match", () => {
    const order = {
      id: "ord_123",
      gateway_transaction_id: "PAYPAL-ORDER-123",
    }
    const result = {
      purchase_units: [{ reference_id: "ord_123" }],
    }
    const check = checkCaptureBinding(order, result, "PAYPAL-ORDER-999")
    expect(check).not.toBeNull()
    if (check && !check.ok) {
      expect(check.error).toBe("transaction_mismatch")
    }
  })

  test("accepts capture when reference_id and gateway_transaction_id match", () => {
    const order = {
      id: "ord_123",
      gateway_transaction_id: "PAYPAL-ORDER-123",
    }
    const result = {
      purchase_units: [{ reference_id: "ord_123" }],
    }
    const check = checkCaptureBinding(order, result, "PAYPAL-ORDER-123")
    expect(check).toBeNull()
  })
})
