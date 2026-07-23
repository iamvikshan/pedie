import { describe, expect, test } from "bun:test"
import { getApprovalUrl, type PayPalOrder } from "./paypal"

describe("getApprovalUrl", () => {
  test("extracts link with rel 'payer-action' from modern experience_context response", () => {
    const mockOrder: PayPalOrder = {
      id: "PAYPAL-123",
      status: "PAYER_ACTION_REQUIRED",
      links: [
        {
          href: "https://api.sandbox.paypal.com/v2/checkout/orders/PAYPAL-123",
          rel: "self",
          method: "GET",
        },
        {
          href: "https://www.sandbox.paypal.com/checkoutnow?token=PAYPAL-123",
          rel: "payer-action",
          method: "GET",
        },
      ],
    }
    expect(getApprovalUrl(mockOrder)).toBe(
      "https://www.sandbox.paypal.com/checkoutnow?token=PAYPAL-123",
    )
  })

  test("extracts link with rel 'approve' from legacy application_context response", () => {
    const mockOrder: PayPalOrder = {
      id: "PAYPAL-456",
      status: "CREATED",
      links: [
        {
          href: "https://www.sandbox.paypal.com/cgi-bin/webscr?cmd=_express-checkout&token=PAYPAL-456",
          rel: "approve",
          method: "GET",
        },
      ],
    }
    expect(getApprovalUrl(mockOrder)).toBe(
      "https://www.sandbox.paypal.com/cgi-bin/webscr?cmd=_express-checkout&token=PAYPAL-456",
    )
  })

  test("returns null when no approval link is present", () => {
    const mockOrder: PayPalOrder = {
      id: "PAYPAL-789",
      status: "CREATED",
      links: [],
    }
    expect(getApprovalUrl(mockOrder)).toBeNull()
  })
})
