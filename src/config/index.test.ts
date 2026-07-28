import { describe, expect, test } from "bun:test"
import { PAYPAL_ENABLED, MPESA_ENABLED } from "./index"

describe("Payment Killswitches Configuration", () => {
  test("defaults paypalEnabled and mpesaEnabled to boolean values", () => {
    expect(typeof PAYPAL_ENABLED).toBe("boolean")
    expect(typeof MPESA_ENABLED).toBe("boolean")
  })
})
