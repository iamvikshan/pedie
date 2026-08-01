import { beforeAll, beforeEach, describe, expect, mock, test } from "bun:test"
import {
  getOrderCallerKey,
  ownsOrder,
  type OrderCaller,
} from "@/lib/helpers/orderOwnership"

const USER_ID = "22222222-2222-4222-8222-222222222222"
const SESSION_ID = "33333333-3333-4333-8333-333333333333"
const CHECKOUT_ID = "ws_CO_123"

let activeCaller: OrderCaller
let order: Record<string, unknown> | null
const querySTKStatus = mock(() =>
  Promise.resolve({ ResultCode: "0", ResultDesc: "Complete" }),
)

beforeAll(async () => {
  await mock.module("@/lib/data/orders", () => ({
    getOrderByPaymentRef: mock(() => Promise.resolve(order)),
  }))
  await mock.module("@helpers/orderOwnership.server", () => ({
    getOrderCallerKey,
    ownsOrder,
    resolveOrderCaller: mock(() => Promise.resolve(activeCaller)),
  }))
  await mock.module("@lib/payments/mpesa", () => ({
    querySTKStatus,
    initiateSTKPush: mock(),
    formatPhoneForDaraja: mock((phone: string) => phone),
    getOAuthToken: mock(),
    generatePassword: mock(),
    getTimestamp: mock(),
    parseCallback: mock(),
  }))
  await mock.module("@lib/supabase/admin", () => ({
    createAdminClient: mock(() => ({ from: mock() })),
  }))
})

const { GET } = await import("./route")

function makeRequest() {
  return new Request(
    `http://localhost/api/payments/mpesa/status?checkoutRequestId=${CHECKOUT_ID}`,
  )
}

beforeEach(() => {
  querySTKStatus.mockClear()
  activeCaller = { userId: USER_ID, sessionId: null }
  order = {
    id: "11111111-1111-4111-8111-111111111111",
    user_id: USER_ID,
    sid: null,
    status: "processing",
    gateway_transaction_id: "MPESA-RECEIPT",
  }
})

describe("GET /api/payments/mpesa/status", () => {
  test("accepts a sid-owned order when the caller is also authenticated", async () => {
    activeCaller = { userId: USER_ID, sessionId: SESSION_ID }
    order = { ...order, user_id: null, sid: SESSION_ID }

    const response = await GET(makeRequest())

    expect(response.status).toBe(200)
    expect(querySTKStatus).toHaveBeenCalledWith(CHECKOUT_ID)
  })

  test("rejects status checks for a different owner", async () => {
    order = {
      ...order,
      user_id: "99999999-9999-4999-8999-999999999999",
      sid: "88888888-8888-4888-8888-888888888888",
    }

    const response = await GET(makeRequest())

    expect(response.status).toBe(404)
    expect(querySTKStatus).not.toHaveBeenCalled()
  })
})
