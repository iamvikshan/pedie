import { afterEach, describe, expect, test } from "bun:test"
import {
  capturePayPalPayment,
  createPayPalOrder,
  getApprovalUrl,
  verifyPayPalWebhookSignature,
  type PayPalOrder,
} from "./paypal"

const originalFetch = globalThis.fetch
const originalWebhookId = process.env.PAYPAL_WEBHOOK_ID
const originalClientSecret = process.env.PAYPAL_CLIENT_SECRET

afterEach(() => {
  globalThis.fetch = originalFetch
  process.env.PAYPAL_WEBHOOK_ID = originalWebhookId ?? ""
  process.env.PAYPAL_CLIENT_SECRET = originalClientSecret ?? ""
})

function getRequestUrl(input: string | URL | Request): string {
  if (typeof input === "string") return input
  if (input instanceof URL) return input.href
  return input.url
}

function mockFetch(
  fn: (input: string | URL | Request, init?: RequestInit) => Promise<Response>,
): typeof fetch {
  return Object.assign(fn, { preconnect: originalFetch.preconnect })
}

describe("getApprovalUrl", () => {
  test("extracts link with rel 'payer-action' from modern experience_context response", () => {
    const mockOrder: PayPalOrder = {
      id: "PAYPAL-123",
      status: "PAYER_ACTION_REQUIRED",
      links: [
        {
          href: "https://api.sandbox.paypal.com/v2/checkout/orders/PAYPAL-123",
          rel: "self",
          method: "GET",
        },
        {
          href: "https://www.sandbox.paypal.com/checkoutnow?token=PAYPAL-123",
          rel: "payer-action",
          method: "GET",
        },
      ],
    }
    expect(getApprovalUrl(mockOrder)).toBe(
      "https://www.sandbox.paypal.com/checkoutnow?token=PAYPAL-123",
    )
  })

  test("extracts link with rel 'approve' from legacy application_context response", () => {
    const mockOrder: PayPalOrder = {
      id: "PAYPAL-456",
      status: "CREATED",
      links: [
        {
          href: "https://www.sandbox.paypal.com/cgi-bin/webscr?cmd=_express-checkout&token=PAYPAL-456",
          rel: "approve",
          method: "GET",
        },
      ],
    }
    expect(getApprovalUrl(mockOrder)).toBe(
      "https://www.sandbox.paypal.com/cgi-bin/webscr?cmd=_express-checkout&token=PAYPAL-456",
    )
  })

  test("returns null when no approval link is present", () => {
    const mockOrder: PayPalOrder = {
      id: "PAYPAL-789",
      status: "CREATED",
      links: [],
    }
    expect(getApprovalUrl(mockOrder)).toBeNull()
  })
})

describe("verifyPayPalWebhookSignature", () => {
  const validHeaders = new Headers({
    "paypal-transmission-sig": "sig-123",
    "paypal-transmission-id": "tx-123",
    "paypal-transmission-time": "2026-12-04T00:00:00Z",
    "paypal-cert-url": "https://api.sandbox.paypal.com/v1/certs/CERT-1",
    "paypal-auth-algo": "SHA256withRSA",
  })

  test("throws when PAYPAL_WEBHOOK_ID is not configured", async () => {
    process.env.PAYPAL_WEBHOOK_ID = ""
    let called = false
    globalThis.fetch = mockFetch(() => {
      called = true
      return Promise.resolve(new Response("{}"))
    })

    const thrown = await verifyPayPalWebhookSignature(validHeaders, {
      id: "WH-1",
    }).then(
      () => null,
      (err: unknown) => err,
    )
    expect(thrown).toBeInstanceOf(Error)
    expect((thrown as Error).message).toBe("PAYPAL_WEBHOOK_ID not configured")
    expect(called).toBe(false)
  })

  test("returns false when any required PayPal signature header is missing", async () => {
    process.env.PAYPAL_WEBHOOK_ID = "WH-ID-1"
    const partialHeaders = new Headers({
      "paypal-transmission-sig": "sig-123",
    })
    let called = false
    globalThis.fetch = mockFetch(() => {
      called = true
      return Promise.resolve(new Response("{}"))
    })

    const result = await verifyPayPalWebhookSignature(partialHeaders, {
      id: "WH-1",
    })
    expect(result).toBe(false)
    expect(called).toBe(false)
  })

  test("posts verification payload and returns true on SUCCESS", async () => {
    process.env.PAYPAL_WEBHOOK_ID = "WH-ID-1"
    process.env.PAYPAL_CLIENT_SECRET = "secret-123"
    const calls: { url: string; body: string | undefined }[] = []

    globalThis.fetch = mockFetch((input, init) => {
      const url = getRequestUrl(input)
      const body = typeof init?.body === "string" ? init.body : undefined
      calls.push({ url, body })
      if (url.endsWith("/v1/oauth2/token")) {
        return Promise.resolve(
          new Response(JSON.stringify({ access_token: "tok-abc" }), {
            status: 200,
          }),
        )
      }
      return Promise.resolve(
        new Response(JSON.stringify({ verification_status: "SUCCESS" }), {
          status: 200,
        }),
      )
    })

    const event = { id: "WH-1", event_type: "PAYMENT.CAPTURE.COMPLETED" }
    const result = await verifyPayPalWebhookSignature(validHeaders, event)
    expect(result).toBe(true)
    expect(calls).toHaveLength(2)
    expect(calls[1]?.url).toContain(
      "/v1/notifications/verify-webhook-signature",
    )
    expect(JSON.parse(calls[1]?.body ?? "{}")).toEqual({
      auth_algo: "SHA256withRSA",
      cert_url: "https://api.sandbox.paypal.com/v1/certs/CERT-1",
      transmission_id: "tx-123",
      transmission_sig: "sig-123",
      transmission_time: "2026-12-04T00:00:00Z",
      webhook_id: "WH-ID-1",
      webhook_event: event,
    })
  })

  test("returns false when PayPal returns FAILURE", async () => {
    process.env.PAYPAL_WEBHOOK_ID = "WH-ID-1"
    process.env.PAYPAL_CLIENT_SECRET = "secret-123"

    globalThis.fetch = mockFetch(input => {
      const url = getRequestUrl(input)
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
    })

    const result = await verifyPayPalWebhookSignature(validHeaders, {
      id: "WH-1",
    })
    expect(result).toBe(false)
  })
})

