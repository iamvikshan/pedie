import { describe, expect, spyOn, test } from "bun:test"
import { resend } from "@lib/email/client"
import { ConflictError, Effect, RateLimitError } from "@lib/effect"
import { EmailSendUncertainError } from "@lib/email/send"
import type { PublicPaymentOutboxRow } from "@schemas/supazod"
import {
  drainPaymentOutboxEffect,
  resendPaymentReceiptEffect,
} from "./notifications"

const ORDER_ID = "11111111-1111-4111-8111-111111111111"
const NEW_LEASE_AT = "2026-12-04T00:05:00.000Z"

function makeOutboxRow(
  overrides: Partial<PublicPaymentOutboxRow> = {},
): PublicPaymentOutboxRow {
  return {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    order_id: ORDER_ID,
    attempt_id: "22222222-2222-4222-8222-222222222222",
    event_type: "payment_receipt",
    payload: {
      method: "mpesa",
      receipt_number: "MPESA-123",
      gateway_tx_id: "ws_CO_123",
    },
    status: "processing",
    attempts: 1,
    next_attempt_at: "2026-12-04T00:00:00.000Z",
    last_error: null,
    created_at: "2026-12-04T00:00:00.000Z",
    processed_at: null,
    ...overrides,
  }
}

function makeOrderForReceipt(
  id: string,
  status: "processing" | "paid_refund_required",
) {
  return {
    order: {
      id,
      user_id: "user-1",
      sid: null,
      status,
      contact_email: "buyer@example.com",
      amount_due_now: 4500,
      settled_attempt_id: "22222222-2222-4222-8222-222222222222",
    },
    attempt: {
      method: "mpesa" as const,
      receipt_number: "MPESA-123",
      gateway_tx_id: "ws_CO_123",
    },
  }
}

