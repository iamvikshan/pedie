import { describe, expect, test } from "bun:test"
import type { PayPalOrder } from "@lib/payments/paypal"
import { getApprovalUrl } from "@lib/payments/paypal"

describe("PayPal Client", () => {
  describe("getApprovalUrl", () => {
    test("returns approve link URL", () => {
      const order: PayPalOrder = {
        id: "PP-123",
        status: "CREATED",
        links: [
          {
            href: "https://api.sandbox.paypal.com/v2/checkout/orders/PP-123",
            rel: "self",
            method: "GET",
          },
          {
            href: "https://www.sandbox.paypal.com/checkoutnow?token=PP-123",
            rel: "approve",
            method: "GET",
          },
          {
            href: "https://api.sandbox.paypal.com/v2/checkout/orders/PP-123/capture",
            rel: "capture",
            method: "POST",
          },
        ],
      }
      expect(getApprovalUrl(order)).toBe(
        "https://www.sandbox.paypal.com/checkoutnow?token=PP-123",
      )
    })

    test("returns null when no approve link", () => {
      const order: PayPalOrder = {
        id: "PP-456",
        status: "CREATED",
        links: [
          {
            href: "https://api.sandbox.paypal.com/v2/checkout/orders/PP-456",
            rel: "self",
            method: "GET",
          },
        ],
      }
      expect(getApprovalUrl(order)).toBeNull()
    })
  })
})
