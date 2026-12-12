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

  test("POST /api/webhooks/paypal verifies signature, preserves rawPayload, and settles via RPC", async () => {
    process.env.PAYPAL_WEBHOOK_ID = "WH-ID-1"
    process.env.PAYPAL_CLIENT_SECRET = "secret-123"
    const orderId = "11111111-1111-4111-8111-111111111111"
    const capturedRpcBodies: Record<string, unknown>[] = []

    globalThis.fetch = Object.assign(
      (input: string | URL | Request, init?: RequestInit) => {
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
        if (url.endsWith("/v1/notifications/verify-webhook-signature")) {
          const verification: unknown = JSON.parse(
            typeof init?.body === "string" ? init.body : "{}",
          )
          expect(
            (verification as { webhook_event: unknown }).webhook_event,
          ).toEqual(webhookBody)
          return Promise.resolve(
            new Response(JSON.stringify({ verification_status: "SUCCESS" }), {
              status: 200,
            }),
          )
        }
        if (url.includes("/rest/v1/orders")) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                id: orderId,
                user_id: null,
                sid: "sid-1",
                order_number: "PED-001",
                contact_email: "buyer@example.com",
                status: "payment_due",
                created_at: "2026-12-04T00:00:00Z",
                subtotal_amount: 1000,
                shipping_amount: 0,
                total_amount: 1000,
                amount_due_now: 1000,
                balance_due: 0,
                shipping_address: null,
                gateway_amount: 10,
                gateway_currency: "USD",
                settled_attempt_id: null,
              }),
              {
                status: 200,
                headers: {
                  "Content-Type": "application/vnd.pgrst.object+json",
                },
              },
            ),
          )
        }
        if (url.includes("/rest/v1/payment_attempts")) {
          return Promise.resolve(
            new Response(JSON.stringify(null), {
              status: 200,
              headers: { "Content-Type": "application/vnd.pgrst.object+json" },
            }),
          )
        }
        if (url.includes("/rest/v1/rpc/settle_payment_attempt")) {
          capturedRpcBodies.push(
            JSON.parse(
              typeof init?.body === "string" ? init.body : "{}",
            ) as Record<string, unknown>,
          )
          return Promise.resolve(
            new Response(
              JSON.stringify([
                {
                  settled_order_id: orderId,
                  settled_attempt_id: "22222222-2222-4222-8222-222222222222",
                  outcome: "settled",
                  order_status: "processing",
                },
              ]),
              { status: 200 },
            ),
          )
        }
        return Promise.resolve(new Response("{}", { status: 404 }))
      },
      { preconnect: originalFetch.preconnect },
    )

    const webhookBody = {
      id: "WH-VALID-1",
      event_type: "PAYMENT.CAPTURE.COMPLETED",
      extra_field: "preserved-raw-payload",
      resource: {
        id: "CAP-VALID-1",
        amount: { currency_code: "USD", value: "10.00" },
        supplementary_data: {
          related_ids: { order_id: "PP-ORDER-VALID-1" },
        },
        purchase_units: [{ reference_id: orderId }],
      },
    }

    const app = createApp()
    const res = await app.request("/api/webhooks/paypal", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "paypal-transmission-sig": "valid-sig",
        "paypal-transmission-id": "tx-123",
        "paypal-transmission-time": "2026-12-04T00:00:00Z",
        "paypal-cert-url": "https://api.sandbox.paypal.com/v1/certs/CERT-1",
        "paypal-auth-algo": "SHA256withRSA",
      },
      body: JSON.stringify(webhookBody),
    })

    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ received: true })
    expect(capturedRpcBodies[0]?.p_order_id).toBe(orderId)
    expect(capturedRpcBodies[0]?.p_gateway_tx_id).toBe("PP-ORDER-VALID-1")
    expect(capturedRpcBodies[0]?.p_raw_payload).toEqual(webhookBody)
  })

  test("POST /api/webhooks/paypal returns 502 when PayPal verification fails with non-2xx or invalid status", async () => {
    process.env.PAYPAL_WEBHOOK_ID = "WH-ID-1"
    process.env.PAYPAL_CLIENT_SECRET = "secret-123"
    let verifyCalls = 0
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
        if (url.endsWith("/v1/notifications/verify-webhook-signature")) {
          verifyCalls += 1
          return Promise.resolve(new Response("rate limited", { status: 429 }))
        }
        return Promise.resolve(new Response("unexpected", { status: 404 }))
      },
      { preconnect: originalFetch.preconnect },
    )

    const app = createApp()
    const res = await app.request("/api/webhooks/paypal", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "paypal-transmission-sig": "sig-123",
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
    expect(res.status).toBe(502)
    expect(verifyCalls).toBe(1)
  })

  test("POST /api/webhooks/paypal returns 502 on HTTP 200 with unknown or missing verification_status", async () => {
    process.env.PAYPAL_WEBHOOK_ID = "WH-ID-1"
    process.env.PAYPAL_CLIENT_SECRET = "secret-123"
    for (const body of [{ verification_status: "PENDING" }, {}]) {
      let verifyCalls = 0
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
          if (url.endsWith("/v1/notifications/verify-webhook-signature")) {
            verifyCalls += 1
            return Promise.resolve(
              new Response(JSON.stringify(body), { status: 200 }),
            )
          }
          return Promise.resolve(new Response("unexpected", { status: 404 }))
        },
        { preconnect: originalFetch.preconnect },
      )

      const app = createApp()
      const res = await app.request("/api/webhooks/paypal", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "paypal-transmission-sig": "sig-123",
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
      expect(res.status).toBe(502)
      expect(verifyCalls).toBe(1)
    }
  })

  test("POST /api/webhooks/paypal returns 502 on malformed verification JSON, network failure, or OAuth failure", async () => {
    process.env.PAYPAL_WEBHOOK_ID = "WH-ID-1"
    process.env.PAYPAL_CLIENT_SECRET = "secret-123"

    const modes = ["bad-json", "network-error", "oauth-fail"] as const
    for (const mode of modes) {
      globalThis.fetch = Object.assign(
        (input: string | URL | Request) => {
          const url =
            typeof input === "string"
              ? input
              : input instanceof URL
                ? input.href
                : input.url
          if (url.endsWith("/v1/oauth2/token")) {
            if (mode === "oauth-fail") {
              return Promise.resolve(
                new Response("oauth down", { status: 500 }),
              )
            }
            return Promise.resolve(
              new Response(JSON.stringify({ access_token: "tok-abc" }), {
                status: 200,
              }),
            )
          }
          if (mode === "bad-json") {
            return Promise.resolve(new Response("not-json", { status: 200 }))
          }
          return Promise.reject(new Error("verification timeout"))
        },
        { preconnect: originalFetch.preconnect },
      )

      const app = createApp()
      const res = await app.request("/api/webhooks/paypal", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "paypal-transmission-sig": "sig-123",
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
      expect(res.status).toBe(502)
    }
  })

  test("POST /api/webhooks/paypal returns 200 for verified non-capture events and 401 on FAILURE", async () => {
    process.env.PAYPAL_WEBHOOK_ID = "WH-ID-1"
    process.env.PAYPAL_CLIENT_SECRET = "secret-123"
    for (const [verificationStatus, expectedStatus] of [
      ["SUCCESS", 200],
      ["FAILURE", 401],
    ] as const) {
      let verifyCalls = 0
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
          if (url.endsWith("/v1/notifications/verify-webhook-signature")) {
            verifyCalls += 1
            return Promise.resolve(
              new Response(
                JSON.stringify({ verification_status: verificationStatus }),
                { status: 200 },
              ),
            )
          }
          return Promise.resolve(new Response("unexpected", { status: 404 }))
        },
        { preconnect: originalFetch.preconnect },
      )

      const app = createApp()
      const res = await app.request("/api/webhooks/paypal", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "paypal-transmission-sig": "sig-123",
          "paypal-transmission-id": "tx-123",
          "paypal-transmission-time": "2026-12-04T00:00:00Z",
          "paypal-cert-url": "https://api.sandbox.paypal.com/v1/certs/CERT-1",
          "paypal-auth-algo": "SHA256withRSA",
        },
        body: JSON.stringify({
          id: "WH-NON-CAP",
          event_type: "CHECKOUT.ORDER.APPROVED",
          resource: {},
        }),
      })
      expect(res.status).toBe(expectedStatus)
      expect(verifyCalls).toBe(1)
      if (expectedStatus === 200) {
        expect(await res.json()).toEqual({ received: true })
      }
    }
  })
})