describe("notifications service", () => {
  test("rejects paid_refund_required orders before reserving a resend slot", async () => {
    let reserved = false
    const err = await Effect.runPromise(
      Effect.flip(
        resendPaymentReceiptEffect(ORDER_ID, {
          resolveCaller: () =>
            Promise.resolve({ userId: "user-1", sessionId: null }),
          fetchOrderForReceipt: id =>
            Effect.succeed(makeOrderForReceipt(id, "paid_refund_required")),
          reserveResendSlot: () => {
            reserved = true
            return Effect.succeed({ reservationToken: null, leaseToken: null })
          },
        }),
      ),
    )

    expect(err._tag).toBe("BadRequestError")
    expect(reserved).toBe(false)
  })

  test("releases resend reservation when email dispatch fails and surfaces cooldown", async () => {
    const released: string[] = []
    const receivedOpts: Array<{
      force?: boolean
      reservationToken?: string | null
      leaseToken?: string | null
    }> = []

    const sendErr = await Effect.runPromise(
      Effect.flip(
        resendPaymentReceiptEffect(ORDER_ID, {
          resolveCaller: () =>
            Promise.resolve({ userId: "user-1", sessionId: null }),
          fetchOrderForReceipt: id =>
            Effect.succeed(makeOrderForReceipt(id, "processing")),
          reserveResendSlot: () =>
            Effect.succeed({
              reservationToken: "2026-12-05T08:00:00.000Z",
              leaseToken: "lease-token-1",
            }),
          releaseResendSlot: (id, token) => {
            released.push(`${id}:${token}`)
            return Promise.resolve()
          },
          sendConfirmation: (_order, _details, opts) => {
            if (opts) receivedOpts.push(opts)
            return Promise.reject(new Error("Resend down"))
          },
        }),
      ),
    )

    expect(sendErr._tag).toBe("GatewayError")
    expect(receivedOpts).toEqual([
      {
        force: true,
        reservationToken: "2026-12-05T08:00:00.000Z",
        leaseToken: "lease-token-1",
      },
    ])
    expect(released).toEqual([`${ORDER_ID}:2026-12-05T08:00:00.000Z`])

    const cooldownErr = await Effect.runPromise(
      Effect.flip(
        resendPaymentReceiptEffect(ORDER_ID, {
          resolveCaller: () =>
            Promise.resolve({ userId: "user-1", sessionId: null }),
          fetchOrderForReceipt: id =>
            Effect.succeed(makeOrderForReceipt(id, "processing")),
          reserveResendSlot: () =>
            Effect.fail(
              new RateLimitError({
                message: "Please wait 42s before requesting another receipt.",
                retryAfterSeconds: 42,
              }),
            ),
        }),
      ),
    )

    expect(cooldownErr._tag).toBe("RateLimitError")
    if (cooldownErr._tag === "RateLimitError") {
      expect(cooldownErr.retryAfterSeconds).toBe(42)
    }
  })

  test("returns ConflictError without releasing slot when reservation is lost", async () => {
    const released: string[] = []
    const err = await Effect.runPromise(
      Effect.flip(
        resendPaymentReceiptEffect(ORDER_ID, {
          resolveCaller: () =>
            Promise.resolve({ userId: "user-1", sessionId: null }),
          fetchOrderForReceipt: id =>
            Effect.succeed(makeOrderForReceipt(id, "processing")),
          reserveResendSlot: () =>
            Effect.succeed({
              reservationToken: "2026-12-05T08:00:00.000Z",
              leaseToken: "lease-token-1",
            }),
          releaseResendSlot: (id, token) => {
            released.push(`${id}:${token}`)
            return Promise.resolve()
          },
          sendConfirmation: () =>
            Promise.reject(
              new ConflictError({
                message: "Receipt resend reservation is no longer active.",
              }),
            ),
        }),
      ),
    )

    expect(err._tag).toBe("ConflictError")
    expect(released).toEqual([])
  })

  test("does not release resend slot on uncertain send timeout or recordOutcome failure", async () => {
    for (const code of [
      "send_timeout",
      "record_outcome_failed",
      "lease_lost",
    ] as const) {
      const released: string[] = []
      const err = await Effect.runPromise(
        Effect.flip(
          resendPaymentReceiptEffect(ORDER_ID, {
            resolveCaller: () =>
              Promise.resolve({ userId: "user-1", sessionId: null }),
            fetchOrderForReceipt: id =>
              Effect.succeed(makeOrderForReceipt(id, "processing")),
            reserveResendSlot: () =>
              Effect.succeed({
                reservationToken: "2026-12-05T08:00:00.000Z",
                leaseToken: "lease-token-1",
              }),
            releaseResendSlot: (id, token) => {
              released.push(`${id}:${token}`)
              return Promise.resolve()
            },
            sendConfirmation: () =>
              Promise.reject(
                new EmailSendUncertainError(code, `Uncertain: ${code}`),
              ),
          }),
        ),
      )

      expect(err._tag).toBe("GatewayError")
      expect(released).toEqual([])
    }
  })

  test("CuDux: releases resend slot when record_outcome_failed carries definitiveRejection=true", async () => {
    const released: string[] = []
    const err = await Effect.runPromise(
      Effect.flip(
        resendPaymentReceiptEffect(ORDER_ID, {
          resolveCaller: () =>
            Promise.resolve({ userId: "user-1", sessionId: null }),
          fetchOrderForReceipt: id =>
            Effect.succeed(makeOrderForReceipt(id, "processing")),
          reserveResendSlot: () =>
            Effect.succeed({
              reservationToken: "2026-12-05T08:00:00.000Z",
              leaseToken: "lease-token-1",
            }),
          releaseResendSlot: (id, token) => {
            released.push(`${id}:${token}`)
            return Promise.resolve()
          },
          sendConfirmation: () =>
            Promise.reject(
              new EmailSendUncertainError(
                "record_outcome_failed",
                "Definitive 422; outcome write also failed",
                1,
                { definitiveRejection: true },
              ),
            ),
        }),
      ),
    )

    expect(err._tag).toBe("GatewayError")
    expect(released).toEqual([`${ORDER_ID}:2026-12-05T08:00:00.000Z`])
  })
})

