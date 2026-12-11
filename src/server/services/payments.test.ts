import { describe, expect, spyOn, test } from "bun:test"
import { parseCallback, type STKCallback } from "@lib/payments/mpesa"
import { createAdminClient } from "@lib/supabase/admin"
import {
  Effect,
  Layer,
  RateLimitError,
  RateLimiterService,
  SupabaseAdmin,
} from "@lib/effect"
import type {
  PublicOrdersRow,
  PublicPaymentAttemptsRow,
} from "@schemas/supazod"
import {
  capturePayPalApiEffect,
  checkCaptureBinding,
  createPayPalCheckoutEffect,
  getCallbackClientIp,
  getMpesaStatusEffect,
  handleMpesaCallback,
  handlePaypalWebhookEffect,
  lookupMpesaOrderForCallback,
  initiateMpesaStkEffect,
  type PaymentAttemptInit,
} from "./payments"

const ORDER_ID = "11111111-1111-4111-8111-111111111111"
const USER_ID = "22222222-2222-4222-8222-222222222222"
const OTHER_USER_ID = "33333333-3333-4333-8333-333333333333"
const ATTEMPT_ID = "44444444-4444-4444-8444-444444444444"
const SID = "guest-session-123"

type OrderWithPaymentSummary = PublicOrdersRow & {
  items: []
  payment_method: PublicPaymentAttemptsRow["method"] | null
  settled_gateway_tx_id: string | null
  settled_receipt_number?: string | null
  gateway_transaction_id: string | null
}

function makeOrderRow(
  overrides: Partial<OrderWithPaymentSummary> = {},
): OrderWithPaymentSummary {
  return {
    amount_due_now: 4500,
    bag_type: "standard",
    balance_due: 0,
    billing_address: null,
    contact_email: "buyer@example.com",
    contact_phone: "254712345678",
    created_at: "2026-01-01T00:00:00.000Z",
    currency: "KES",
    discount_amount: 0,
    discount_code: null,
    discount_id: null,
    discount_restored_at: null,
    expires_at: null,
    stock_restored_at: null,
    gateway_amount: 35,
    gateway_currency: "USD",
    settled_gateway_tx_id: null,
    gateway_transaction_id: null,
    id: ORDER_ID,
    items: [],
    kes_usd_rate: 130,
    order_number: "ORD-1001",
    payment_method: null,
    settled_attempt_id: null,
    shipping_address: null,
    shipping_amount: 0,
    sid: SID,
    status: "payment_due",
    subtotal_amount: 4500,
    total_amount: 4500,
    updated_at: "2026-01-01T00:00:00.000Z",
    user_id: null,
    ...overrides,
  }
}

const allowRateLimit = { limit: () => Promise.resolve({ success: true }) }

describe("PayPal capture transaction binding", () => {
  test("rejects capture when reference_id does not match order id", () => {
    const order = {
      id: "ord_123",
      gateway_transaction_id: "PAYPAL-ORDER-123",
    }
    const result = {
      purchase_units: [{ reference_id: "ord_DIFFERENT" }],
    }
    const check = checkCaptureBinding(order, result, "PAYPAL-ORDER-123")
    expect(check).not.toBeNull()
    if (check && !check.ok) {
      expect(check.error).toBe("reference_mismatch")
    }
  })

  test("rejects capture when gateway_transaction_id does not match", () => {
    const order = {
      id: "ord_123",
      gateway_transaction_id: "PAYPAL-ORDER-123",
    }
    const result = {
      purchase_units: [{ reference_id: "ord_123" }],
    }
    const check = checkCaptureBinding(order, result, "PAYPAL-ORDER-999")
    expect(check).not.toBeNull()
    if (check && !check.ok) {
      expect(check.error).toBe("transaction_mismatch")
    }
  })

  test("accepts capture when reference_id and gateway_transaction_id match", () => {
    const order = {
      id: "ord_123",
      gateway_transaction_id: "PAYPAL-ORDER-123",
    }
    const result = {
      purchase_units: [{ reference_id: "ord_123" }],
    }
    const check = checkCaptureBinding(order, result, "PAYPAL-ORDER-123")
    expect(check).toBeNull()
  })

  test("accepts superseded attempt A by attempt gateway_tx_id or invoice_id when order.gateway_transaction_id points to attempt B", () => {
    const order = {
      id: "ord_123",
      gateway_transaction_id: "PAYPAL-ORDER-B",
    }
    const attempts = [
      { id: "att-a", gateway_tx_id: "PAYPAL-ORDER-A" },
      { id: "att-b", gateway_tx_id: "PAYPAL-ORDER-B" },
    ]
    expect(
      checkCaptureBinding(
        order,
        { purchase_units: [{ reference_id: "ord_123" }] },
        "PAYPAL-ORDER-A",
        attempts,
      ),
    ).toBeNull()

    const unreferencedAttempts = [
      { id: "att-a", gateway_tx_id: null },
      { id: "att-b", gateway_tx_id: "PAYPAL-ORDER-B" },
    ]
    expect(
      checkCaptureBinding(
        order,
        {
          purchase_units: [{ reference_id: "ord_123", invoice_id: "att-a" }],
        },
        "PAYPAL-ORDER-A",
        unreferencedAttempts,
      ),
    ).toBeNull()
  })

  test("captures superseded attempt A via capturePayPalApiEffect before attempt B settles", async () => {
    const settledInputs: Array<{
      gatewayTxId: string
      orderId: string
      collectedAmount: number | undefined
    }> = []
    const err = await Effect.runPromise(
      Effect.flip(
        capturePayPalApiEffect("PAYPAL-ORDER-A", ORDER_ID, {
          resolveOrderCaller: () =>
            Promise.resolve({ userId: USER_ID, sessionId: SID }),
          getOrderById: () =>
            Promise.resolve(
              makeOrderRow({
                user_id: USER_ID,
                gateway_amount: 35,
                gateway_transaction_id: "PAYPAL-ORDER-B",
              }),
            ),
          capturePayPalPayment: () =>
            Promise.resolve({
              id: "PAYPAL-ORDER-A",
              status: "COMPLETED",
              purchase_units: [
                {
                  reference_id: ORDER_ID,
                  invoice_id: "att-a",
                  payments: {
                    captures: [
                      {
                        id: "CAP-A",
                        status: "COMPLETED",
                        amount: { currency_code: "USD", value: "35.00" },
                      },
                    ],
                  },
                },
              ],
            }),
          fetchPayPalAttempts: () =>
            Promise.resolve([
              { id: "att-a", gateway_tx_id: null },
              { id: "att-b", gateway_tx_id: "PAYPAL-ORDER-B" },
            ]),
          settlePayPalCapture: input => {
            settledInputs.push({
              gatewayTxId: input.gatewayTxId,
              orderId: input.orderId,
              collectedAmount: input.collectedAmount,
            })
            return Promise.resolve({
              outcome: "quarantined_refund_required",
              order_status: "payment_due",
            })
          },
        }),
      ),
    )

    expect(settledInputs).toEqual([
      {
        gatewayTxId: "PAYPAL-ORDER-A",
        orderId: ORDER_ID,
        collectedAmount: 35,
      },
    ])
    expect(err._tag).toBe("ConflictError")
    expect(err.message).toBe("refund_required")
  })
})

