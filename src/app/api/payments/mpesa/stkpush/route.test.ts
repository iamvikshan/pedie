import { beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"
import {
  getOrderCallerKey,
  ownsOrder,
  type OrderCaller,
} from "@helpers/orderOwnership"

const USER_ID = "22222222-2222-4222-8222-222222222222"
const ORDER_ID = "11111111-1111-4111-8111-111111111111"
const SESSION_ID = "33333333-3333-4333-8333-333333333333"

// Force the real rate limiter into its no-op (allow-all) path so the
// mocked createRateLimiter import is not required for determinism.
process.env.UPSTASH_REDIS_REST_URL = undefined as unknown as string
process.env.UPSTASH_REDIS_REST_TOKEN = undefined as unknown as string

let capturedUpdate: Record<string, unknown> | null = null
let stkPushArgs: { phone: string; amount: number; orderId: string } | null =
  null
let orderRow: Record<string, unknown> | null
let activeCaller: OrderCaller

const baseRow = (overrides: Record<string, unknown> = {}) => ({
  id: ORDER_ID,
  user_id: USER_ID,
  sid: null,
  order_number: null,
  contact_email: "buyer@example.com",
  contact_phone: "254712345678",
  billing_address: null,
  shipping_address: null,
  discount_id: null,
  discount_code: null,
  currency: "KES",
  subtotal_amount: 2500,
  discount_amount: 0,
  shipping_amount: 0,
  amount_due_now: 2500,
  balance_due: 0,
  bag_type: "standard",
  total_amount: 2500,
  status: "payment_due",
  payment_method: "mpesa",
  gateway_transaction_id: null,
  payment_metadata: null,
  kes_usd_rate: 130.0,
  gateway_amount: 19.23,
  gateway_currency: "USD",
  created_at: "2026-07-12T00:00:00Z",
  updated_at: "2026-07-12T00:00:00Z",
  ...overrides,
})

const chain = () => {
  const c: Record<string, unknown> = {}
  for (const m of ["select", "eq", "single", "limit", "order"]) {
    c[m] = mock(() => c)
  }
  return c
}

const initiateSTKPush = mock(
  (args: { phone: string; amount: number; orderId: string }) => {
    stkPushArgs = args
    return Promise.resolve({
      MerchantRequestID: "m",
      CheckoutRequestID: "cr-123",
      ResponseCode: "0",
      ResponseDescription: "ok",
      CustomerMessage: "ok",
    })
  },
)

beforeAll(async () => {
  await mock.module("@lib/supabase/admin", () => ({
    createAdminClient: mock(() => {
      const q = chain()
      q.single = mock(() =>
        Promise.resolve({
          data: orderRow ? baseRow(orderRow) : null,
          error: orderRow ? null : { message: "not found" },
        }),
      )
      q.update = mock((payload: Record<string, unknown>) => {
        capturedUpdate = payload
        return q
      })
      return { from: mock(() => q) }
    }),
  }))

  await mock.module("@lib/payments/mpesa", () => ({
    initiateSTKPush,
    formatPhoneForDaraja: mock((p: string) => p),
    getOAuthToken: mock(),
    generatePassword: mock(),
    getTimestamp: mock(),
    parseCallback: mock(),
    querySTKStatus: mock(),
  }))

  await mock.module("@lib/security/rateLimit", () => ({
    createRateLimiter: mock(() => ({
      limit: mock(() => Promise.resolve({ success: true })),
    })),
  }))

  await mock.module("@helpers/orderOwnership.server", () => ({
    getOrderCallerKey,
    ownsOrder,
    resolveOrderCaller: mock(() => Promise.resolve(activeCaller)),
  }))
})

const { POST } = await import("./route")

function makeRequest(body: unknown) {
  return new Request("http://localhost/api/payments/mpesa/stkpush", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  })
}

beforeEach(() => {
  capturedUpdate = null
  stkPushArgs = null
  activeCaller = { userId: USER_ID, sessionId: null }
  orderRow = {
    user_id: USER_ID,
    status: "payment_due",
    amount_due_now: 2500,
  }
})

describe("POST /api/payments/mpesa/stkpush", () => {
  test("rejects a missing order for the caller (ownership bypass fix)", async () => {
    orderRow = { user_id: "99999999-9999-4999-8999-999999999999" }
    const res = await POST(
      makeRequest({ phone: "254712345678", order_id: ORDER_ID }),
    )
    expect(res.status).toBe(403)
    expect(initiateSTKPush).not.toHaveBeenCalled()
  })

  test("accepts a sid-owned order when the caller is also authenticated", async () => {
    activeCaller = { userId: USER_ID, sessionId: SESSION_ID }
    orderRow = { user_id: null, sid: SESSION_ID }

    const res = await POST(
      makeRequest({ phone: "254712345678", order_id: ORDER_ID }),
    )

    expect(res.status).toBe(200)
    expect(initiateSTKPush).toHaveBeenCalledTimes(1)
  })

  test("rejects when order is not in payment_due state", async () => {
    orderRow = { status: "processing" }
    const res = await POST(
      makeRequest({ phone: "254712345678", order_id: ORDER_ID }),
    )
    expect(res.status).toBe(409)
  })

  test("derives amount from amount_due_now, ignoring client-supplied amount", async () => {
    const res = await POST(
      makeRequest({ phone: "254712345678", amount: 99999, order_id: ORDER_ID }),
    )
    expect(res.status).toBe(200)
    expect(stkPushArgs?.amount).toBe(2500)
  })

  test("does not write payment_metadata on the STK push path (trigger safety)", async () => {
    const res = await POST(
      makeRequest({ phone: "254712345678", order_id: ORDER_ID }),
    )
    expect(res.status).toBe(200)
    expect(capturedUpdate).not.toBeNull()
    expect(capturedUpdate).toHaveProperty("gateway_transaction_id", "cr-123")
    expect(capturedUpdate).toHaveProperty("payment_method", "mpesa")
    expect(capturedUpdate).not.toHaveProperty("payment_metadata")
  })
})
