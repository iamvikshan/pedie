import { beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"
import {
  getOrderCallerKey,
  ownsOrder,
  type OrderCaller,
} from "@helpers/orderOwnership"

const USER_ID = "22222222-2222-4222-8222-222222222222"
const ORDER_ID = "11111111-1111-4111-8111-111111111111"
const SESSION_ID = "33333333-3333-4333-8333-333333333333"

let activeCaller: OrderCaller
let order: Record<string, unknown> | null
let capturedUpdate: Record<string, unknown> | null
const createPayPalOrder = mock(() =>
  Promise.resolve({
    id: "PAYPAL-123",
    status: "CREATED",
    links: [{ rel: "approve", href: "https://paypal.test/approve" }],
  }),
)

beforeAll(async () => {
  await mock.module("@/lib/data/orders", () => ({
    getOrderById: mock(() => Promise.resolve(order)),
  }))
  await mock.module("@helpers/orderOwnership.server", () => ({
    getOrderCallerKey,
    ownsOrder,
    resolveOrderCaller: mock(() => Promise.resolve(activeCaller)),
  }))
  await mock.module("@lib/payments/paypal", () => ({
    createPayPalOrder,
    getApprovalUrl: mock(() => "https://paypal.test/approve"),
    capturePayPalPayment: mock(),
    getPayPalOrderStatus: mock(() =>
      Promise.resolve({ id: "PAYPAL-123", status: "APPROVED" }),
    ),
  }))
  await mock.module("@lib/security/rateLimit", () => ({
    createRateLimiter: mock(() => ({
      limit: mock(() => Promise.resolve({ success: true })),
    })),
  }))
  await mock.module("@lib/supabase/admin", () => ({
    createAdminClient: mock(() => {
      const query = {
        update: mock((payload: Record<string, unknown>) => {
          capturedUpdate = payload
          return query
        }),
        eq: mock(() => Promise.resolve({ error: null })),
      }
      return { from: mock(() => query) }
    }),
  }))
})

const { POST } = await import("./route")

function makeRequest() {
  return new Request("http://localhost/api/payments/paypal/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ order_id: ORDER_ID }),
  })
}

beforeEach(() => {
  createPayPalOrder.mockClear()
  capturedUpdate = null
  activeCaller = { userId: USER_ID, sessionId: null }
  order = {
    id: ORDER_ID,
    user_id: USER_ID,
    sid: null,
    status: "payment_due",
    gateway_amount: 19.23,
  }
})

describe("POST /api/payments/paypal/create", () => {
  test("accepts a sid-owned order when the caller is also authenticated", async () => {
    activeCaller = { userId: USER_ID, sessionId: SESSION_ID }
    order = { ...order, user_id: null, sid: SESSION_ID }

    const response = await POST(makeRequest())

    expect(response.status).toBe(200)
    expect(createPayPalOrder).toHaveBeenCalledTimes(1)
    expect(capturedUpdate).toHaveProperty(
      "gateway_transaction_id",
      "PAYPAL-123",
    )
    expect(capturedUpdate).toHaveProperty("payment_method", "paypal")
  })

  test("rejects a caller whose user and sid both differ", async () => {
    order = {
      ...order,
      user_id: "99999999-9999-4999-8999-999999999999",
      sid: "88888888-8888-4888-8888-888888888888",
    }

    const response = await POST(makeRequest())

    expect(response.status).toBe(400)
    expect(createPayPalOrder).not.toHaveBeenCalled()
  })
})