describe("initiateMpesaStkEffect behavioral guarantees", () => {
  test("rejects an order owned by another caller (ownership bypass prevention)", async () => {
    let gatewayCalled = false
    let updateCalled = false
    const error = await Effect.runPromise(
      Effect.flip(
        initiateMpesaStkEffect("254712345678", ORDER_ID, {
          mpesaEnabled: true,
          rateLimiter: allowRateLimit,
          resolveOrderCaller: () =>
            Promise.resolve({
              userId: OTHER_USER_ID,
              sessionId: "other-session",
            }),
          fetchOrderRow: () =>
            Promise.resolve({
              data: makeOrderRow({ user_id: USER_ID, sid: SID }),
              error: null,
            }),
          initiateSTKPush: () => {
            gatewayCalled = true
            return Promise.reject(new Error("should not call gateway"))
          },
          initPaymentAttempt: () => {
            updateCalled = true
            return Promise.resolve({ data: "att-1", error: null })
          },
        }),
      ),
    )

    expect(error._tag).toBe("ForbiddenError")
    expect(gatewayCalled).toBe(false)
    expect(updateCalled).toBe(false)
  })

  test("accepts a sid-owned guest order when the caller is also authenticated", async () => {
    let sentAmount = 0
    const inits: PaymentAttemptInit[] = []
    const completed: Array<{ attemptId: string; gatewayTxId: string }> = []

    const result = await Effect.runPromise(
      initiateMpesaStkEffect("254712345678", ORDER_ID, {
        mpesaEnabled: true,
        rateLimiter: allowRateLimit,
        resolveOrderCaller: () =>
          Promise.resolve({ userId: USER_ID, sessionId: SID }),
        fetchOrderRow: () =>
          Promise.resolve({
            data: makeOrderRow({
              user_id: null,
              sid: SID,
              amount_due_now: 4500,
            }),
            error: null,
          }),
        initiateSTKPush: ({ amount }) => {
          sentAmount = amount
          return Promise.resolve({
            MerchantRequestID: "MR-1",
            CheckoutRequestID: "ws_CO_123",
            ResponseCode: "0",
            ResponseDescription: "Success",
            CustomerMessage: "Success",
          })
        },
        initPaymentAttempt: input => {
          inits.push(input)
          return Promise.resolve({ data: "att-guest-1", error: null })
        },
        completePaymentAttempt: (attemptId, gatewayTxId) => {
          completed.push({ attemptId, gatewayTxId })
          return Promise.resolve({ error: null })
        },
      }),
    )

    expect(result.CheckoutRequestID).toBe("ws_CO_123")
    expect(sentAmount).toBe(4500)
    expect(inits).toHaveLength(1)
    expect(completed).toEqual([
      { attemptId: "att-guest-1", gatewayTxId: "ws_CO_123" },
    ])
  })

  test("rejects when order is not in payment_due state", async () => {
    let gatewayCalled = false
    let updateCalled = false
    const error = await Effect.runPromise(
      Effect.flip(
        initiateMpesaStkEffect("254712345678", ORDER_ID, {
          mpesaEnabled: true,
          rateLimiter: allowRateLimit,
          resolveOrderCaller: () =>
            Promise.resolve({ userId: USER_ID, sessionId: SID }),
          fetchOrderRow: () =>
            Promise.resolve({
              data: makeOrderRow({ status: "processing" }),
              error: null,
            }),
          initiateSTKPush: () => {
            gatewayCalled = true
            return Promise.reject(new Error("should not call gateway"))
          },
          initPaymentAttempt: () => {
            updateCalled = true
            return Promise.resolve({ data: "att-1", error: null })
          },
        }),
      ),
    )

    expect(error._tag).toBe("ConflictError")
    expect(gatewayCalled).toBe(false)
    expect(updateCalled).toBe(false)
  })

  test("derives STK push amount strictly from order.amount_due_now and omits payment_metadata", async () => {
    let stkAmount = 0
    const inits: PaymentAttemptInit[] = []
    const completed: Array<{ attemptId: string; gatewayTxId: string }> = []

    await Effect.runPromise(
      initiateMpesaStkEffect("254712345678", ORDER_ID, {
        mpesaEnabled: true,
        rateLimiter: allowRateLimit,
        resolveOrderCaller: () =>
          Promise.resolve({ userId: USER_ID, sessionId: null }),
        fetchOrderRow: () =>
          Promise.resolve({
            data: makeOrderRow({
              user_id: USER_ID,
              sid: null,
              amount_due_now: 2250,
              total_amount: 9000,
            }),
            error: null,
          }),
        initiateSTKPush: ({ amount }) => {
          stkAmount = amount
          return Promise.resolve({
            MerchantRequestID: "MR-2",
            CheckoutRequestID: "ws_CO_456",
            ResponseCode: "0",
            ResponseDescription: "Success",
            CustomerMessage: "Success",
          })
        },
        initPaymentAttempt: input => {
          inits.push(input)
          return Promise.resolve({ data: "att-amt-1", error: null })
        },
        completePaymentAttempt: (attemptId, gatewayTxId) => {
          completed.push({ attemptId, gatewayTxId })
          return Promise.resolve({ error: null })
        },
      }),
    )

    expect(stkAmount).toBe(2250)
    expect(inits[0]).toMatchObject({
      p_order_id: ORDER_ID,
      p_method: "mpesa",
      p_amount: 2250,
    })
    expect(completed[0]).toEqual({
      attemptId: "att-amt-1",
      gatewayTxId: "ws_CO_456",
    })
  })
})

