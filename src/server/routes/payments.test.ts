import { describe, expect, spyOn, test } from "bun:test"
import { parseCallback } from "@lib/payments/mpesa"
import { createApp } from "../app"
import * as paymentsService from "../services/payments"

describe("payment routes", () => {
  test("POST /api/payments/paypal/create rejects missing order_id with 400", async () => {
    const app = createApp()
    const res = await app.request("/api/payments/paypal/create", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    })
    expect(res.status).toBe(400)
  })

  test("POST /api/payments/paypal/capture rejects missing fields with 400", async () => {
    const app = createApp()
    const res = await app.request("/api/payments/paypal/capture", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ order_id: "only-one" }),
    })
    expect(res.status).toBe(400)
  })

  test("GET /api/payments/paypal/capture redirects when params are missing", async () => {
    const app = createApp()
    const res = await app.request("/api/payments/paypal/capture")
    expect(res.status).toBe(302)
    expect(res.headers.get("location")).toContain(
      "/checkout?error=missing_params",
    )
  })

  test("POST /api/payments/mpesa/stkpush rejects missing phone with 400", async () => {
    const app = createApp()
    const res = await app.request("/api/payments/mpesa/stkpush", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        order_id: "11111111-1111-4111-8111-111111111111",
      }),
    })
    expect(res.status).toBe(400)
  })

  test("GET /api/payments/mpesa/status rejects missing checkoutRequestId with 400", async () => {
    const app = createApp()
    const res = await app.request("/api/payments/mpesa/status")
    expect(res.status).toBe(400)
  })

  test("POST /api/payments/mpesa/callback is CSRF-exempt and returns 200", async () => {
    const app = createApp()
    const req = new Request("https://pedie.ke/api/payments/mpesa/callback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ invalid: true }),
    })
    req.headers.get = (name: string) => {
      const key = name.toLowerCase()
      if (key === "origin") return "https://evil.example"
      if (key === "host") return "pedie.ke"
      if (key === "content-type") return "application/json"
      return null
    }
    const res = await app.fetch(req)
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ ResultCode: 0, ResultDesc: "Accepted" })
  })

  test("POST /api/payments/mpesa/callback acknowledges malformed nested stkCallback shapes with 200 without invoking handler, and forwards valid integer ResultCode", async () => {
    const callbackSpy = spyOn(
      paymentsService,
      "handleMpesaCallback",
    ).mockResolvedValue({ ResultCode: 0, ResultDesc: "Accepted" })
    try {
      const app = createApp()
      for (const payload of [
        ...[undefined, 47, "  "].map(CheckoutRequestID => ({
          Body: { stkCallback: { ResultCode: 0, CheckoutRequestID } },
        })),
        { Body: { stkCallback: null } },
        { Body: { stkCallback: { CheckoutRequestID: "ws_1" } } },
        {
          Body: { stkCallback: { ResultCode: "0", CheckoutRequestID: "ws_1" } },
        },
        {
          Body: { stkCallback: { ResultCode: 1.5, CheckoutRequestID: "ws_1" } },
        },
        {
          Body: {
            stkCallback: { ResultCode: null, CheckoutRequestID: "ws_1" },
          },
        },
        {
          Body: {
            stkCallback: {
              ResultCode: 0,
              CheckoutRequestID: "ws_1",
              CallbackMetadata: "bad",
            },
          },
        },
        {
          Body: {
            stkCallback: {
              ResultCode: 0,
              CheckoutRequestID: "ws_1",
              CallbackMetadata: { Item: [null] },
            },
          },
        },
        {
          Body: {
            stkCallback: {
              ResultCode: 0,
              CheckoutRequestID: "ws_1",
              CallbackMetadata: { Item: [{ Name: 123, Value: "x" }] },
            },
          },
        },
      ]) {
        const res = await app.request("/api/payments/mpesa/callback", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        })
        expect(res.status).toBe(200)
        expect(await res.json()).toEqual({
          ResultCode: 0,
          ResultDesc: "Accepted",
        })
      }
      expect(callbackSpy).not.toHaveBeenCalled()

      const validPayload = {
        Body: {
          stkCallback: {
            ResultCode: 1032,
            CheckoutRequestID: "ws_valid_1",
          },
        },
      }
      const validRes = await app.request("/api/payments/mpesa/callback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validPayload),
      })
      expect(validRes.status).toBe(200)
      expect(await validRes.json()).toEqual({
        ResultCode: 0,
        ResultDesc: "Accepted",
      })
      expect(callbackSpy).toHaveBeenCalledTimes(1)
    } finally {
      callbackSpy.mockRestore()
    }
  })

  test("parseCallback treats non-scalar Amount.Value as undefined instead of throwing", () => {
    for (const badValue of [{ bad: 1 }, true] as unknown[]) {
      const parsed = parseCallback({
        Body: {
          stkCallback: {
            MerchantRequestID: "mr-1",
            CheckoutRequestID: "ws_1",
            ResultCode: 0,
            ResultDesc: "Success",
            CallbackMetadata: {
              Item: [
                {
                  Name: "Amount",
                  Value: badValue as string | number,
                },
              ],
            },
          },
        },
      })
      expect(parsed.amount).toBeUndefined()
    }
  })
})
