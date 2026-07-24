import { describe, expect, test } from "bun:test"
import { PAYPAL_ENABLED, MPESA_ENABLED } from "./index"

describe("Payment Killswitches Configuration", () => {
  test("defaults paypalEnabled and mpesaEnabled to true when env vars are unset", () => {
    expect(PAYPAL_ENABLED).toBe(true)
    expect(MPESA_ENABLED).toBe(true)
  })
})