describe("createPayPalCheckoutEffect ownership", () => {
  test("accepts a sid-owned order when the caller is also authenticated", async () => {
    const res = await Effect.runPromise(
      createPayPalCheckoutEffect(ORDER_ID, {
        paypalEnabled: true,
        rateLimiter: allowRateLimit,
        resolveOrderCaller: () =>
          Promise.resolve({ userId: USER_ID, sessionId: SID }),
        getOrderById: () =>
          Promise.resolve(
            makeOrderRow({
              user_id: null,
              sid: SID,
              gateway_amount: 35,
              status: "payment_due",
            }),
          ),
        createPayPalOrder: request => {
          expect(request).toMatchObject({
            orderId: ORDER_ID,
            attemptId: "att-pp-1",
          })
          return Promise.resolve({
            id: "PAYPAL-ORDER-1",
            status: "CREATED",
            links: [
              {
                rel: "payer-action",
                href: "https://paypal.example/approve",
                method: "GET",
              },
            ],
          })
        },
        initPaymentAttempt: () =>
          Promise.resolve({ data: "att-pp-1", error: null }),
        completePaymentAttempt: () => Promise.resolve({ error: null }),
      }),
    )

    expect(res.paypal_order_id).toBe("PAYPAL-ORDER-1")
    expect(res.approval_url).toBe("https://paypal.example/approve")
  })

  test("rejects a caller whose user and sid both differ", async () => {
    let gatewayCalled = false
    let updateCalled = false
    const error = await Effect.runPromise(
      Effect.flip(
        createPayPalCheckoutEffect(ORDER_ID, {
          paypalEnabled: true,
          rateLimiter: allowRateLimit,
          resolveOrderCaller: () =>
            Promise.resolve({
              userId: OTHER_USER_ID,
              sessionId: "other-sid",
            }),
          getOrderById: () =>
            Promise.resolve(
              makeOrderRow({
                user_id: USER_ID,
                sid: SID,
                gateway_amount: 35,
                status: "payment_due",
              }),
            ),
          createPayPalOrder: () => {
            gatewayCalled = true
            return Promise.reject(new Error("should not call gateway"))
          },
          initPaymentAttempt: () => {
            updateCalled = true
            return Promise.resolve({ data: "att-pp-2", error: null })
          },
        }),
      ),
    )

    expect(error._tag).toBe("BadRequestError")
    expect(gatewayCalled).toBe(false)
    expect(updateCalled).toBe(false)
  })
})

describe("getMpesaStatusEffect ownership", () => {
  test.each([
    ["other-attempt", null],
    ["ws_CO_123", "MPESA-RCPT-1"],
  ])(
    "returns only the matching receipt for a sid-owned order (settled %s)",
    async (settledId, expected) => {
      const res = await Effect.runPromise(
        getMpesaStatusEffect("ws_CO_123", {
          resolveOrderCaller: () =>
            Promise.resolve({ userId: USER_ID, sessionId: SID }),
          getOrderByPaymentRef: () =>
            Promise.resolve(
              makeOrderRow({
                user_id: null,
                sid: SID,
                gateway_transaction_id: "other-attempt",
                settled_gateway_tx_id: settledId,
                settled_receipt_number: "MPESA-RCPT-1",
                status: "processing",
              }),
            ),
          querySTKStatus: () =>
            Promise.resolve({
              ResponseCode: "0",
              ResponseDescription: "Success",
              MerchantRequestID: "MR-1",
              CheckoutRequestID: "ws_CO_123",
              ResultCode: "0",
              ResultDesc: "The service request is processed successfully.",
            }),
        }),
      )

      expect(res.ResultCode).toBe("0")
      expect(res.MpesaReceiptNumber).toBe(expected)
      expect(res.order_status).toBe("processing")
    },
  )

  test("returns paid_refund_required order_status with null receipt when late payment was quarantined", async () => {
    const res = await Effect.runPromise(
      getMpesaStatusEffect("ws_CO_123", {
        resolveOrderCaller: () =>
          Promise.resolve({ userId: USER_ID, sessionId: SID }),
        getOrderByPaymentRef: () =>
          Promise.resolve(
            makeOrderRow({
              user_id: USER_ID,
              sid: SID,
              settled_gateway_tx_id: "MPESA-RCPT-LATE",
              status: "paid_refund_required",
            }),
          ),
        querySTKStatus: () =>
          Promise.resolve({
            ResponseCode: "0",
            ResponseDescription: "Success",
            MerchantRequestID: "MR-1",
            CheckoutRequestID: "ws_CO_123",
            ResultCode: "0",
            ResultDesc: "The service request is processed successfully.",
          }),
      }),
    )

    expect(res.ResultCode).toBe("0")
    expect(res.MpesaReceiptNumber).toBeNull()
    expect(res.order_status).toBe("paid_refund_required")
  })

  test("re-reads order_status after Daraja status query so concurrent late callbacks are not missed", async () => {
    let calls = 0
    const res = await Effect.runPromise(
      getMpesaStatusEffect("ws_CO_123", {
        resolveOrderCaller: () =>
          Promise.resolve({ userId: USER_ID, sessionId: SID }),
        getOrderByPaymentRef: () => {
          calls += 1
          return Promise.resolve(
            makeOrderRow({
              user_id: USER_ID,
              sid: SID,
              status: calls === 1 ? "payment_due" : "paid_refund_required",
            }),
          )
        },
        querySTKStatus: () =>
          Promise.resolve({
            ResponseCode: "0",
            ResponseDescription: "Success",
            MerchantRequestID: "MR-1",
            CheckoutRequestID: "ws_CO_123",
            ResultCode: "0",
            ResultDesc: "The service request is processed successfully.",
          }),
      }),
    )

    expect(calls).toBe(2)
    expect(res.order_status).toBe("paid_refund_required")
    expect(res.MpesaReceiptNumber).toBeNull()
  })

  test("rejects status checks for a different owner", async () => {
    let gatewayCalled = false
    const error = await Effect.runPromise(
      Effect.flip(
        getMpesaStatusEffect("ws_CO_123", {
          resolveOrderCaller: () =>
            Promise.resolve({
              userId: OTHER_USER_ID,
              sessionId: "other-sid",
            }),
          getOrderByPaymentRef: () =>
            Promise.resolve(
              makeOrderRow({
                user_id: USER_ID,
                sid: SID,
                gateway_transaction_id: null,
                status: "payment_due",
              }),
            ),
          querySTKStatus: () => {
            gatewayCalled = true
            return Promise.reject(new Error("should not call gateway"))
          },
        }),
      ),
    )

    expect(error._tag).toBe("NotFoundError")
    expect(gatewayCalled).toBe(false)
  })
})

