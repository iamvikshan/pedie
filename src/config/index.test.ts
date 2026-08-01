import { describe, expect, test } from "bun:test"
import { PAYPAL_ENABLED, MPESA_ENABLED, isPaymentMethodEnabled } from "./index"

describe("Payment Killswitches Configuration", () => {
  // Asserting the resolved constants equal `true` is not a real guard: Bun
  // auto-loads `.env`, so any environment that sets NEXT_PUBLIC_MPESA_ENABLED
  // ("false" in staging) makes that assertion fail, which is why it decayed to
  // a `typeof` check that every env value satisfies. The predicate is pure, so
  // it pins the contract deterministically wherever the suite runs.
  test('a killswitch is on unless the env var is exactly "false"', () => {
    expect(isPaymentMethodEnabled(undefined)).toBe(true) // unset defaults ON
    expect(isPaymentMethodEnabled("")).toBe(true)
    expect(isPaymentMethodEnabled("true")).toBe(true)
    expect(isPaymentMethodEnabled("0")).toBe(true) // only "false" disables
    expect(isPaymentMethodEnabled("FALSE")).toBe(true) // case-sensitive by design
    expect(isPaymentMethodEnabled("false")).toBe(false)
  })

  test("both exported flags are wired to that predicate", () => {
    expect(PAYPAL_ENABLED).toBe(
      isPaymentMethodEnabled(process.env.NEXT_PUBLIC_PAYPAL_ENABLED),
    )
    expect(MPESA_ENABLED).toBe(
      isPaymentMethodEnabled(process.env.NEXT_PUBLIC_MPESA_ENABLED),
    )
  })
})
