import { describe, expect, test } from "bun:test"
import { buildGuestAccountAction } from "./account-action"

const ORDER_ID = "11111111-1111-4111-8111-111111111111"

describe("buildGuestAccountAction", () => {
  test("routes a real guest to account creation", () => {
    const action = buildGuestAccountAction(
      "https://v3.pedie.tech",
      false,
      "guest@example.com",
      ORDER_ID,
    )

    expect(action.label).toBe("Create Account")
    expect(action.url).toContain("tab=signup")
    expect(action.url).toContain("guest%40example.com")
  })

  test("routes an existing-account guest to sign in", () => {
    const action = buildGuestAccountAction(
      "https://v3.pedie.tech",
      true,
      "member@example.com",
      ORDER_ID,
    )

    expect(action.label).toBe("Sign In and Link Order")
    expect(action.url).toContain("tab=signin")
    expect(action.url).toContain("member%40example.com")
  })
})