describe("handlePaypalWebhookEffect", () => {
  const headers = new Headers({
    "paypal-transmission-sig": "sig-1",
    "paypal-transmission-id": "tx-1",
    "paypal-transmission-time": "2026-12-04T00:00:00Z",
    "paypal-cert-url": "https://api.sandbox.paypal.com/v1/certs/CERT-1",
    "paypal-auth-algo": "SHA256withRSA",
  })

  test("rejects with UnauthorizedError before any DB lookup when signature verification returns false", async () => {
    let dbCalled = false
    let settleCalled = false

    const error = await Effect.runPromise(
      Effect.flip(
        handlePaypalWebhookEffect(
          headers,
          {
            event_type: "PAYMENT.CAPTURE.COMPLETED",
            resource: {
              id: "CAP-1",
              purchase_units: [{ reference_id: ORDER_ID }],
            },
          },
          {},
          {
            verifyWebhookSignature: () => Promise.resolve(false),
            getOrderById: () => {
              dbCalled = true
              return Promise.resolve(null)
            },
            settlePaymentAttempt: () => {
              settleCalled = true
              return Promise.resolve(null)
            },
          },
        ),
      ),
    )

    expect(error._tag).toBe("UnauthorizedError")
    expect(dbCalled).toBe(false)
    expect(settleCalled).toBe(false)
  })

  test("resolves order by order.id (reference_id) and settles via settlePaymentAttempt", async () => {
    const settledCalls: Array<{
      gatewayTxId: string
      receiptNumber: string | null
      orderId: string
      forceQuarantine: boolean | undefined
    }> = []

    const res = await Effect.runPromise(
      handlePaypalWebhookEffect(
        headers,
        {
          event_type: "PAYMENT.CAPTURE.COMPLETED",
          resource: {
            id: "CAP-123",
            amount: { currency_code: "USD", value: "35.00" },
            supplementary_data: {
              related_ids: { order_id: "PP-ORDER-123" },
            },
            purchase_units: [{ reference_id: ORDER_ID }],
          },
        },
        { id: "WH-1" },
        {
          verifyWebhookSignature: () => Promise.resolve(true),
          getOrderById: id => {
            expect(id).toBe(ORDER_ID)
            return Promise.resolve(makeOrderRow({ id }))
          },
          settlePaymentAttempt: input => {
            settledCalls.push({
              gatewayTxId: input.gatewayTxId,
              receiptNumber: input.receiptNumber,
              orderId: input.orderId,
              forceQuarantine: input.forceQuarantine,
            })
            return Promise.resolve(null)
          },
        },
      ),
    )

    expect(res).toEqual({ received: true })
    expect(settledCalls).toEqual([
      {
        gatewayTxId: "PP-ORDER-123",
        receiptNumber: "CAP-123",
        forceQuarantine: false,
        orderId: ORDER_ID,
      },
    ])
  })

  test("falls back to getOrderByPaymentRef when reference_id is absent or non-UUID", async () => {
    const settledCalls: string[] = []

    const res = await Effect.runPromise(
      handlePaypalWebhookEffect(
        headers,
        {
          event_type: "PAYMENT.CAPTURE.COMPLETED",
          resource: {
            id: "CAP-999",
            amount: { currency_code: "USD", value: "35.00" },
            supplementary_data: {
              related_ids: { order_id: "PP-ORDER-999" },
            },
          },
        },
        { id: "WH-2" },
        {
          verifyWebhookSignature: () => Promise.resolve(true),
          fetchPayPalOrderReference: () => Promise.resolve(undefined),
          getOrderById: () => Promise.resolve(null),
          getOrderByPaymentRef: ref => {
            expect(ref).toBe("PP-ORDER-999")
            return Promise.resolve(makeOrderRow({ id: ORDER_ID }))
          },
          settlePaymentAttempt: input => {
            settledCalls.push(input.orderId)
            return Promise.resolve(null)
          },
        },
      ),
    )

    expect(res).toEqual({ received: true })
    expect(settledCalls).toEqual([ORDER_ID])
  })

  test("quarantines PayPal webhook capture when amount or currency mismatches", async () => {
    const quarantined: Array<boolean | undefined> = []

    await Effect.runPromise(
      handlePaypalWebhookEffect(
        headers,
        {
          event_type: "PAYMENT.CAPTURE.COMPLETED",
          resource: {
            id: "CAP-BAD-AMT",
            amount: { currency_code: "USD", value: "10.00" },
            supplementary_data: {
              related_ids: { order_id: "PP-ORDER-BAD-1" },
            },
            purchase_units: [{ reference_id: ORDER_ID }],
          },
        },
        {},
        {
          verifyWebhookSignature: () => Promise.resolve(true),
          getOrderById: id =>
            Promise.resolve(
              makeOrderRow({ id, gateway_amount: 35, gateway_currency: "USD" }),
            ),
          settlePaymentAttempt: input => {
            quarantined.push(input.forceQuarantine)
            return Promise.resolve(null)
          },
        },
      ),
    )

    await Effect.runPromise(
      handlePaypalWebhookEffect(
        headers,
        {
          event_type: "PAYMENT.CAPTURE.COMPLETED",
          resource: {
            id: "CAP-BAD-CUR",
            amount: { currency_code: "EUR", value: "35.00" },
            supplementary_data: {
              related_ids: { order_id: "PP-ORDER-BAD-2" },
            },
            purchase_units: [{ reference_id: ORDER_ID }],
          },
        },
        {},
        {
          verifyWebhookSignature: () => Promise.resolve(true),
          getOrderById: id =>
            Promise.resolve(
              makeOrderRow({ id, gateway_amount: 35, gateway_currency: "USD" }),
            ),
          settlePaymentAttempt: input => {
            quarantined.push(input.forceQuarantine)
            return Promise.resolve(null)
          },
        },
      ),
    )

    expect(quarantined).toEqual([true, true])
  })

  test("requests a retry for a verified capture without a matching order", async () => {
    const error = await Effect.runPromise(
      Effect.flip(
        handlePaypalWebhookEffect(
          headers,
          {
            event_type: "PAYMENT.CAPTURE.COMPLETED",
            resource: {
              id: "CAP-123",
              supplementary_data: { related_ids: { order_id: "PP-123" } },
            },
          },
          {},
          {
            verifyWebhookSignature: () => Promise.resolve(true),
            fetchPayPalOrderReference: () => Promise.resolve(undefined),
            getOrderByPaymentRef: () => Promise.resolve(null),
          },
        ),
      ),
    )
    expect(error._tag).toBe("GatewayError")
  })

  test("acknowledges a verified approval without resolving payment references", async () => {
    expect(
      await Effect.runPromise(
        handlePaypalWebhookEffect(
          headers,
          {
            event_type: "CHECKOUT.ORDER.APPROVED",
            resource: { id: "approved" },
          },
          {},
          {
            verifyWebhookSignature: () => Promise.resolve(true),
            fetchPayPalOrderReference: () =>
              Promise.reject(new Error("unexpected lookup")),
          },
        ),
      ),
    ).toEqual({ received: true })
  })
})

