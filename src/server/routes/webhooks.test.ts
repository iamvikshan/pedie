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

  test("POST /api/webhooks/paypal rejects missing or invalid PayPal signature headers with 401", async () => {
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
    expect(res.status).toBe(401)
  })
})
