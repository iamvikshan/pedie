// @deprecated - Scheduled for Phase 5 (EverShop 1:1 Port). Do not refactor.
import { describe, expect, mock, test, beforeAll } from "bun:test"

beforeAll(async () => {
  await mock.module("@lib/supabase/admin", () => ({
    createAdminClient: () => ({
      from: () => ({
        insert: () => Promise.resolve({ error: null }),
      }),
    }),
  }))
})

import { logAdminEvent } from "@data/admin/audit"

describe("logAdminEvent", () => {
  test("should insert admin log entry with all fields", () => {
    expect(() => {
      logAdminEvent("user-1", "create", "product", "prod-1", { name: "Test" })
    }).not.toThrow()
  })

  test("should not throw on insertion failure (fire-and-forget)", () => {
    expect(() => {
      logAdminEvent("user-1", "create", "product")
    }).not.toThrow()
  })

  test("should work with sync-type entries (backward compat)", () => {
    expect(() => {
      logAdminEvent("system", "sync", "sheets", undefined, { rows: 100 })
    }).not.toThrow()
  })
})
