import { describe, expect, test } from "bun:test"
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

  test("marks late_payment_refund_required as sent without sending customer receipt", async () => {
    const sentIds: string[] = []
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
        markSent: id => {
          sentIds.push(id)
          return Promise.resolve(true)
        },
      }),
    )

    expect(res).toEqual({ claimed: 1, sent: 1, failed: 0 })
    expect(emailCalled).toBe(false)
    expect(sentIds).toEqual(["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"])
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
})
