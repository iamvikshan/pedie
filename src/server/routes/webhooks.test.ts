import { describe, expect, test } from "bun:test"
import { createApp } from "../app"

describe("webhook routes", () => {
  test("POST /api/webhooks/paypal rejects invalid payload with 400", async () => {
    const app = createApp()
    const res = await app.request("/api/webhooks/paypal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    })
    expect(res.status).toBe(400)
  })

  test("POST /api/webhooks/paypal parses cached raw JSON after validation and returns 400 when order reference cannot be resolved", async () => {
    const app = createApp()
    const res = await app.request("/api/webhooks/paypal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: "WH-123",
        event_type: "CHECKOUT.ORDER.APPROVED",
        resource: {},
      }),
    })
    expect(res.status).toBe(400)
  })

  test("POST /api/webhooks/paypal returns 400 when order reference cannot be resolved", async () => {
    const app = createApp()
    const res = await app.request("/api/webhooks/paypal", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        event_type: "CHECKOUT.ORDER.APPROVED",
        resource: {},
      }),
    })
    expect(res.status).toBe(400)
  })
})
