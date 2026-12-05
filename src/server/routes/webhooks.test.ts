import { afterEach, describe, expect, test } from "bun:test"
import { createApp } from "../app"

const originalFetch = globalThis.fetch
const originalWebhookId = process.env.PAYPAL_WEBHOOK_ID
const originalClientSecret = process.env.PAYPAL_CLIENT_SECRET

afterEach(() => {
  globalThis.fetch = originalFetch
  process.env.PAYPAL_WEBHOOK_ID = originalWebhookId ?? ""
  process.env.PAYPAL_CLIENT_SECRET = originalClientSecret ?? ""
})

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

  test("POST /api/webhooks/paypal rejects missing PayPal signature headers with 401", async () => {
    process.env.PAYPAL_WEBHOOK_ID = "WH-ID-1"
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

  test("POST /api/webhooks/paypal rejects invalid PayPal signature verification with 401", async () => {
    process.env.PAYPAL_WEBHOOK_ID = "WH-ID-1"
    process.env.PAYPAL_CLIENT_SECRET = "secret-123"
    globalThis.fetch = Object.assign(
      (input: string | URL | Request) => {
        const url =
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.href
              : input.url
        if (url.endsWith("/v1/oauth2/token")) {
          return Promise.resolve(
            new Response(JSON.stringify({ access_token: "tok-abc" }), {
              status: 200,
            }),
          )
        }
        return Promise.resolve(
          new Response(JSON.stringify({ verification_status: "FAILURE" }), {
            status: 200,
          }),
        )
      },
      { preconnect: originalFetch.preconnect },
    )

    const app = createApp()
    const res = await app.request("/api/webhooks/paypal", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "paypal-transmission-sig": "bad-sig",
        "paypal-transmission-id": "tx-123",
        "paypal-transmission-time": "2026-12-04T00:00:00Z",
        "paypal-cert-url": "https://api.sandbox.paypal.com/v1/certs/CERT-1",
        "paypal-auth-algo": "SHA256withRSA",
      },
      body: JSON.stringify({
        id: "WH-123",
        event_type: "PAYMENT.CAPTURE.COMPLETED",
        resource: {},
      }),
    })
    expect(res.status).toBe(401)
  })
})
