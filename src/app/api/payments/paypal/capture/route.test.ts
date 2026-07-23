import { beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"
import {
  getOrderCallerKey,
  ownsOrder,
  type OrderCaller,
} from "@lib/order-ownership"

const USER_ID = "22222222-2222-4222-8222-222222222222"
const ORDER_ID = "11111111-1111-4111-8111-111111111111"
const SESSION_ID = "33333333-3333-4333-8333-333333333333"

let activeCaller: OrderCaller
let order: Record<string, unknown> | null
let capturedUpdate: Record<string, unknown> | null
const capturePayPalPayment = mock(() =>
  Promise.resolve({
    status: "COMPLETED",
    purchase_units: [
      {
        payments: {
          captures: [{ id: "CAPTURE-123", amount: { value: "19.23" } }],
        },
      },
    ],
  }),
)
const sendOrderPaymentConfirmation = mock(() => Promise.resolve())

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
    capturePayPalPayment,
    createPayPalOrder: mock(),
    getApprovalUrl: mock(),
    getPayPalOrderStatus: mock(() =>
      Promise.resolve({ id: "PAYPAL-123", status: "APPROVED" }),
    ),
  }))
  await mock.module("@lib/email/payment-confirmation", () => ({
    sendOrderPaymentConfirmation,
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
  return new Request("http://localhost/api/payments/paypal/capture", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      paypal_order_id: "PAYPAL-123",
      order_id: ORDER_ID,
    }),
  })
}

beforeEach(() => {
  capturePayPalPayment.mockClear()
  sendOrderPaymentConfirmation.mockClear()
  capturedUpdate = null
  activeCaller = { userId: USER_ID, sessionId: null }
  order = {
    id: ORDER_ID,
    user_id: USER_ID,
    sid: null,
    contact_email: "buyer@example.com",
    status: "payment_due",
    amount_due_now: 2500,
    gateway_amount: 19.23,
  }
})

describe("POST /api/payments/paypal/capture", () => {
  test("rejects capture when neither caller identity owns the order", async () => {
    order = {
      ...order,
      user_id: "99999999-9999-4999-8999-999999999999",
      sid: "88888888-8888-4888-8888-888888888888",
    }

    const response = await POST(makeRequest())

    expect(response.status).toBe(404)
    expect(capturePayPalPayment).not.toHaveBeenCalled()
  })

  test("captures a sid-owned order even when the caller is also authenticated", async () => {
    activeCaller = { userId: USER_ID, sessionId: SESSION_ID }
    order = { ...order, user_id: null, sid: SESSION_ID }

    const response = await POST(makeRequest())

    expect(response.status).toBe(200)
    expect(capturePayPalPayment).toHaveBeenCalledTimes(1)
    expect(capturedUpdate).toHaveProperty("payment_method", "paypal")
    expect(sendOrderPaymentConfirmation).toHaveBeenCalledTimes(1)
  })
})