describe("Effect Layer DI for payments service", () => {
  test("RateLimiterService layer blocks excess requests before touching SupabaseAdmin or PayPal", async () => {
    let gatewayCalled = false
    const failingLimiter = Layer.succeed(RateLimiterService, {
      limit: () =>
        Effect.fail(new RateLimitError({ message: "Too many requests" })),
    })

    const error = await Effect.runPromise(
      Effect.flip(
        createPayPalCheckoutEffect(ORDER_ID, {
          paypalEnabled: true,
          resolveOrderCaller: () =>
            Promise.resolve({ userId: USER_ID, sessionId: null }),
          createPayPalOrder: () => {
            gatewayCalled = true
            return Promise.reject(new Error("should not call PayPal"))
          },
        }).pipe(Effect.provide(failingLimiter)),
      ),
    )

    expect(error._tag).toBe("RateLimitError")
    expect(gatewayCalled).toBe(false)
  })

  test("SupabaseAdmin layer handles init_payment_attempt and complete_payment_attempt without deps overrides", async () => {
    const rpcCalls: Array<{ fn: string; args: unknown }> = []
    const prevUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
    const prevKey = process.env.SUPABASE_SECRET_KEY
    process.env.NEXT_PUBLIC_SUPABASE_URL ??= "http://127.0.0.1:54321"
    process.env.SUPABASE_SECRET_KEY ??= "test-key"

    const fakeAdmin = createAdminClient()
    const fetchSpy = spyOn(globalThis, "fetch").mockImplementation(
      Object.assign(
        (input: string | URL | Request, init?: RequestInit) => {
          const url =
            typeof input === "string"
              ? input
              : input instanceof URL
                ? input.href
                : input.url
          const fn = url.split("/rpc/").pop()?.split("?")[0] ?? ""
          const args: unknown =
            typeof init?.body === "string" ? JSON.parse(init.body) : null
          rpcCalls.push({ fn, args })
          if (fn === "init_payment_attempt") {
            return Promise.resolve(Response.json("att-layer-1"))
          }
          return Promise.resolve(Response.json(null))
        },
        { preconnect: () => {} },
      ),
    )

    const testLayers = Layer.mergeAll(
      Layer.succeed(SupabaseAdmin, () => fakeAdmin),
      Layer.succeed(RateLimiterService, {
        limit: () => Effect.void,
      }),
    )

    try {
      const res = await Effect.runPromise(
        createPayPalCheckoutEffect(ORDER_ID, {
          paypalEnabled: true,
          resolveOrderCaller: () =>
            Promise.resolve({ userId: USER_ID, sessionId: null }),
          getOrderById: () =>
            Promise.resolve(
              makeOrderRow({
                user_id: USER_ID,
                sid: null,
                gateway_amount: 35,
              }),
            ),
          createPayPalOrder: () =>
            Promise.resolve({
              id: "PP-LAYER-1",
              status: "PAYER_ACTION_REQUIRED",
              links: [
                {
                  href: "https://www.sandbox.paypal.com/checkoutnow?token=PP-LAYER-1",
                  rel: "payer-action",
                  method: "GET",
                },
              ],
            }),
        }).pipe(Effect.provide(testLayers)),
      )

      expect(res.paypal_order_id).toBe("PP-LAYER-1")
    } finally {
      fetchSpy.mockRestore()
      if (prevUrl === undefined)
        Reflect.deleteProperty(process.env, "NEXT_PUBLIC_SUPABASE_URL")
      else process.env.NEXT_PUBLIC_SUPABASE_URL = prevUrl
      if (prevKey === undefined)
        Reflect.deleteProperty(process.env, "SUPABASE_SECRET_KEY")
      else process.env.SUPABASE_SECRET_KEY = prevKey
    }
    expect(rpcCalls.map(c => c.fn)).toEqual([
      "init_payment_attempt",
      "complete_payment_attempt",
    ])
  })
})

