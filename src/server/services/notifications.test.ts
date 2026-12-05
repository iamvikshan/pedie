import { describe, expect, test } from "bun:test"
import { Effect, RateLimitError } from "@lib/effect"
import type { PublicPaymentOutboxRow } from "@schemas/supazod"
import {
  drainPaymentOutboxEffect,
  resendPaymentReceiptEffect,
} from "./notifications"

function makeOutboxRow(
  overrides: Partial<PublicPaymentOutboxRow> = {},
): PublicPaymentOutboxRow {
  return {
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    order_id: "11111111-1111-4111-8111-111111111111",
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

describe("notifications service", () => {
  test("rejects paid_refund_required orders before reserving a resend slot", async () => {
    let reserved = false
    const err = await Effect.runPromise(
      Effect.flip(
        resendPaymentReceiptEffect("11111111-1111-4111-8111-111111111111", {
          resolveCaller: () =>
            Promise.resolve({ userId: "user-1", sessionId: null }),
          fetchOrderForReceipt: id =>
            Effect.succeed({
              order: {
                id,
                user_id: "user-1",
                sid: null,
                status: "paid_refund_required" as const,
                contact_email: "buyer@example.com",
                amount_due_now: 4500,
                settled_attempt_id: "22222222-2222-4222-8222-222222222222",
              },
              attempt: {
                method: "mpesa" as const,
                receipt_number: "MPESA-123",
                gateway_tx_id: "ws_CO_123",
              },
            }),
          reserveResendSlot: () => {
            reserved = true
            return Effect.succeed(null)
          },
        }),
      ),
    )

    expect(err._tag).toBe("BadRequestError")
    expect(reserved).toBe(false)
  })

  test("releases resend reservation when email dispatch fails and surfaces cooldown", async () => {
    const released: string[] = []
    const sendErr = await Effect.runPromise(
      Effect.flip(
        resendPaymentReceiptEffect("11111111-1111-4111-8111-111111111111", {
          resolveCaller: () =>
            Promise.resolve({ userId: "user-1", sessionId: null }),
          fetchOrderForReceipt: id =>
            Effect.succeed({
              order: {
                id,
                user_id: "user-1",
                sid: null,
                status: "processing" as const,
                contact_email: "buyer@example.com",
                amount_due_now: 4500,
                settled_attempt_id: "22222222-2222-4222-8222-222222222222",
              },
              attempt: {
                method: "mpesa" as const,
                receipt_number: "MPESA-123",
                gateway_tx_id: "ws_CO_123",
              },
            }),
          reserveResendSlot: () => Effect.succeed("2026-12-05T08:00:00.000Z"),
          releaseResendSlot: (id, token) => {
            released.push(`${id}:${token}`)
            return Promise.resolve()
          },
          sendConfirmation: () => Promise.reject(new Error("Resend down")),
        }),
      ),
    )

    expect(sendErr._tag).toBe("GatewayError")
    expect(released).toEqual([
      "11111111-1111-4111-8111-111111111111:2026-12-05T08:00:00.000Z",
    ])

    const cooldownErr = await Effect.runPromise(
      Effect.flip(
        resendPaymentReceiptEffect("11111111-1111-4111-8111-111111111111", {
          resolveCaller: () =>
            Promise.resolve({ userId: "user-1", sessionId: null }),
          fetchOrderForReceipt: id =>
            Effect.succeed({
              order: {
                id,
                user_id: "user-1",
                sid: null,
                status: "processing" as const,
                contact_email: "buyer@example.com",
                amount_due_now: 4500,
                settled_attempt_id: "22222222-2222-4222-8222-222222222222",
              },
              attempt: {
                method: "mpesa" as const,
                receipt_number: "MPESA-123",
                gateway_tx_id: "ws_CO_123",
              },
            }),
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
})

describe("drainPaymentOutboxEffect", () => {
  test("dispatches payment_receipt confirmation and marks row sent", async () => {
    const sentIds: string[] = []
    const confirmed: Array<{
      orderId: string
      method: string
      receiptNumber: string
    }> = []

    const res = await Effect.runPromise(
      drainPaymentOutboxEffect(10, {
        claimOutbox: () => Promise.resolve([makeOutboxRow()]),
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
        markSent: id => {
          sentIds.push(id)
          return Promise.resolve(true)
        },
      }),
    )

    expect(res).toEqual({ claimed: 1, sent: 1, failed: 0 })
    expect(confirmed).toEqual([
      {
        orderId: "11111111-1111-4111-8111-111111111111",
        method: "mpesa",
        receiptNumber: "MPESA-123",
      },
    ])
    expect(sentIds).toEqual(["aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"])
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
    }> = []

    try {
      const res = await Effect.runPromise(
        drainPaymentOutboxEffect(10, {
          claimOutbox: () =>
            Promise.resolve([
              makeOutboxRow({ id: "row-retry", attempts: 2 }),
              makeOutboxRow({ id: "row-dead", attempts: 5 }),
            ]),
          fetchOrder: id =>
            Promise.resolve({
              id,
              user_id: null,
              contact_email: "buyer@example.com",
              amount_due_now: 4500,
            }),
          sendConfirmation: () => Promise.reject(new Error("Resend timeout")),
          markRetryOrFailed: (id, status, nextAttemptAt, lastError) => {
            retries.push({ id, status, nextAttemptAt, lastError })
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
        },
        {
          id: "row-dead",
          status: "failed",
          nextAttemptAt: new Date(fixedNow + 480_000).toISOString(),
          lastError: "Resend timeout",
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
              makeOutboxRow({ id: "row-fail-mark", attempts: 1 }),
              makeOutboxRow({ id: "row-ok-after", attempts: 1 }),
            ]),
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

  test("does not count outbox row as sent when lease claim was lost", async () => {
    const res = await Effect.runPromise(
      drainPaymentOutboxEffect(10, {
        claimOutbox: () => Promise.resolve([makeOutboxRow()]),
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
