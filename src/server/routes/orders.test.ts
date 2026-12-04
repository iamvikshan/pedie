import { describe, expect, test } from "bun:test"
import { createApp } from "../app"

describe("order routes", () => {
  test("POST /api/orders/items rejects invalid offer_id with 400", async () => {
    const app = createApp()
    const res = await app.request("/api/orders/items", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ offer_id: "not-a-uuid", quantity: 1 }),
    })
    expect(res.status).toBe(400)
  })

  test("PATCH /api/orders/:id/contact rejects invalid order id with 400", async () => {
    const app = createApp()
    const res = await app.request("/api/orders/not-a-uuid/contact", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contact_email: "buyer@example.com",
        contact_phone: "0712345678",
      }),
    })
    expect(res.status).toBe(400)
  })

  test("POST /api/orders/:id/submit rejects invalid order id with 400", async () => {
    const app = createApp()
    const res = await app.request("/api/orders/not-a-uuid/submit", {
      method: "POST",
    })
    expect(res.status).toBe(400)
  })
})