describe("M-Pesa callback IP extraction and order lookup retries", () => {
  const successBody = {
    Body: {
      stkCallback: {
        MerchantRequestID: "MR-1",
        CheckoutRequestID: "ws_CO_RETRY_1",
        ResultCode: 0,
        ResultDesc: "The service request is processed successfully.",
        CallbackMetadata: {
          Item: [
            { Name: "Amount", Value: 4500 },
            { Name: "MpesaReceiptNumber", Value: "MPESA_RCPT_99" },
            { Name: "TransactionDate", Value: 20261205083000 },
            { Name: "PhoneNumber", Value: 254712345678 },
          ],
        },
      },
    },
  }

  test("getCallbackClientIp skips empty preferred headers and uses leftmost x-forwarded-for IP", () => {
    const emptyPreferred = new Headers({
      "x-real-ip": "   ",
      "x-vercel-forwarded-for": "",
      "x-forwarded-for": "196.201.214.200, 10.0.0.1",
    })
    expect(getCallbackClientIp(emptyPreferred)).toBe("196.201.214.200")

    const withRealIp = new Headers({
      "x-real-ip": "196.201.214.201",
      "x-forwarded-for": "10.0.0.1",
    })
    expect(getCallbackClientIp(withRealIp)).toBe("196.201.214.201")
  })

  test("does not acknowledge a failed callback settlement", async () => {
    const prevDarajaEnv = process.env.DARAJA_ENV
    const prevCallbackSecret = process.env.MPESA_CALLBACK_SECRET
    Reflect.deleteProperty(process.env, "DARAJA_ENV")
    Reflect.deleteProperty(process.env, "MPESA_CALLBACK_SECRET")

    try {
      const result = await handleMpesaCallback(new Headers(), successBody, {
        getOrderByPaymentRef: () => Promise.resolve(makeOrderRow()),
        settlePaymentAttempt: () =>
          Promise.resolve({ code: "40001", message: "settlement failed" }),
      }).catch((error: unknown) => error)
      expect(result).toEqual(new Error("settlement failed"))
    } finally {
      if (prevDarajaEnv === undefined)
        Reflect.deleteProperty(process.env, "DARAJA_ENV")
      else process.env.DARAJA_ENV = prevDarajaEnv
      if (prevCallbackSecret === undefined)
        Reflect.deleteProperty(process.env, "MPESA_CALLBACK_SECRET")
      else process.env.MPESA_CALLBACK_SECRET = prevCallbackSecret
    }
  })

  test("handleMpesaCallback settles when CheckoutRequestID appears on a retry lookup", async () => {
    const prevDarajaEnv = process.env.DARAJA_ENV
    const prevCallbackSecret = process.env.MPESA_CALLBACK_SECRET
    Reflect.deleteProperty(process.env, "DARAJA_ENV")
    Reflect.deleteProperty(process.env, "MPESA_CALLBACK_SECRET")

    let attempts = 0
    const settled: Array<{
      gatewayTxId: string
      receiptNumber: string | null
      orderId: string
      collectedAmount: number | undefined
      forceQuarantine: boolean | undefined
    }> = []
    const delays: number[] = []

    try {
      const ack = await handleMpesaCallback(new Headers(), successBody, {
        getOrderByPaymentRef: ref => {
          expect(ref).toBe("ws_CO_RETRY_1")
          attempts += 1
          if (attempts === 1) return Promise.resolve(null)
          return Promise.resolve(makeOrderRow({ id: ORDER_ID }))
        },
        sleep: ms => {
          delays.push(ms)
          return Promise.resolve()
        },
        settlePaymentAttempt: input => {
          settled.push({
            gatewayTxId: input.gatewayTxId,
            receiptNumber: input.receiptNumber,
            orderId: input.orderId,
            collectedAmount: input.collectedAmount,
            forceQuarantine: input.forceQuarantine,
          })
          return Promise.resolve(null)
        },
      })

      expect(ack).toEqual({ ResultCode: 0, ResultDesc: "Accepted" })
      expect(attempts).toBe(2)
      expect(delays).toEqual([250])
      expect(settled).toEqual([
        {
          gatewayTxId: "ws_CO_RETRY_1",
          receiptNumber: "MPESA_RCPT_99",
          orderId: ORDER_ID,
          collectedAmount: 4500,
          forceQuarantine: false,
        },
      ])
    } finally {
      if (prevDarajaEnv === undefined)
        Reflect.deleteProperty(process.env, "DARAJA_ENV")
      else process.env.DARAJA_ENV = prevDarajaEnv
      if (prevCallbackSecret === undefined) {
        Reflect.deleteProperty(process.env, "MPESA_CALLBACK_SECRET")
      } else {
        process.env.MPESA_CALLBACK_SECRET = prevCallbackSecret
      }
    }
  })

  test("parseCallback coerces string Amount and handleMpesaCallback quarantines overpayments and persists unmatched callbacks", async () => {
    const prevDarajaEnv = process.env.DARAJA_ENV
    const prevCallbackSecret = process.env.MPESA_CALLBACK_SECRET
    Reflect.deleteProperty(process.env, "DARAJA_ENV")
    Reflect.deleteProperty(process.env, "MPESA_CALLBACK_SECRET")

    try {
      const stringAmountBody: STKCallback = {
        Body: {
          stkCallback: {
            MerchantRequestID: "mr-str-1",
            CheckoutRequestID: "ws_CO_STR_1",
            ResultCode: 0,
            ResultDesc: "Success",
            CallbackMetadata: {
              Item: [
                { Name: "Amount", Value: "5000" },
                { Name: "MpesaReceiptNumber", Value: "MPESA_RCPT_STR" },
              ],
            },
          },
        },
      }
      expect(parseCallback(stringAmountBody).amount).toBe(5000)

      const quarantined: Array<boolean | undefined> = []
      await handleMpesaCallback(new Headers(), stringAmountBody, {
        getOrderByPaymentRef: () =>
          Promise.resolve(makeOrderRow({ id: ORDER_ID, amount_due_now: 4500 })),
        settlePaymentAttempt: input => {
          quarantined.push(input.forceQuarantine)
          return Promise.resolve(null)
        },
      })
      expect(quarantined).toEqual([true])

      const unmatched: string[] = []
      await handleMpesaCallback(new Headers(), stringAmountBody, {
        getOrderByPaymentRef: () => Promise.resolve(null),
        sleep: () => Promise.resolve(),
        recordUnmatchedCallback: input => {
          unmatched.push(input.checkoutRequestId)
          return Promise.resolve()
        },
      })
      expect(unmatched).toEqual(["ws_CO_STR_1"])

      const caught = await handleMpesaCallback(
        new Headers(),
        stringAmountBody,
        {
          getOrderByPaymentRef: () => Promise.resolve(null),
          sleep: () => Promise.resolve(),
          recordUnmatchedCallback: () =>
            Promise.reject(new Error("unmatched insert failed")),
        },
      ).then(
        () => null,
        (err: unknown) => err,
      )
      expect(caught).toBeInstanceOf(Error)
      expect((caught as Error).message).toBe("unmatched insert failed")
    } finally {
      if (prevDarajaEnv === undefined)
        Reflect.deleteProperty(process.env, "DARAJA_ENV")
      else process.env.DARAJA_ENV = prevDarajaEnv
      if (prevCallbackSecret === undefined) {
        Reflect.deleteProperty(process.env, "MPESA_CALLBACK_SECRET")
      } else {
        process.env.MPESA_CALLBACK_SECRET = prevCallbackSecret
      }
    }
  })

  test("lookupMpesaOrderForCallback exhausts backoff retries and returns null when order never appears", async () => {
    let attempts = 0
    const delays: number[] = []

    const order = await lookupMpesaOrderForCallback(
      "ws_CO_MISSING",
      true,
      () => {
        attempts += 1
        return Promise.resolve(null)
      },
      ms => {
        delays.push(ms)
        return Promise.resolve()
      },
    )

    expect(order).toBeNull()
    expect(attempts).toBe(4)
    expect(delays).toEqual([250, 500, 1000])
  })

  test("PayPal capture quarantines missing/mismatched amount or currency, omits null receipt, and rejects already_settled", async () => {
    const calls: Array<{
      receiptNumber: string | null
      collectedAmount: number | undefined
      forceQuarantine: boolean | undefined
    }> = []

    const error = await Effect.runPromise(
      Effect.flip(
        capturePayPalApiEffect("PP-BAD-CURR", ORDER_ID, {
          resolveOrderCaller: () =>
            Promise.resolve({ userId: USER_ID, sessionId: null }),
          getOrderById: () =>
            Promise.resolve(
              makeOrderRow({
                user_id: USER_ID,
                gateway_amount: 35,
                gateway_currency: "USD",
              }),
            ),
          capturePayPalPayment: () =>
            Promise.resolve({
              id: "PP-BAD-CURR",
              status: "COMPLETED",
              purchase_units: [
                {
                  reference_id: ORDER_ID,
                  payments: {
                    captures: [
                      {
                        status: "COMPLETED",
                        amount: { currency_code: "EUR", value: "not-a-number" },
                      },
                    ],
                  },
                },
              ],
            }),
          fetchPayPalAttempts: () =>
            Promise.resolve([{ id: ATTEMPT_ID, gateway_tx_id: "PP-BAD-CURR" }]),
          settlePayPalCapture: input => {
            calls.push({
              receiptNumber: input.receiptNumber,
              collectedAmount: input.collectedAmount,
              forceQuarantine: input.forceQuarantine,
            })
            return Promise.resolve({
              outcome: "quarantined_refund_required",
              order_status: "paid_refund_required",
            })
          },
        }),
      ),
    )

    expect(error._tag).toBe("ConflictError")
    expect(error.message).toBe("refund_required")
    expect(calls).toEqual([
      {
        receiptNumber: null,
        collectedAmount: undefined,
        forceQuarantine: true,
      },
    ])
  })

  test("initAttemptEffect maps PM001/PM002/PM003 to ConflictError, 22023 to BadRequestError, and P0002 to NotFoundError", async () => {
    const cases = [
      { code: "PM001", expectedTag: "ConflictError" },
      { code: "PM002", expectedTag: "ConflictError" },
      { code: "PM003", expectedTag: "ConflictError" },
      { code: "22023", expectedTag: "BadRequestError" },
      { code: "P0002", expectedTag: "NotFoundError" },
    ] as const

    for (const c of cases) {
      const err = await Effect.runPromise(
        Effect.flip(
          initiateMpesaStkEffect("0712345678", ORDER_ID, {
            mpesaEnabled: true,
            rateLimiter: { limit: () => Promise.resolve({ success: true }) },
            resolveOrderCaller: () =>
              Promise.resolve({ userId: USER_ID, sessionId: null }),
            fetchOrderRow: () =>
              Promise.resolve({
                data: makeOrderRow({ user_id: USER_ID }),
                error: null,
              }),
            initPaymentAttempt: () =>
              Promise.resolve({
                data: null,
                error: { code: c.code, message: "db error" },
              }),
          }),
        ),
      )
      expect(err._tag).toBe(c.expectedTag)
    }
  })

  test("getMpesaStatusEffect derives settlement_status including quarantined superseded attempt on payment_due", async () => {
    const res = await Effect.runPromise(
      getMpesaStatusEffect("ws_CO_SUPERSEDED", {
        resolveOrderCaller: () =>
          Promise.resolve({ userId: USER_ID, sessionId: null }),
        getOrderByPaymentRef: () =>
          Promise.resolve({
            ...makeOrderRow({ status: "payment_due", user_id: USER_ID }),
            settled_gateway_tx_id: null,
            settled_receipt_number: null,
            attempt_refund_required_at: "2026-12-04T02:00:00Z",
          }),
        querySTKStatus: () =>
          Promise.resolve({
            ResponseCode: "0",
            ResponseDescription: "ok",
            MerchantRequestID: "mr-1",
            CheckoutRequestID: "ws_CO_SUPERSEDED",
            ResultCode: "0",
            ResultDesc: "The service request is processed successfully.",
          }),
      }),
    )

    expect(res.settlement_status).toBe("refund_required")
    expect(res.MpesaReceiptNumber).toBeNull()
    expect(res.order_status).toBe("payment_due")
  })

  test("handleMpesaCallback marks open attempt failed on !result.success and retries boundedly", async () => {
    const prevDarajaEnv = process.env.DARAJA_ENV
    const prevCallbackSecret = process.env.MPESA_CALLBACK_SECRET
    Reflect.deleteProperty(process.env, "DARAJA_ENV")
    Reflect.deleteProperty(process.env, "MPESA_CALLBACK_SECRET")

    const failBody: STKCallback = {
      Body: {
        stkCallback: {
          MerchantRequestID: "mr-fail-1",
          CheckoutRequestID: "ws_CO_FAIL_1",
          ResultCode: 1032,
          ResultDesc: "Request cancelled by user",
        },
      },
    }

    let failCalls = 0
    try {
      const ack = await handleMpesaCallback(new Headers(), failBody, {
        getOrderByPaymentRef: () =>
          Promise.resolve(
            makeOrderRow({ id: ORDER_ID, status: "payment_due" }),
          ),
        findOpenMpesaAttempt: () => Promise.resolve(ATTEMPT_ID),
        failPaymentAttempt: id => {
          expect(id).toBe(ATTEMPT_ID)
          failCalls += 1
          if (failCalls === 1) {
            return Promise.resolve({
              error: { code: "40001", message: "transient" },
            })
          }
          return Promise.resolve({ error: null })
        },
        sleep: () => Promise.resolve(),
      })

      expect(ack).toEqual({ ResultCode: 0, ResultDesc: "Accepted" })
      expect(failCalls).toBe(2)
    } finally {
      if (prevDarajaEnv === undefined)
        Reflect.deleteProperty(process.env, "DARAJA_ENV")
      else process.env.DARAJA_ENV = prevDarajaEnv
      if (prevCallbackSecret === undefined)
        Reflect.deleteProperty(process.env, "MPESA_CALLBACK_SECRET")
      else process.env.MPESA_CALLBACK_SECRET = prevCallbackSecret
    }
  })

  test("PayPal capture rejects malformed numeric suffixes (e.g. 35.00abc) and non-string currency, but does not return refund_required when already_settled in processing", async () => {
    const captureCalls: {
      collectedAmount: number | undefined
      forceQuarantine: boolean | undefined
    }[] = []

    // 1) Malformed numeric suffix + non-string currency -> forceQuarantine=true, collectedAmount=undefined, no TypeError
    const err = await Effect.runPromise(
      Effect.flip(
        capturePayPalApiEffect("PP-BAD-SUFFIX", ORDER_ID, {
          resolveOrderCaller: () =>
            Promise.resolve({ userId: USER_ID, sessionId: null }),
          getOrderById: () =>
            Promise.resolve(
              makeOrderRow({
                user_id: USER_ID,
                gateway_amount: 35,
                gateway_currency: "USD",
                gateway_transaction_id: "PP-BAD-SUFFIX",
                payment_method: "paypal",
              }),
            ),
          capturePayPalPayment: () =>
            Promise.resolve({
              id: "PP-BAD-SUFFIX",
              status: "COMPLETED",
              purchase_units: [
                {
                  reference_id: ORDER_ID,
                  payments: {
                    captures: [
                      {
                        id: "CAP-BAD-1",
                        status: "COMPLETED",
                        amount: {
                          // INTENTIONAL: simulate malformed non-string PayPal JSON currency_code
                          currency_code: 123 as unknown as string,
                          value: "35.00abc",
                        },
                      },
                    ],
                  },
                },
              ],
            }),
          fetchPayPalAttempts: () =>
            Promise.resolve([
              { id: ATTEMPT_ID, gateway_tx_id: "PP-BAD-SUFFIX" },
            ]),
          settlePayPalCapture: input => {
            captureCalls.push({
              collectedAmount: input.collectedAmount,
              forceQuarantine: input.forceQuarantine,
            })
            return Promise.resolve({
              outcome: "quarantined_refund_required",
              order_status: "paid_refund_required",
            })
          },
        }),
      ),
    )

    expect(err._tag).toBe("ConflictError")
    expect(err.message).toBe("refund_required")
    expect(captureCalls).toEqual([
      { collectedAmount: undefined, forceQuarantine: true },
    ])

    // 2) Webhook already settled the attempt in processing while direct capture omits amount/currency -> succeeds cleanly
    const ok = await Effect.runPromise(
      capturePayPalApiEffect("PP-ALREADY-SETTLED", ORDER_ID, {
        resolveOrderCaller: () =>
          Promise.resolve({ userId: USER_ID, sessionId: null }),
        getOrderById: () =>
          Promise.resolve(
            makeOrderRow({
              user_id: USER_ID,
              status: "processing",
              gateway_amount: 35,
              gateway_currency: "USD",
              gateway_transaction_id: "PP-ALREADY-SETTLED",
              payment_method: "paypal",
            }),
          ),
        capturePayPalPayment: () =>
          Promise.resolve({
            id: "PP-ALREADY-SETTLED",
            status: "COMPLETED",
            purchase_units: [
              {
                reference_id: ORDER_ID,
                payments: {
                  captures: [
                    {
                      id: "CAP-OK-1",
                      status: "COMPLETED",
                      amount: { currency_code: "", value: "" },
                    },
                  ],
                },
              },
            ],
          }),
        fetchPayPalAttempts: () =>
          Promise.resolve([
            { id: ATTEMPT_ID, gateway_tx_id: "PP-ALREADY-SETTLED" },
          ]),
        settlePayPalCapture: () =>
          Promise.resolve({
            outcome: "already_settled",
            order_status: "processing",
          }),
      }),
    )

    expect(ok).toEqual({
      success: true,
      captureId: "CAP-OK-1",
      status: "COMPLETED",
    })
  })

  test("handleMpesaCallback fails closed in production when DARAJA_ENV is not production and MPESA_CALLBACK_SECRET is unset", async () => {
    const prevDarajaEnv = process.env.DARAJA_ENV
    const prevCallbackSecret = process.env.MPESA_CALLBACK_SECRET
    const prevVercelEnv = process.env.VERCEL_ENV
    Reflect.deleteProperty(process.env, "DARAJA_ENV")
    Reflect.deleteProperty(process.env, "MPESA_CALLBACK_SECRET")
    process.env.VERCEL_ENV = "production"

    let lookedUp = false
    try {
      const ack = await handleMpesaCallback(
        new Headers(),
        {
          Body: {
            stkCallback: {
              MerchantRequestID: "mr-unauth",
              CheckoutRequestID: "ws_CO_UNAUTH",
              ResultCode: 1032,
              ResultDesc: "Cancelled",
            },
          },
        },
        {
          getOrderByPaymentRef: () => {
            lookedUp = true
            return Promise.resolve(null)
          },
        },
      )
      expect(ack).toEqual({ ResultCode: 0, ResultDesc: "Accepted" })
      expect(lookedUp).toBe(false)
    } finally {
      if (prevDarajaEnv === undefined)
        Reflect.deleteProperty(process.env, "DARAJA_ENV")
      else process.env.DARAJA_ENV = prevDarajaEnv
      if (prevCallbackSecret === undefined)
        Reflect.deleteProperty(process.env, "MPESA_CALLBACK_SECRET")
      else process.env.MPESA_CALLBACK_SECRET = prevCallbackSecret
      if (prevVercelEnv === undefined)
        Reflect.deleteProperty(process.env, "VERCEL_ENV")
      else process.env.VERCEL_ENV = prevVercelEnv
    }
  })
})
