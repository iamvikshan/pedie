import { describe, expect, test } from "bun:test"
import { resendPaymentReceiptEffect } from "./notifications"

describe("notifications service", () => {
  test("exports resendPaymentReceiptEffect", () => {
    expect(typeof resendPaymentReceiptEffect).toBe("function")
  })
})
