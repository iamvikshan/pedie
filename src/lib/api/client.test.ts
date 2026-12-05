import { describe, expect, test } from "bun:test"
import { api, createApiClient } from "./client"

describe("Hono API client", () => {
  test("creates typed hc client with /api/health route", () => {
    const client = createApiClient("http://localhost:3000")
    expect(typeof client.api.health.$get).toBe("function")
    expect(typeof api.api.health.$get).toBe("function")
  })
})
