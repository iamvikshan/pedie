import { beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"
import {
  getOrderCallerKey,
  ownsOrder,
  type OrderCaller,
} from "@lib/order-ownership"

const USER_ID = "22222222-2222-4222-8222-222222222222"
const ORDER_ID = "11111111-1111-4111-8111-111111111111"
const SESSION_ID = "33333333-3333-4333-8333-333333333333"
const PAYPAL_ORDER_ID = "PAYPAL-123"

let activeCaller: OrderCaller
let order: Record<string, unknown> | null
const getPayPalOrderStatus = mock(() =>
  Promise.resolve({ id: PAYPAL_ORDER_ID, status: "APPROVED" }),
)

beforeAll(async () => {
  await mock.module("@/lib/data/orders", () => ({
    getOrderById: mock(() => Promise.resolve(order)),
  }))
  await mock.module("@lib/order-ownership.server", () => ({
    getOrderCallerKey,
    ownsOrder,
    resolveOrderCaller: mock(() => Promise.resolve(activeCaller)),
  }))
  await mock.module("@lib/payments/paypal", () => ({
    getPayPalOrderStatus,
    capturePayPalPayment: mock(),
    createPayPalOrder: mock(),
    getApprovalUrl: mock(),
  }))
})

const { GET } = await import("./route")

function makeRequest() {
  return new Request(
    `http://localhost/api/payments/paypal/status?paypalOrderId=${PAYPAL_ORDER_ID}&orderId=${ORDER_ID}`,
  )
}

beforeEach(() => {
  getPayPalOrderStatus.mockClear()
  activeCaller = { userId: USER_ID, sessionId: null }
  order = {
    id: ORDER_ID,
    user_id: USER_ID,
    sid: null,
    gateway_transaction_id: PAYPAL_ORDER_ID,
  }
})

describe("GET /api/payments/paypal/status", () => {
  test("accepts a sid-owned order when the caller is also authenticated", async () => {
    activeCaller = { userId: USER_ID, sessionId: SESSION_ID }
    order = { ...order, user_id: null, sid: SESSION_ID }

    const response = await GET(makeRequest())

    expect(response.status).toBe(200)
    expect(getPayPalOrderStatus).toHaveBeenCalledWith(PAYPAL_ORDER_ID)
  })

  test("rejects status checks for a different owner", async () => {
    order = {
      ...order,
      user_id: "99999999-9999-4999-8999-999999999999",
      sid: "88888888-8888-4888-8888-888888888888",
    }

    const response = await GET(makeRequest())

    expect(response.status).toBe(404)
    expect(getPayPalOrderStatus).not.toHaveBeenCalled()
  })
})
