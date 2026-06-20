import { describe, expect, test } from "bun:test"

describe("ErrorBoundary", () => {
  test("module exports the component", async () => {
    const mod = await import("@/app/(store)/_components/error-boundary")
    expect(mod.ErrorBoundary).toBeDefined()
    expect(typeof mod.ErrorBoundary).toBe("function")
  })
})