describe("drainPaymentOutboxEffect", () => {
  test("starts attempt lease, dispatches payment_receipt confirmation, and marks row sent with lease fence", async () => {
    const sentFences: Array<{ id: string; attempts: number; leaseAt: string }> =
      []
    const confirmed: Array<{
      orderId: string
      method: string
      receiptNumber: string | null | undefined
    }> = []

    const res = await Effect.runPromise(
      drainPaymentOutboxEffect(10, {
        claimOutbox: () => Promise.resolve([makeOutboxRow()]),
        startAttempt: () =>
          Promise.resolve({
            started: true,
            attempts: 2,
            lease_expires_at: NEW_LEASE_AT,
          }),
        fetchOrder: id =>
          Promise.resolve({
            id,
            user_id: null,
            contact_email: "buyer@example.com",
            amount_due_now: 4500,
          }),
        sendConfirmation: (order, meta) => {
          confirmed.push({
            orderId: order.id,
            method: meta.method,
            receiptNumber: meta.receiptNumber,
          })
          return Promise.resolve()
        },
        markSent: (id, attempts, leaseAt) => {
          sentFences.push({ id, attempts, leaseAt })
          return Promise.resolve(true)
        },
      }),
    )

    expect(res).toEqual({ claimed: 1, sent: 1, failed: 0 })
    expect(confirmed).toEqual([
      {
        orderId: ORDER_ID,
        method: "mpesa",
        receiptNumber: "MPESA-123",
      },
    ])
    expect(sentFences).toEqual([
      {
        id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
        attempts: 2,
        leaseAt: NEW_LEASE_AT,
      },
    ])
  })

  test("skips dispatch when start_payment_outbox_attempt refuses start or returns null lease", async () => {
    let dispatched = false
    let marked = false

    const res = await Effect.runPromise(
      drainPaymentOutboxEffect(10, {
        claimOutbox: () =>
          Promise.resolve([
            makeOutboxRow({ id: "row-not-started" }),
            makeOutboxRow({ id: "row-null-lease" }),
          ]),
        startAttempt: id =>
          Promise.resolve(
            id === "row-not-started"
              ? {
                  started: false,
                  attempts: 5,
                  lease_expires_at: NEW_LEASE_AT,
                }
              : {
                  started: true,
                  attempts: 1,
                  lease_expires_at: null,
                },
          ),
        sendConfirmation: () => {
          dispatched = true
          return Promise.resolve()
        },
        markSent: () => {
          marked = true
          return Promise.resolve(true)
        },
      }),
    )

    expect(res).toEqual({ claimed: 2, sent: 0, failed: 0 })
    expect(dispatched).toBe(false)
    expect(marked).toBe(false)
  })

  test("marks late_payment_refund_required as sent after delivering staff alert without sending customer receipt", async () => {
    const sentIds: string[] = []
    const alertedIds: string[] = []
    let emailCalled = false

    const res = await Effect.runPromise(
      drainPaymentOutboxEffect(10, {
        claimOutbox: () =>
          Promise.resolve([
            makeOutboxRow({ event_type: "late_payment_refund_required" }),
          ]),
        startAttempt: () =>
          Promise.resolve({
            started: true,
            attempts: 1,
            lease_expires_at: NEW_LEASE_AT,
          }),
        sendConfirmation: () => {
          emailCalled = true
          return Promise.resolve()
        },
        sendLatePaymentAlert: row => {
          alertedIds.push(row.id)
          return Promise.resolve()
        },
        markSent: id => {
          sentIds.push(id)
          return Promise.resolve(true)
        },
      }),
    )

    expect(res).toEqual({ claimed: 1, sent: 1, failed: 0 })
    expect(emailCalled).toBe(false)
    expect(alertedIds).toEqual(["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"])
    expect(sentIds).toEqual(["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"])

    const retriedIds: string[] = []
    const retryRes = await Effect.runPromise(
      drainPaymentOutboxEffect(10, {
        claimOutbox: () =>
          Promise.resolve([
            makeOutboxRow({ event_type: "late_payment_refund_required" }),
          ]),
        startAttempt: () =>
          Promise.resolve({
            started: true,
            attempts: 1,
            lease_expires_at: NEW_LEASE_AT,
          }),
        sendLatePaymentAlert: () => Promise.reject(new Error("Alert failed")),
        markRetryOrFailed: id => {
          retriedIds.push(id)
          return Promise.resolve()
        },
      }),
    )
    expect(retryRes).toEqual({ claimed: 1, sent: 0, failed: 1 })
    expect(retriedIds).toEqual(["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"])
  })

  test("schedules exponential backoff retry on transient failure and marks failed at max attempts", async () => {
    const originalNow = Date.now
    const fixedNow = Date.parse("2026-12-05T00:00:00.000Z")
    Date.now = () => fixedNow

    const retries: Array<{
      id: string
      status: "pending" | "failed"
      nextAttemptAt: string
      lastError: string
      claimAttempts: number
      expectedLeaseAt: string
    }> = []

    try {
      const res = await Effect.runPromise(
        drainPaymentOutboxEffect(10, {
          claimOutbox: () =>
            Promise.resolve([
              makeOutboxRow({ id: "row-retry", attempts: 1 }),
              makeOutboxRow({ id: "row-dead", attempts: 4 }),
            ]),
          startAttempt: id =>
            Promise.resolve({
              started: true,
              attempts: id === "row-retry" ? 2 : 5,
              lease_expires_at: NEW_LEASE_AT,
            }),
          fetchOrder: id =>
            Promise.resolve({
              id,
              user_id: null,
              contact_email: "buyer@example.com",
              amount_due_now: 4500,
            }),
          sendConfirmation: () => Promise.reject(new Error("Resend timeout")),
          markRetryOrFailed: (
            id,
            status,
            nextAttemptAt,
            lastError,
            claimAttempts,
            expectedLeaseAt,
          ) => {
            retries.push({
              id,
              status,
              nextAttemptAt,
              lastError,
              claimAttempts,
              expectedLeaseAt,
            })
            return Promise.resolve()
          },
        }),
      )

      expect(res).toEqual({ claimed: 2, sent: 0, failed: 2 })
      expect(retries).toEqual([
        {
          id: "row-retry",
          status: "pending",
          nextAttemptAt: new Date(fixedNow + 60_000).toISOString(),
          lastError: "Resend timeout",
          claimAttempts: 2,
          expectedLeaseAt: NEW_LEASE_AT,
        },
        {
          id: "row-dead",
          status: "failed",
          nextAttemptAt: new Date(fixedNow + 480_000).toISOString(),
          lastError: "Resend timeout",
          claimAttempts: 5,
          expectedLeaseAt: NEW_LEASE_AT,
        },
      ])
    } finally {
      Date.now = originalNow
    }
  })

  test("preserves batch isolation and surfaces SupabaseQueryError when markRetryOrFailed throws", async () => {
    const sentIds: string[] = []

    const error = await Effect.runPromise(
      Effect.flip(
        drainPaymentOutboxEffect(10, {
          claimOutbox: () =>
            Promise.resolve([
              makeOutboxRow({ id: "row-fail-mark", attempts: 0 }),
              makeOutboxRow({ id: "row-ok-after", attempts: 0 }),
            ]),
          startAttempt: () =>
            Promise.resolve({
              started: true,
              attempts: 1,
              lease_expires_at: NEW_LEASE_AT,
            }),
          fetchOrder: id =>
            Promise.resolve({
              id,
              user_id: null,
              contact_email: "buyer@example.com",
              amount_due_now: 4500,
            }),
          sendConfirmation: (() => {
            let count = 0
            return () => {
              count += 1
              if (count === 1) {
                return Promise.reject(new Error("Resend down"))
              }
              return Promise.resolve()
            }
          })(),
          markRetryOrFailed: () =>
            Promise.reject(new Error("outbox update failed")),
          markSent: id => {
            sentIds.push(id)
            return Promise.resolve(true)
          },
        }),
      ),
    )

    expect(error._tag).toBe("SupabaseQueryError")
    expect(error.message).toContain("outbox update failed")
    expect(sentIds).toEqual(["row-ok-after"])
  })

  test("surfaces markSent persistence error separately without calling markRetryOrFailed", async () => {
    let retryCalled = false
    const error = await Effect.runPromise(
      Effect.flip(
        drainPaymentOutboxEffect(10, {
          claimOutbox: () => Promise.resolve([makeOutboxRow()]),
          startAttempt: () =>
            Promise.resolve({
              started: true,
              attempts: 1,
              lease_expires_at: NEW_LEASE_AT,
            }),
          fetchOrder: id =>
            Promise.resolve({
              id,
              user_id: null,
              contact_email: "buyer@example.com",
              amount_due_now: 4500,
            }),
          sendConfirmation: () => Promise.resolve(),
          markSent: () => Promise.reject(new Error("markSent DB failure")),
          markRetryOrFailed: () => {
            retryCalled = true
            return Promise.resolve()
          },
        }),
      ),
    )

    expect(error._tag).toBe("SupabaseQueryError")
    expect(error.message).toContain("markSent DB failure")
    expect(retryCalled).toBe(false)
  })

  test("does not count outbox row as sent when lease claim was lost", async () => {
    const res = await Effect.runPromise(
      drainPaymentOutboxEffect(10, {
        claimOutbox: () => Promise.resolve([makeOutboxRow()]),
        startAttempt: () =>
          Promise.resolve({
            started: true,
            attempts: 1,
            lease_expires_at: NEW_LEASE_AT,
          }),
        fetchOrder: id =>
          Promise.resolve({
            id,
            user_id: null,
            contact_email: "buyer@example.com",
            amount_due_now: 4500,
          }),
        sendConfirmation: () => Promise.resolve(),
        markSent: () => Promise.resolve(false),
      }),
    )

    expect(res).toEqual({ claimed: 1, sent: 0, failed: 0 })
  })

  test("markRetryOrFailed keeps 0-row fenced match distinct from DB error and skips without incrementing failed", async () => {
    const sentIds: string[] = []
    const res = await Effect.runPromise(
      drainPaymentOutboxEffect(10, {
        claimOutbox: () =>
          Promise.resolve([
            makeOutboxRow({ id: "row-claim-lost", attempts: 1 }),
            makeOutboxRow({ id: "row-ok", attempts: 0 }),
          ]),
        startAttempt: id =>
          Promise.resolve({
            started: true,
            attempts: id === "row-claim-lost" ? 2 : 1,
            lease_expires_at: NEW_LEASE_AT,
          }),
        fetchOrder: id =>
          Promise.resolve({
            id,
            user_id: null,
            contact_email: "buyer@example.com",
            amount_due_now: 4500,
          }),
        sendConfirmation: (() => {
          let count = 0
          return () => {
            count += 1
            if (count === 1) return Promise.reject(new Error("Resend down"))
            return Promise.resolve()
          }
        })(),
        markRetryOrFailed: () => Promise.resolve(false),
        markSent: id => {
          sentIds.push(id)
          return Promise.resolve(true)
        },
      }),
    )

    expect(res).toEqual({ claimed: 2, sent: 1, failed: 0 })
    expect(sentIds).toEqual(["row-ok"])
  })

  test("counts rejected start_payment_outbox_attempt RPC as row failure, skips dispatch, continues batch, and reports error", async () => {
    const dispatchedIds: string[] = []
    const sentIds: string[] = []
    let markRetryCalled = false

    const error = await Effect.runPromise(
      Effect.flip(
        drainPaymentOutboxEffect(10, {
          claimOutbox: () =>
            Promise.resolve([
              makeOutboxRow({ id: "row-start-err", attempts: 1 }),
              makeOutboxRow({ id: "row-ok-after-start-err", attempts: 0 }),
            ]),
          startAttempt: id =>
            id === "row-start-err"
              ? Promise.reject(
                  new Error("start_payment_outbox_attempt RPC failed"),
                )
              : Promise.resolve({
                  started: true,
                  attempts: 1,
                  lease_expires_at: NEW_LEASE_AT,
                }),
          fetchOrder: id =>
            Promise.resolve({
              id,
              user_id: null,
              contact_email: "buyer@example.com",
              amount_due_now: 4500,
            }),
          sendConfirmation: order => {
            dispatchedIds.push(order.id)
            return Promise.resolve()
          },
          markSent: id => {
            sentIds.push(id)
            return Promise.resolve(true)
          },
          markRetryOrFailed: () => {
            markRetryCalled = true
            return Promise.resolve(true)
          },
        }),
      ),
    )

    expect(error._tag).toBe("SupabaseQueryError")
    expect(error.message).toContain("1 outbox attempt start(s) failed")
    expect(error.message).toContain("start_payment_outbox_attempt RPC failed")
    expect(sentIds).toEqual(["row-ok-after-start-err"])
    expect(dispatchedIds).toHaveLength(1)
    expect(markRetryCalled).toBe(false)
  })

  test("real drain-to-sender blocks delivery and leaves outbox pending when reserve_receipt_resend lease is active", async () => {
    const originalFetch = globalThis.fetch
    const originalResendKey = process.env.RESEND_API_KEY
    process.env.RESEND_API_KEY = "re_test_key"
    let resendCalled = false
    let claimNotificationSendCalled = false
    const retries: Array<{
      id: string
      status: "pending" | "failed"
      lastError: string
    }> = []

    globalThis.fetch = Object.assign(
      (input: string | URL | Request) => {
        const url =
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.href
              : input.url
        if (url.includes("api.resend.com")) {
          resendCalled = true
          return Promise.resolve(
            new Response(JSON.stringify({ id: "msg-unexpected" }), {
              status: 200,
            }),
          )
        }
        if (url.includes("/rest/v1/vw_order_receipts")) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                id: ORDER_ID,
                order_number: "ORD-123",
                subtotal: 4000,
                shipping_cost: 500,
                total_due: 4500,
                balance_due: 0,
                bag_type: "standard",
                customer_email: "buyer@example.com",
                customer_first_name: "Ada",
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
          )
        }
        if (url.includes("/rest/v1/vw_order_items")) {
          return Promise.resolve(
            new Response(
              JSON.stringify([
                {
                  product_name: "Pixel 9",
                  quantity: 1,
                  line_total: 4000,
                },
              ]),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
          )
        }
        if (url.includes("/rest/v1/rpc/email_has_account")) {
          return Promise.resolve(
            new Response(JSON.stringify(false), {
              status: 200,
              headers: { "Content-Type": "application/json" },
            }),
          )
        }
        if (url.includes("/rest/v1/notification_log")) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                id: "log-1",
                status: "pending",
                resend_count: 1,
                last_attempt_at: "2026-12-05T00:00:00.000Z",
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
          )
        }
        if (url.includes("/rest/v1/rpc/claim_notification_send")) {
          claimNotificationSendCalled = true
          return Promise.resolve(
            new Response(
              JSON.stringify([{ claimed: false, lease_token: null }]),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
          )
        }
        return Promise.resolve(new Response("{}", { status: 200 }))
      },
      { preconnect: originalFetch.preconnect },
    )

    try {
      const res = await Effect.runPromise(
        drainPaymentOutboxEffect(10, {
          claimOutbox: () =>
            Promise.resolve([makeOutboxRow({ id: "row-leased", attempts: 1 })]),
          startAttempt: () =>
            Promise.resolve({
              started: true,
              attempts: 2,
              lease_expires_at: NEW_LEASE_AT,
            }),
          fetchOrder: id =>
            Promise.resolve({
              id,
              user_id: null,
              contact_email: "buyer@example.com",
              amount_due_now: 4500,
            }),
          markRetryOrFailed: (id, status, _nextAttemptAt, lastError) => {
            retries.push({ id, status, lastError })
            return Promise.resolve(true)
          },
        }),
      )

      expect(res).toEqual({ claimed: 1, sent: 0, failed: 1 })
      expect(claimNotificationSendCalled).toBe(true)
      expect(resendCalled).toBe(false)
      expect(retries).toHaveLength(1)
      expect(retries[0]?.id).toBe("row-leased")
      expect(retries[0]?.status).toBe("pending")
      expect(retries[0]?.lastError).toContain(
        "Notification send lease declined",
      )
    } finally {
      globalThis.fetch = originalFetch
      if (originalResendKey === undefined)
        Reflect.deleteProperty(process.env, "RESEND_API_KEY")
      else process.env.RESEND_API_KEY = originalResendKey
    }
  })

  test("defaultSendLatePaymentAlert sends staff email and retries outbox on provider rejection", async () => {
    const originalFetch = globalThis.fetch
    const originalResendKey = process.env.RESEND_API_KEY
    process.env.RESEND_API_KEY = "re_test_key"

    let resendResult: {
      data: { id: string } | null
      error: { name?: string; message?: string; statusCode?: number } | null
    } = { data: { id: "msg-late-1" }, error: null }
    const resendSpy = spyOn(resend.emails, "send").mockImplementation(() =>
      Promise.resolve(resendResult as never),
    )
    const sentIds: string[] = []
    const retries: Array<{
      id: string
      status: "pending" | "failed"
      lastError: string
    }> = []

    globalThis.fetch = Object.assign(
      (input: string | URL | Request) => {
        const url =
          typeof input === "string"
            ? input
            : input instanceof URL
              ? input.href
              : input.url
        if (url.includes("/rest/v1/notification_log")) {
          return Promise.resolve(
            new Response(
              JSON.stringify({
                id: "log-late-1",
                status: "pending",
                resend_count: 0,
                last_attempt_at: null,
                last_error: null,
                resend_reserved_at: null,
              }),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
          )
        }
        if (url.includes("/rest/v1/rpc/claim_notification_send")) {
          return Promise.resolve(
            new Response(
              JSON.stringify([{ claimed: true, lease_token: "lease-late-1" }]),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
          )
        }
        return Promise.resolve(new Response("{}", { status: 200 }))
      },
      { preconnect: originalFetch.preconnect },
    )

    try {
      const okRes = await Effect.runPromise(
        drainPaymentOutboxEffect(10, {
          claimOutbox: () =>
            Promise.resolve([
              makeOutboxRow({
                id: "row-late-ok",
                event_type: "late_payment_refund_required",
                payload: { gateway_tx_id: "ws_CO_LATE_OK" },
              }),
            ]),
          startAttempt: () =>
            Promise.resolve({
              started: true,
              attempts: 1,
              lease_expires_at: NEW_LEASE_AT,
            }),
          markSent: id => {
            sentIds.push(id)
            return Promise.resolve(true)
          },
          markRetryOrFailed: (id, status, _nextAttemptAt, lastError) => {
            retries.push({ id, status, lastError })
            return Promise.resolve(true)
          },
        }),
      )

      expect(okRes).toEqual({ claimed: 1, sent: 1, failed: 0 })
      expect(sentIds).toEqual(["row-late-ok"])
      expect(retries).toHaveLength(0)

      resendResult = {
        data: null,
        error: {
          name: "validation_error",
          message: "Resend rejected alert",
          statusCode: 400,
        },
      }
      const failRes = await Effect.runPromise(
        drainPaymentOutboxEffect(10, {
          claimOutbox: () =>
            Promise.resolve([
              makeOutboxRow({
                id: "row-late-fail",
                event_type: "late_payment_refund_required",
                payload: { gateway_tx_id: "ws_CO_LATE_FAIL" },
              }),
            ]),
          startAttempt: () =>
            Promise.resolve({
              started: true,
              attempts: 1,
              lease_expires_at: NEW_LEASE_AT,
            }),
          markSent: id => {
            sentIds.push(id)
            return Promise.resolve(true)
          },
          markRetryOrFailed: (id, status, _nextAttemptAt, lastError) => {
            retries.push({ id, status, lastError })
            return Promise.resolve(true)
          },
        }),
      )

      expect(failRes).toEqual({ claimed: 1, sent: 0, failed: 1 })
      expect(retries).toHaveLength(1)
      expect(retries[0]?.id).toBe("row-late-fail")
      expect(retries[0]?.status).toBe("pending")
      expect(retries[0]?.lastError).toContain("Resend rejected alert")

      Reflect.deleteProperty(process.env, "RESEND_API_KEY")
      const unconfiguredRetries: Array<{
        id: string
        status: "pending" | "failed"
        nextAttemptAt: string
        claimAttempts: number
        lastError: string
      }> = []
      const unconfiguredSentIds: string[] = []

      const unconfiguredRetryRes = await Effect.runPromise(
        drainPaymentOutboxEffect(10, {
          claimOutbox: () =>
            Promise.resolve([
              makeOutboxRow({
                id: "row-late-nokey-1",
                event_type: "late_payment_refund_required",
                attempts: 0,
                payload: { gateway_tx_id: "ws_CO_NOKEY_1" },
              }),
              makeOutboxRow({
                id: "row-late-nokey-cap",
                event_type: "late_payment_refund_required",
                attempts: 4,
                payload: { gateway_tx_id: "ws_CO_NOKEY_CAP" },
              }),
            ]),
          startAttempt: id =>
            Promise.resolve({
              started: true,
              attempts: id === "row-late-nokey-cap" ? 5 : 1,
              lease_expires_at: NEW_LEASE_AT,
            }),
          markSent: id => {
            unconfiguredSentIds.push(id)
            return Promise.resolve(true)
          },
          markRetryOrFailed: (
            id,
            status,
            nextAttemptAt,
            lastError,
            claimAttempts,
          ) => {
            unconfiguredRetries.push({
              id,
              status,
              nextAttemptAt,
              claimAttempts,
              lastError,
            })
            return Promise.resolve(true)
          },
        }),
      )

      expect(unconfiguredRetryRes).toEqual({ claimed: 2, sent: 0, failed: 2 })
      expect(unconfiguredSentIds).toHaveLength(0)
      expect(unconfiguredRetries[0]?.status).toBe("pending")
      expect(unconfiguredRetries[0]?.claimAttempts).toBe(1)
      expect(
        Date.parse(unconfiguredRetries[0]?.nextAttemptAt ?? ""),
      ).toBeGreaterThan(Date.now())
      expect(unconfiguredRetries[0]?.lastError).toContain(
        "Email is not configured",
      )
      expect(unconfiguredRetries[1]?.status).toBe("failed")
      expect(unconfiguredRetries[1]?.claimAttempts).toBe(5)
    } finally {
      resendSpy.mockRestore()
      globalThis.fetch = originalFetch
      if (originalResendKey === undefined)
        Reflect.deleteProperty(process.env, "RESEND_API_KEY")
      else process.env.RESEND_API_KEY = originalResendKey
    }
  })

  test("drainPaymentOutboxEffect surfaces persistence errors even when error message is empty", async () => {
    const retryErr = await Effect.runPromise(
      drainPaymentOutboxEffect(10, {
        claimOutbox: () =>
          Promise.resolve([makeOutboxRow({ id: "row-empty-retry-err" })]),
        startAttempt: () =>
          Promise.resolve({
            started: true,
            attempts: 1,
            lease_expires_at: NEW_LEASE_AT,
          }),
        fetchOrder: id =>
          Promise.resolve({
            id,
            user_id: null,
            contact_email: "buyer@example.com",
            amount_due_now: 4500,
          }),
        sendConfirmation: () => Promise.reject(new Error("send failed")),
        markRetryOrFailed: () => Promise.reject(new Error("")),
      }).pipe(Effect.flip),
    )
    expect(retryErr.code).toBe("OUTBOX_DRAIN")
    expect(retryErr.message).toContain("Outbox persistence failed")

    const sentErr = await Effect.runPromise(
      drainPaymentOutboxEffect(10, {
        claimOutbox: () =>
          Promise.resolve([makeOutboxRow({ id: "row-empty-sent-err" })]),
        startAttempt: () =>
          Promise.resolve({
            started: true,
            attempts: 1,
            lease_expires_at: NEW_LEASE_AT,
          }),
        fetchOrder: id =>
          Promise.resolve({
            id,
            user_id: null,
            contact_email: "buyer@example.com",
            amount_due_now: 4500,
          }),
        sendConfirmation: () => Promise.resolve(),
        markSent: () => Promise.reject(new Error("")),
      }).pipe(Effect.flip),
    )
    expect(sentErr.code).toBe("OUTBOX_DRAIN")
    expect(sentErr.message).toContain("Outbox persistence failed")
  })
})
