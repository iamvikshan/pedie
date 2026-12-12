import { describe, expect, test } from "bun:test"
import { assertLocalTarget } from "./mock-mpesa-callback"

describe("mock-mpesa-callback assertLocalTarget", () => {
  test("allows localhost and 127.0.0.1 URLs", () => {
    expect(
      assertLocalTarget("http://localhost:3000", "SITE_URL").hostname,
    ).toBe("localhost")
    expect(
      assertLocalTarget("http://127.0.0.1:54321", "Supabase").hostname,
    ).toBe("127.0.0.1")
  })

  test("rejects non-local hosts and invalid URLs", () => {
    expect(() => assertLocalTarget("https://pedie.ke", "SITE_URL")).toThrow(
      "non-local",
    )
    expect(() => assertLocalTarget("not-a-url", "SITE_URL")).toThrow(
      "Invalid SITE_URL URL",
    )
  })
})
