import { describe, expect, test } from "bun:test"
import { createApp } from "../app"

describe("catalog routes", () => {
  test("GET /api/search/suggestions returns empty array for short queries", async () => {
    const app = createApp()
    const res = await app.request("/api/search/suggestions?q=a")
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([])
  })

  test("GET /api/search/suggestions returns empty array when q is omitted", async () => {
    const app = createApp()
    const res = await app.request("/api/search/suggestions")
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual([])
  })
})