describe("createPayPalOrder", () => {
  test("sends reference_id, custom_id, and invoice_id on purchase_units[0]", async () => {
    process.env.PAYPAL_CLIENT_SECRET = "secret-123"
    const calls: { url: string; body: string | undefined }[] = []

    globalThis.fetch = mockFetch((input, init) => {
      const url = getRequestUrl(input)
      const body = typeof init?.body === "string" ? init.body : undefined
      calls.push({ url, body })
      if (url.endsWith("/v1/oauth2/token")) {
        return Promise.resolve(
          new Response(JSON.stringify({ access_token: "tok-abc" }), {
            status: 200,
          }),
        )
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({ id: "PP-ORDER-1", status: "CREATED", links: [] }),
          { status: 200 },
        ),
      )
    })

    await createPayPalOrder({
      orderId: "ord-123",
      attemptId: "att-456",
      gatewayAmount: 35,
    })

    expect(calls).toHaveLength(2)
    const body = JSON.parse(calls[1]?.body ?? "{}") as {
      purchase_units?: Array<{
        reference_id?: string
        custom_id?: string
        invoice_id?: string
      }>
    }
    expect(body.purchase_units?.[0]?.reference_id).toBe("ord-123")
    expect(body.purchase_units?.[0]?.custom_id).toBe("ord-123")
    expect(body.purchase_units?.[0]?.invoice_id).toBe("att-456")
  })
})

describe("capturePayPalPayment", () => {
  test("requests Prefer: return=representation and returns capture details", async () => {
    process.env.PAYPAL_CLIENT_SECRET = "secret-123"
    const calls: { url: string; headers: HeadersInit | undefined }[] = []

    globalThis.fetch = mockFetch((input, init) => {
      const url = getRequestUrl(input)
      calls.push({ url, headers: init?.headers })
      if (url.endsWith("/v1/oauth2/token")) {
        return Promise.resolve(
          new Response(JSON.stringify({ access_token: "tok-abc" }), {
            status: 200,
          }),
        )
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            id: "PP-ORDER-1",
            status: "COMPLETED",
            purchase_units: [
              {
                reference_id: "ord-123",
                invoice_id: "att-456",
                payments: {
                  captures: [
                    {
                      id: "CAP-1",
                      status: "COMPLETED",
                      amount: { currency_code: "USD", value: "35.00" },
                    },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        ),
      )
    })

    const result = await capturePayPalPayment("PP-ORDER-1")
    expect(calls).toHaveLength(2)
    const captureHeaders = new Headers(calls[1]?.headers)
    expect(captureHeaders.get("Prefer")).toBe("return=representation")
    expect(result.purchase_units[0]?.invoice_id).toBe("att-456")
    expect(result.purchase_units[0]?.payments.captures[0]?.amount.value).toBe(
      "35.00",
    )
  })
})
