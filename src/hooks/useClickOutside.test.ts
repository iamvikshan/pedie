import { describe, expect, test } from "bun:test"
import { readFileSync } from "fs"
import { resolve } from "path"

const hookSource = readFileSync(
  resolve("src/hooks/useClickOutside.ts"),
  "utf-8",
)

describe("useClickOutside", () => {
  test("module exports useClickOutside function", async () => {
    const mod = await import("@/hooks/useClickOutside")
    expect(mod.useClickOutside).toBeDefined()
    expect(typeof mod.useClickOutside).toBe("function")
  })

  test("uses use client directive", () => {
    expect(hookSource).toMatch(/['"]use client['"]/)
  })

  test("uses isConnected check to protect detached nodes", () => {
    expect(hookSource).toContain("isConnected")
  })

  test("registers mousedown event listener", () => {
    expect(hookSource).toMatch(/addEventListener\(['"]mousedown['"]/)
  })

  test("removes mousedown event listener on cleanup", () => {
    expect(hookSource).toMatch(/removeEventListener\(['"]mousedown['"]/)
  })
})
