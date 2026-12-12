import { describe, expect, spyOn, test } from "bun:test"
import { resend } from "@lib/email/client"
import React from "react"
import {
  claimPendingSlot,
  dispatchAndRecordEmail,
  EmailSendUncertainError,
  isDefinitiveResendRejection,
  recordOutcome,
  retrySend,
  sendLatePaymentRefundAlert,
  type NotificationLogAdminClient,
} from "./send"

function makeFakeAdmin(
  existingRow: {
    id: string
    status: string
    resend_count: number
    last_attempt_at: string | null
    last_error?: string | null
    resend_reserved_at?: string | null
  } | null,
  claimedRows: { id: string }[] = [{ id: "log-1" }],
  claimError: { code: string; message: string } | null = null,
  updateSequence?: Array<{
    data: { id: string }[]
    error: { code: string; message: string } | null
  }>,
) {
  const upserts: unknown[] = []
  const updates: unknown[] = []
  const filters: [string, string][] = []
  let selectCall = 0
  const update = Object.assign(Promise.resolve({ error: null }), {
    eq(column: string, value: string) {
      filters.push([column, value])
      return update
    },
    select() {
      const next = updateSequence?.[selectCall]
      selectCall += 1
      if (next) {
        return Promise.resolve(next)
      }
      return Promise.resolve({ data: claimedRows, error: claimError })
    },
  })

  const admin: NotificationLogAdminClient = {
    from: () => ({
      select: () => ({
        eq: () => ({
          maybeSingle: () =>
            Promise.resolve({ data: existingRow, error: null }),
        }),
      }),
      upsert: values => {
        upserts.push(values)
        return Promise.resolve({ data: null, error: null })
      },
      update: values => {
        updates.push(values)
        return update
      },
    }),
  }

  return {
    admin,
    upserts,
    updates,
    filters,
  }
}

describe("send.ts resendReserved handling", () => {
  test("claimPendingSlot preserves last_attempt_at when resendReserved is true", async () => {
    const { admin, upserts } = makeFakeAdmin({
      id: "log-1",
      status: "pending",
      resend_count: 1,
      last_attempt_at: "2026-12-05T11:59:00.000Z",
    })

    await claimPendingSlot(admin, {
      dedupeKey: "payment_confirmation:ord-1",
      kind: "payment_confirmation",
      orderId: "ord-1",
      to: "buyer@example.com",
      force: true,
      resendReserved: true,
    })

    expect(upserts).toHaveLength(1)
    expect(upserts[0]).not.toHaveProperty("last_attempt_at")
  })

  test("claimPendingSlot stamps last_attempt_at when resendReserved is false", async () => {
    const { admin, upserts } = makeFakeAdmin({
      id: "log-1",
      status: "sent",
      resend_count: 1,
      last_attempt_at: "2026-12-05T11:59:00.000Z",
    })

    await claimPendingSlot(admin, {
      dedupeKey: "payment_confirmation:ord-1",
      kind: "payment_confirmation",
      orderId: "ord-1",
      to: "buyer@example.com",
      force: true,
      resendReserved: false,
    })

    expect(upserts).toHaveLength(1)
    expect(upserts[0]).toHaveProperty("last_attempt_at")
  })

  test("claimPendingSlot automatic path uses claim_notification_send and distinguishes sent vs declined lease", async () => {
    const { admin } = makeFakeAdmin({
      id: "log-1",
      status: "pending",
      resend_count: 0,
      last_attempt_at: null,
    })

    const claimed = await claimPendingSlot(admin, {
      dedupeKey: "payment_confirmation:ord-1",
      kind: "payment_confirmation",
      orderId: "11111111-1111-4111-8111-111111111111",
      to: "buyer@example.com",
      force: false,
      resendReserved: false,
      claimNotificationSend: () =>
        Promise.resolve({ claimed: true, lease_token: "lease-abc" }),
    })
    expect(claimed.claimed).toBe(true)
    expect(claimed.leaseToken).toBe("lease-abc")

    const { admin: sentAdmin } = makeFakeAdmin({
      id: "log-1",
      status: "sent",
      resend_count: 0,
      last_attempt_at: "2026-12-05T11:59:00.000Z",
    })
    const alreadySent = await claimPendingSlot(sentAdmin, {
      dedupeKey: "payment_confirmation:ord-1",
      kind: "payment_confirmation",
      orderId: "11111111-1111-4111-8111-111111111111",
      to: "buyer@example.com",
      force: false,
      resendReserved: false,
      claimNotificationSend: () =>
        Promise.resolve({ claimed: false, lease_token: null }),
    })
    expect(alreadySent.claimed).toBe(false)
    expect(alreadySent.leaseToken).toBeNull()

    const declinedErr = await claimPendingSlot(admin, {
      dedupeKey: "payment_confirmation:ord-1",
      kind: "payment_confirmation",
      orderId: "11111111-1111-4111-8111-111111111111",
      to: "buyer@example.com",
      force: false,
      resendReserved: false,
      claimNotificationSend: () =>
        Promise.resolve({ claimed: false, lease_token: null }),
    }).catch((err: unknown) => err)
    expect(declinedErr).toEqual(
      new Error(
        "Notification send lease declined for payment_confirmation:ord-1",
      ),
    )
  })

  test.each([true, false])(
    "recordOutcome completes only a successful reserved resend and clears lease (succeeded=%s)",
    async succeeded => {
      const { admin, updates, filters } = makeFakeAdmin(null)

      const token = "2026-12-05T11:59:00.123456+00:00"
      await recordOutcome(admin, {
        dedupeKey: "payment_confirmation:ord-1",
        succeeded,
        finishedAt: "2026-12-05T12:00:00.000Z",
        messageId: succeeded ? "msg-1" : null,
        lastError: succeeded ? null : "Resend down",
        attemptsUsed: 3,
        existing: {
          id: "log-1",
          status: "pending",
          resend_count: 1,
          last_attempt_at: "2026-12-05T11:59:00.000Z",
        },
        force: true,
        reservationToken: token,
        leaseToken: "lease-1",
      })

      expect(updates).toHaveLength(1)
      expect(updates[0]).not.toHaveProperty("resend_count")
      expect(updates[0]).not.toHaveProperty("last_attempt_at")
      expect(filters).toEqual([
        ["dedupe_key", "payment_confirmation:ord-1"],
        ["resend_reserved_at", token],
        ["lease_token", "lease-1"],
      ])
      if (succeeded) {
        expect(updates[0]).toMatchObject({
          status: "sent",
          resend_reserved_at: null,
          send_lease_expires_at: null,
          lease_token: null,
        })
      } else {
        expect(updates[0]).not.toHaveProperty("resend_reserved_at")
        expect(updates[0]).toMatchObject({
          status: "failed",
          last_error: "definitive_rejection: Resend down",
          send_lease_expires_at: null,
          lease_token: null,
        })
      }
    },
  )

  test("recordOutcome throws lease_lost when 0 rows match a leased update", async () => {
    const { admin } = makeFakeAdmin(null, [])

    const err = await recordOutcome(admin, {
      dedupeKey: "payment_confirmation:ord-1",
      succeeded: true,
      finishedAt: "2026-12-05T12:00:00.000Z",
      messageId: "msg-1",
      lastError: null,
      attemptsUsed: 1,
      existing: null,
      force: false,
      reservationToken: null,
      leaseToken: "lease-expired",
      sleep: () => Promise.resolve(),
    }).catch((e: unknown) => e)

    expect(err).toBeInstanceOf(EmailSendUncertainError)
    if (err instanceof EmailSendUncertainError) {
      expect(err.code).toBe("lease_lost")
    }
  })

  test("recordOutcome retries DB write error and throws record_outcome_failed", async () => {
    const { admin } = makeFakeAdmin(null, [], {
      code: "40001",
      message: "db write failed",
    })

    const err = await recordOutcome(admin, {
      dedupeKey: "payment_confirmation:ord-1",
      succeeded: true,
      finishedAt: "2026-12-05T12:00:00.000Z",
      messageId: "msg-1",
      lastError: null,
      attemptsUsed: 1,
      existing: null,
      force: false,
      reservationToken: null,
      leaseToken: "lease-1",
      sleep: () => Promise.resolve(),
    }).catch((e: unknown) => e)

    expect(err).toBeInstanceOf(EmailSendUncertainError)
    if (err instanceof EmailSendUncertainError) {
      expect(err.code).toBe("record_outcome_failed")
    }
  })

  test("recordOutcome increments resend_count when force is true and resendReserved is false", async () => {
    const { admin, updates } = makeFakeAdmin(null)

    await recordOutcome(admin, {
      dedupeKey: "payment_confirmation:ord-1",
      succeeded: true,
      finishedAt: "2026-12-05T12:00:00.000Z",
      messageId: "msg-1",
      lastError: null,
      attemptsUsed: 1,
      existing: {
        id: "log-1",
        status: "sent",
        resend_count: 1,
        last_attempt_at: "2026-12-05T11:59:00.000Z",
      },
      force: true,
      reservationToken: null,
    })

    expect(updates).toHaveLength(1)
    expect(updates[0]).toMatchObject({
      status: "sent",
      resend_count: 2,
    })
  })

  test("claimPendingSlot scopes update by resend_reserved_at and lease_token when provided", async () => {
    const { admin, upserts, updates, filters } = makeFakeAdmin({
      id: "log-1",
      status: "pending",
      resend_count: 1,
      last_attempt_at: "2026-12-05T11:59:00.000Z",
    })
    const token = "2026-12-05T11:59:00.123456+00:00"

    await claimPendingSlot(admin, {
      dedupeKey: "payment_confirmation:ord-1",
      kind: "payment_confirmation",
      orderId: "ord-1",
      to: "buyer@example.com",
      force: true,
      resendReserved: true,
      reservationToken: token,
      leaseToken: "lease-1",
    })

    expect(upserts).toHaveLength(0)
    expect(updates).toHaveLength(1)
    expect(filters).toEqual([
      ["dedupe_key", "payment_confirmation:ord-1"],
      ["resend_reserved_at", token],
      ["lease_token", "lease-1"],
    ])
  })

  test("claimPendingSlot returns claimed=false when token-scoped update matches no row", async () => {
    const { admin } = makeFakeAdmin(
      {
        id: "log-1",
        status: "sent",
        resend_count: 2,
        last_attempt_at: "2026-12-05T11:59:00.000Z",
      },
      [],
    )
    const token = "2026-12-05T11:59:00.123456+00:00"

    const res = await claimPendingSlot(admin, {
      dedupeKey: "payment_confirmation:ord-1",
      kind: "payment_confirmation",
      orderId: "ord-1",
      to: "buyer@example.com",
      force: true,
      resendReserved: true,
      reservationToken: token,
    })

    expect(res.claimed).toBe(false)
  })

  test("claimPendingSlot throws when token-scoped update returns a database error", async () => {
    const { admin } = makeFakeAdmin(
      {
        id: "log-1",
        status: "pending",
        resend_count: 1,
        last_attempt_at: "2026-12-05T11:59:00.000Z",
      },
      [],
      { code: "08006", message: "connection lost" },
    )

    const err = await claimPendingSlot(admin, {
      dedupeKey: "payment_confirmation:ord-1",
      kind: "payment_confirmation",
      orderId: "ord-1",
      to: "buyer@example.com",
      force: true,
      resendReserved: true,
      reservationToken: "2026-12-05T11:59:00.123456+00:00",
    }).catch((error: unknown) => error)

    expect(err).toEqual(
      new Error("Failed to claim email slot: connection lost"),
    )
  })

  test("retrySend throws send_timeout when deadline is exhausted before or during backoff without calling sendEmail", async () => {
    let calls = 0
    const errZero = await retrySend(
      "buyer@example.com",
      "Subject",
      React.createElement("div"),
      "dedupe-1",
      0,
      {
        sendEmail: () => {
          calls += 1
          return Promise.resolve({ data: { id: "msg-1" }, error: null })
        },
        sleep: () => Promise.resolve(),
      },
    ).catch((e: unknown) => e)

    expect(calls).toBe(0)
    expect(errZero).toBeInstanceOf(EmailSendUncertainError)
    if (errZero instanceof EmailSendUncertainError) {
      expect(errZero.code).toBe("send_timeout")
    }

    let backoffCalls = 0
    let fakeNow = 1000
    const errDuringBackoff = await retrySend(
      "buyer@example.com",
      "Subject",
      React.createElement("div"),
      "dedupe-2",
      15,
      {
        now: () => fakeNow,
        sendEmail: () => {
          backoffCalls += 1
          return Promise.resolve({
            data: null,
            error: {
              name: "internal_server_error",
              message: "500",
              statusCode: 500,
            },
          })
        },
        sleep: () => {
          fakeNow += 25
          return Promise.resolve()
        },
      },
    ).catch((e: unknown) => e)

    expect(backoffCalls).toBe(1)
    expect(errDuringBackoff).toBeInstanceOf(EmailSendUncertainError)
    if (errDuringBackoff instanceof EmailSendUncertainError) {
      expect(errDuringBackoff.code).toBe("send_timeout")
      expect(errDuringBackoff.attemptsUsed).toBe(1)
    }
  })

  test("isDefinitiveResendRejection distinguishes definitive 4xx from transient 408/429/5xx", () => {
    expect(isDefinitiveResendRejection({ statusCode: 400 })).toBe(true)
    expect(isDefinitiveResendRejection({ statusCode: 422 })).toBe(true)
    expect(isDefinitiveResendRejection({ statusCode: 404 })).toBe(true)
    expect(isDefinitiveResendRejection({ name: "validation_error" })).toBe(true)

    expect(isDefinitiveResendRejection({ statusCode: 408 })).toBe(false)
    expect(isDefinitiveResendRejection({ statusCode: 409 })).toBe(false)
    expect(isDefinitiveResendRejection({ statusCode: 429 })).toBe(false)
    expect(isDefinitiveResendRejection({ statusCode: 500 })).toBe(false)
    expect(isDefinitiveResendRejection({ statusCode: 503 })).toBe(false)
    expect(isDefinitiveResendRejection({ name: "rate_limit_exceeded" })).toBe(
      false,
    )
  })

  test("dispatchAndRecordEmail clears lease on definitive 4xx rejection and skips retries", async () => {
    const { admin, updates } = makeFakeAdmin(null)
    let sendCalls = 0
    const seenKeys: string[] = []

    const err = await dispatchAndRecordEmail(
      admin,
      {
        to: "buyer@example.com",
        subject: "Receipt",
        react: React.createElement("div"),
        kind: "payment_confirmation",
        dedupeKey: "payment_confirmation:ord-1",
        orderId: "ord-1",
        force: false,
      },
      null,
      "lease-1",
      {
        sendEmail: (_payload, opts) => {
          sendCalls += 1
          seenKeys.push(opts.idempotencyKey)
          return Promise.resolve({
            data: null,
            error: {
              name: "validation_error",
              message: "Invalid recipient",
              statusCode: 422,
            },
          })
        },
        sleep: () => Promise.resolve(),
      },
    ).catch((e: unknown) => e)

    expect(sendCalls).toBe(1)
    expect(seenKeys).toEqual(["payment_confirmation:ord-1"])
    expect(err).toBeInstanceOf(Error)
    expect(err).not.toBeInstanceOf(EmailSendUncertainError)
    expect(updates).toHaveLength(1)
    expect(updates[0]).toMatchObject({
      status: "failed",
      send_lease_expires_at: null,
      lease_token: null,
    })
  })

  test("dispatchAndRecordEmail preserves lease and pending status on 5xx, 429, and network throws", async () => {
    for (const mode of ["500", "429", "throw"] as const) {
      const { admin, updates } = makeFakeAdmin(null)
      let sendCalls = 0
      const seenKeys: string[] = []

      const err = await dispatchAndRecordEmail(
        admin,
        {
          to: "buyer@example.com",
          subject: "Receipt",
          react: React.createElement("div"),
          kind: "payment_confirmation",
          dedupeKey: "payment_confirmation:ord-1",
          orderId: "ord-1",
          force: true,
          reservationToken: "res-tok-1",
        },
        {
          id: "log-1",
          status: "pending",
          resend_count: 1,
          last_attempt_at: "2026-12-05T11:59:00.000Z",
        },
        "lease-1",
        {
          sendEmail: (_payload, opts) => {
            sendCalls += 1
            seenKeys.push(opts.idempotencyKey)
            if (mode === "throw") {
              return Promise.reject(new Error("ECONNRESET"))
            }
            return Promise.resolve({
              data: null,
              error: {
                name:
                  mode === "429"
                    ? "rate_limit_exceeded"
                    : "internal_server_error",
                message: `HTTP ${mode}`,
                statusCode: Number(mode),
              },
            })
          },
          sleep: () => Promise.resolve(),
        },
      ).catch((e: unknown) => e)

      expect(sendCalls).toBe(3)
      expect(seenKeys).toEqual([
        "payment_confirmation:ord-1:res-tok-1",
        "payment_confirmation:ord-1:res-tok-1",
        "payment_confirmation:ord-1:res-tok-1",
      ])
      expect(err).toBeInstanceOf(EmailSendUncertainError)
      if (err instanceof EmailSendUncertainError) {
        expect(err.code).toBe("send_uncertain")
      }
      expect(updates).toHaveLength(1)
      expect(updates[0]).toMatchObject({ status: "pending" })
      expect(updates[0]).not.toHaveProperty("send_lease_expires_at")
      expect(updates[0]).not.toHaveProperty("lease_token")
    }
  })

  test("dispatchAndRecordEmail surfaces both send and recordOutcome errors when both fail", async () => {
    const { admin } = makeFakeAdmin(null, [], {
      code: "40001",
      message: "outcome db unavailable",
    })

    const originalConsoleError = console.error
    console.error = () => {}
    try {
      const err = await dispatchAndRecordEmail(
        admin,
        {
          to: "buyer@example.com",
          subject: "Receipt",
          react: React.createElement("div"),
          kind: "payment_confirmation",
          dedupeKey: "payment_confirmation:ord-1",
          orderId: "ord-1",
          force: false,
        },
        null,
        "lease-1",
        {
          sendEmail: () =>
            Promise.resolve({
              data: null,
              error: {
                name: "validation_error",
                message: "Bad recipient",
                statusCode: 400,
              },
            }),
          sleep: () => Promise.resolve(),
        },
      ).catch((e: unknown) => e)

      expect(err).toBeInstanceOf(EmailSendUncertainError)
      if (err instanceof EmailSendUncertainError) {
        expect(err.code).toBe("record_outcome_failed")
        expect(err.definitiveRejection).toBe(true)
        expect(err.message).toContain("Bad recipient")
        expect(err.message).toContain("outcome write also failed")
      }
    } finally {
      console.error = originalConsoleError
    }
  })

  test("claimPendingSlot and recordOutcome preserve sent status, provider_message_id, and sent_at on forced resend failure", async () => {
    const existingSent = {
      id: "log-1",
      status: "sent",
      resend_count: 1,
      last_attempt_at: "2026-12-05T11:59:00.000Z",
    }
    const { admin, updates } = makeFakeAdmin(existingSent)
    const token = "2026-12-05T11:59:00.123456+00:00"

    const claim = await claimPendingSlot(admin, {
      dedupeKey: "payment_confirmation:ord-1",
      kind: "payment_confirmation",
      orderId: "ord-1",
      to: "buyer@example.com",
      force: true,
      resendReserved: true,
      reservationToken: token,
      leaseToken: "lease-1",
    })

    expect(claim.claimed).toBe(true)
    expect(updates[0]).not.toHaveProperty("status")

    await recordOutcome(admin, {
      dedupeKey: "payment_confirmation:ord-1",
      succeeded: false,
      finishedAt: "2026-12-05T12:00:00.000Z",
      messageId: null,
      lastError: "Definitive bounce",
      attemptsUsed: 1,
      existing: existingSent,
      force: true,
      reservationToken: token,
      leaseToken: "lease-1",
    })

    expect(updates[1]).not.toHaveProperty("status")
    expect(updates[1]).not.toHaveProperty("provider_message_id")
    expect(updates[1]).not.toHaveProperty("sent_at")
    expect(updates[1]).toMatchObject({
      attempts: 1,
      last_error: "definitive_rejection: Definitive bounce",
      send_lease_expires_at: null,
      lease_token: null,
    })
  })

  test("recordOutcome recovers on 2nd attempt, exhausts retries with 100/250ms backoff, and detects lease_lost mid-retry", async () => {
    const originalWarn = console.warn
    const originalError = console.error
    console.warn = () => {}
    console.error = () => {}
    try {
      // 2nd attempt recovery
      const recoverDelays: number[] = []
      const { admin: recoverAdmin, filters: recoverFilters } = makeFakeAdmin(
        null,
        [{ id: "log-1" }],
        null,
        [
          { data: [], error: { code: "08006", message: "transient" } },
          { data: [{ id: "log-1" }], error: null },
        ],
      )
      await recordOutcome(recoverAdmin, {
        dedupeKey: "payment_confirmation:ord-1",
        succeeded: true,
        finishedAt: "2026-12-05T12:00:00.000Z",
        messageId: "msg-1",
        lastError: null,
        attemptsUsed: 1,
        existing: null,
        force: false,
        reservationToken: "res-1",
        leaseToken: "lease-1",
        sleep: ms => {
          recoverDelays.push(ms)
          return Promise.resolve()
        },
      })
      expect(recoverDelays).toEqual([100])
      expect(recoverFilters).toEqual([
        ["dedupe_key", "payment_confirmation:ord-1"],
        ["resend_reserved_at", "res-1"],
        ["lease_token", "lease-1"],
        ["dedupe_key", "payment_confirmation:ord-1"],
        ["resend_reserved_at", "res-1"],
        ["lease_token", "lease-1"],
      ])

      // Retry exhaustion with [100, 250] backoff
      const exhaustDelays: number[] = []
      const { admin: exhaustAdmin } = makeFakeAdmin(null, [], {
        code: "08006",
        message: "still down",
      })
      const exhaustErr = await recordOutcome(exhaustAdmin, {
        dedupeKey: "payment_confirmation:ord-1",
        succeeded: true,
        finishedAt: "2026-12-05T12:00:00.000Z",
        messageId: "msg-1",
        lastError: null,
        attemptsUsed: 1,
        existing: null,
        force: false,
        reservationToken: null,
        leaseToken: "lease-1",
        sleep: ms => {
          exhaustDelays.push(ms)
          return Promise.resolve()
        },
      }).catch((e: unknown) => e)
      expect(exhaustDelays).toEqual([100, 250])
      expect(exhaustErr).toBeInstanceOf(EmailSendUncertainError)
      if (exhaustErr instanceof EmailSendUncertainError) {
        expect(exhaustErr.code).toBe("record_outcome_failed")
      }

      // Lease lost mid-retry (error on 1st, 0 rows on 2nd)
      const { admin: lostAdmin } = makeFakeAdmin(null, [], null, [
        { data: [], error: { code: "08006", message: "transient" } },
        { data: [], error: null },
      ])
      const lostErr = await recordOutcome(lostAdmin, {
        dedupeKey: "payment_confirmation:ord-1",
        succeeded: true,
        finishedAt: "2026-12-05T12:00:00.000Z",
        messageId: "msg-1",
        lastError: null,
        attemptsUsed: 1,
        existing: null,
        force: false,
        reservationToken: null,
        leaseToken: "lease-1",
        sleep: () => Promise.resolve(),
      }).catch((e: unknown) => e)
      expect(lostErr).toBeInstanceOf(EmailSendUncertainError)
      if (lostErr instanceof EmailSendUncertainError) {
        expect(lostErr.code).toBe("lease_lost")
      }
    } finally {
      console.warn = originalWarn
      console.error = originalError
    }
  })

  test("retrySend treats transient-then-422 as uncertain and records actual attemptsUsed", async () => {
    let calls = 0
    const err = await retrySend(
      "buyer@example.com",
      "Subject",
      React.createElement("div"),
      "dedupe-mixed",
      5000,
      {
        sendEmail: () => {
          calls += 1
          if (calls === 1) {
            return Promise.resolve({
              data: null,
              error: {
                name: "internal_server_error",
                message: "HTTP 500",
                statusCode: 500,
              },
            })
          }
          return Promise.resolve({
            data: null,
            error: {
              name: "validation_error",
              message: "Invalid recipient",
              statusCode: 422,
            },
          })
        },
        sleep: () => Promise.resolve(),
      },
    ).catch((e: unknown) => e)

    expect(calls).toBe(2)
    expect(err).toBeInstanceOf(EmailSendUncertainError)
    if (err instanceof EmailSendUncertainError) {
      expect(err.code).toBe("send_uncertain")
      expect(err.attemptsUsed).toBe(2)
    }
  })

  test("dispatchAndRecordEmail records actual attemptsUsed on timeout and rejects forced send without token", async () => {
    let fakeNow = 1000
    const { admin, updates } = makeFakeAdmin(null)
    const timeoutErr = await dispatchAndRecordEmail(
      admin,
      {
        to: "buyer@example.com",
        subject: "Receipt",
        react: React.createElement("div"),
        kind: "payment_confirmation",
        dedupeKey: "payment_confirmation:ord-1",
        orderId: "ord-1",
        force: false,
      },
      null,
      "lease-1",
      {
        now: () => fakeNow,
        sendEmail: () =>
          Promise.resolve({
            data: null,
            error: {
              name: "internal_server_error",
              message: "HTTP 500",
              statusCode: 500,
            },
          }),
        sleep: () => {
          fakeNow += 30_000
          return Promise.resolve()
        },
      },
    ).catch((e: unknown) => e)

    expect(timeoutErr).toBeInstanceOf(EmailSendUncertainError)
    expect(updates[0]).toMatchObject({ attempts: 1, status: "pending" })

    const noTokenErr = await dispatchAndRecordEmail(
      admin,
      {
        to: "buyer@example.com",
        subject: "Receipt",
        react: React.createElement("div"),
        kind: "payment_confirmation",
        dedupeKey: "payment_confirmation:ord-1",
        orderId: "ord-1",
        force: true,
      },
      null,
      null,
    ).catch((e: unknown) => e)

    expect(noTokenErr).toBeInstanceOf(Error)
    expect((noTokenErr as Error).message).toContain(
      "reservation or lease token",
    )
  })

  test("claimPendingSlot blocks reserved resend when row is pending with prior uncertain error", async () => {
    const { admin } = makeFakeAdmin({
      id: "log-1",
      status: "pending",
      resend_count: 1,
      last_attempt_at: "2026-12-05T11:59:00.000Z",
      last_error: "Email provider request timed out",
    })

    const err = await claimPendingSlot(admin, {
      dedupeKey: "payment_confirmation:ord-1",
      kind: "payment_confirmation",
      orderId: "ord-1",
      to: "buyer@example.com",
      force: true,
      resendReserved: true,
      reservationToken: "2026-12-05T12:00:00.000Z",
      leaseToken: "lease-2",
    }).catch((e: unknown) => e)

    expect(err).toBeInstanceOf(Error)
    expect((err as Error).message).toContain("uncertain")
  })

  test("claimPendingSlot blocks reserved resend when sent row has prior uncertain error and resend_reserved_at", async () => {
    const { admin } = makeFakeAdmin({
      id: "log-1",
      status: "sent",
      resend_count: 1,
      last_attempt_at: "2026-12-05T11:55:00.000Z",
      last_error: "Email provider request timed out",
      resend_reserved_at: "2026-12-05T11:55:00.000Z",
    })

    const err = await claimPendingSlot(admin, {
      dedupeKey: "payment_confirmation:ord-1",
      kind: "payment_confirmation",
      orderId: "ord-1",
      to: "buyer@example.com",
      force: true,
      resendReserved: true,
      reservationToken: "2026-12-05T12:00:00.000Z",
      leaseToken: "lease-2",
    }).catch((e: unknown) => e)

    expect(err).toBeInstanceOf(Error)
    expect((err as Error).message).toContain("uncertain")
  })

  test("controlled clock blocks send when lease deadline expires before dispatch and recordOutcome fails on lease takeover", async () => {
    let clockMs = 1_000_000
    let sendCalled = false
    const timeoutErr = await retrySend(
      "buyer@example.com",
      "Receipt",
      React.createElement("div"),
      "payment_confirmation:ord-clock",
      25_000,
      {
        now: () => {
          const current = clockMs
          clockMs += 26_000
          return current
        },
        sendEmail: () => {
          sendCalled = true
          return Promise.resolve({ data: { id: "msg-never" }, error: null })
        },
      },
    ).catch((e: unknown) => e)

    expect(sendCalled).toBe(false)
    expect(timeoutErr).toBeInstanceOf(EmailSendUncertainError)
    expect((timeoutErr as EmailSendUncertainError).code).toBe("send_timeout")

    const { admin } = makeFakeAdmin(
      {
        id: "log-1",
        status: "pending",
        resend_count: 0,
        last_attempt_at: "2026-12-05T12:00:00.000Z",
      },
      [],
    )
    const leaseLostErr = await recordOutcome(admin, {
      dedupeKey: "payment_confirmation:ord-clock",
      succeeded: true,
      finishedAt: "2026-12-05T12:03:00.000Z",
      messageId: "msg-late",
      lastError: null,
      attemptsUsed: 1,
      existing: null,
      force: false,
      reservationToken: null,
      leaseToken: "expired-lease-token",
    }).catch((e: unknown) => e)

    expect(leaseLostErr).toBeInstanceOf(EmailSendUncertainError)
    expect((leaseLostErr as EmailSendUncertainError).code).toBe("lease_lost")
  })

  test("claimPendingSlot stamps pre-dispatch marker, blocks after outcome failure, and allows retry after definitive rejection", async () => {
    const { admin: claimAdmin, updates: claimUpdates } = makeFakeAdmin({
      id: "log-1",
      status: "sent",
      resend_count: 1,
      last_attempt_at: "2026-12-05T11:55:00.000Z",
      last_error: null,
      resend_reserved_at: "2026-12-05T12:00:00.000Z",
    })
    const claimed = await claimPendingSlot(claimAdmin, {
      dedupeKey: "payment_confirmation:ord-marker",
      kind: "payment_confirmation",
      orderId: "ord-marker",
      to: "buyer@example.com",
      force: true,
      resendReserved: true,
      reservationToken: "2026-12-05T12:00:00.000Z",
      leaseToken: "lease-marker-1",
    })
    expect(claimed.claimed).toBe(true)
    expect(claimUpdates[0]).toMatchObject({
      last_error: "Email dispatch in progress",
    })

    const { admin: failClaimAdmin } = makeFakeAdmin(
      {
        id: "log-1",
        status: "sent",
        resend_count: 1,
        last_attempt_at: "2026-12-05T11:55:00.000Z",
        last_error: null,
        resend_reserved_at: "2026-12-05T12:00:00.000Z",
      },
      [],
      { code: "PGRST500", message: "db write failed" },
    )
    const claimErr = await claimPendingSlot(failClaimAdmin, {
      dedupeKey: "payment_confirmation:ord-marker",
      kind: "payment_confirmation",
      orderId: "ord-marker",
      to: "buyer@example.com",
      force: true,
      resendReserved: true,
      reservationToken: "2026-12-05T12:00:00.000Z",
      leaseToken: "lease-marker-1",
    }).catch((e: unknown) => e)
    expect(claimErr).toBeInstanceOf(Error)
    expect((claimErr as Error).message).toContain("Failed to claim email slot")

    const { admin: outcomeFailAdmin } = makeFakeAdmin(
      {
        id: "log-1",
        status: "sent",
        resend_count: 1,
        last_attempt_at: "2026-12-05T11:55:00.000Z",
        last_error: "Email dispatch in progress",
        resend_reserved_at: "2026-12-05T12:00:00.000Z",
      },
      [],
      { code: "PGRST500", message: "outcome write failed" },
    )
    const outcomeErr = await dispatchAndRecordEmail(
      outcomeFailAdmin,
      {
        to: "buyer@example.com",
        subject: "Receipt",
        react: React.createElement("div"),
        kind: "payment_confirmation",
        dedupeKey: "payment_confirmation:ord-marker",
        orderId: "ord-marker",
        force: true,
        reservationToken: "2026-12-05T12:00:00.000Z",
      },
      {
        id: "log-1",
        status: "sent",
        resend_count: 1,
        last_attempt_at: "2026-12-05T11:55:00.000Z",
        last_error: "Email dispatch in progress",
        resend_reserved_at: "2026-12-05T12:00:00.000Z",
      },
      "lease-marker-1",
      {
        sendEmail: () =>
          Promise.resolve({ data: { id: "msg-accepted" }, error: null }),
      },
    ).catch((e: unknown) => e)
    expect(outcomeErr).toBeInstanceOf(EmailSendUncertainError)
    expect((outcomeErr as EmailSendUncertainError).code).toBe(
      "record_outcome_failed",
    )

    const blockedAfterCrash = await claimPendingSlot(
      makeFakeAdmin({
        id: "log-1",
        status: "sent",
        resend_count: 1,
        last_attempt_at: "2026-12-05T11:55:00.000Z",
        last_error: "Email dispatch in progress",
        resend_reserved_at: "2026-12-05T12:00:00.000Z",
      }).admin,
      {
        dedupeKey: "payment_confirmation:ord-marker",
        kind: "payment_confirmation",
        orderId: "ord-marker",
        to: "buyer@example.com",
        force: true,
        resendReserved: true,
        reservationToken: "2026-12-05T12:05:00.000Z",
        leaseToken: "lease-marker-2",
      },
    ).catch((e: unknown) => e)
    expect(blockedAfterCrash).toBeInstanceOf(Error)
    expect((blockedAfterCrash as Error).message).toContain("uncertain")

    const { admin: defAdmin, updates: defUpdates } = makeFakeAdmin({
      id: "log-1",
      status: "sent",
      resend_count: 1,
      last_attempt_at: "2026-12-05T11:55:00.000Z",
      last_error: "Email dispatch in progress",
      resend_reserved_at: "2026-12-05T12:00:00.000Z",
    })
    const defErr = await dispatchAndRecordEmail(
      defAdmin,
      {
        to: "buyer@example.com",
        subject: "Receipt",
        react: React.createElement("div"),
        kind: "payment_confirmation",
        dedupeKey: "payment_confirmation:ord-marker",
        orderId: "ord-marker",
        force: true,
        reservationToken: "2026-12-05T12:00:00.000Z",
      },
      {
        id: "log-1",
        status: "sent",
        resend_count: 1,
        last_attempt_at: "2026-12-05T11:55:00.000Z",
        last_error: "Email dispatch in progress",
        resend_reserved_at: "2026-12-05T12:00:00.000Z",
      },
      "lease-marker-1",
      {
        sendEmail: () =>
          Promise.resolve({
            data: null,
            error: {
              name: "validation_error",
              message: "Bad recipient",
              statusCode: 422,
            },
          }),
      },
    ).catch((e: unknown) => e)
    expect(defErr).toBeInstanceOf(Error)
    expect(defUpdates[0]).toMatchObject({
      last_error: "definitive_rejection: validation_error: Bad recipient",
    })

    const allowedAfterDefinitive = await claimPendingSlot(
      makeFakeAdmin({
        id: "log-1",
        status: "sent",
        resend_count: 1,
        last_attempt_at: "2026-12-05T11:55:00.000Z",
        last_error: "definitive_rejection: validation_error: Bad recipient",
        resend_reserved_at: "2026-12-05T12:05:00.000Z",
      }).admin,
      {
        dedupeKey: "payment_confirmation:ord-marker",
        kind: "payment_confirmation",
        orderId: "ord-marker",
        to: "buyer@example.com",
        force: true,
        resendReserved: true,
        reservationToken: "2026-12-05T12:05:00.000Z",
        leaseToken: "lease-marker-2",
      },
    )
    expect(allowedAfterDefinitive.claimed).toBe(true)
  })

  test("sendLatePaymentRefundAlert sends alert email and throws on provider rejection", async () => {
    const originalFetch = globalThis.fetch
    const originalResendKey = process.env.RESEND_API_KEY
    process.env.RESEND_API_KEY = "re_test_key"

    let resendResult: {
      data: { id: string } | null
      error: { name?: string; message?: string; statusCode?: number } | null
    } = { data: { id: "msg-alert-1" }, error: null }
    const resendSpy = spyOn(resend.emails, "send").mockImplementation(() =>
      Promise.resolve(resendResult as never),
    )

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
                id: "log-alert-1",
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
              JSON.stringify([{ claimed: true, lease_token: "lease-alert-1" }]),
              { status: 200, headers: { "Content-Type": "application/json" } },
            ),
          )
        }
        return Promise.resolve(new Response("{}", { status: 200 }))
      },
      { preconnect: originalFetch.preconnect },
    )

    try {
      await sendLatePaymentRefundAlert({
        to: "refund-support@example.com",
        orderId: "11111111-1111-4111-8111-111111111111",
        attemptId: "22222222-2222-4222-8222-222222222222",
        gatewayTxId: "ws_CO_LATE_1",
      })

      resendResult = {
        data: null,
        error: {
          name: "validation_error",
          message: "Invalid recipient",
          statusCode: 400,
        },
      }
      const rejectErr = await sendLatePaymentRefundAlert({
        to: "refund-support@example.com",
        orderId: "11111111-1111-4111-8111-111111111111",
        attemptId: "22222222-2222-4222-8222-222222222222",
        gatewayTxId: "ws_CO_LATE_2",
      }).catch((e: unknown) => e)
      expect(rejectErr).toBeInstanceOf(Error)
      expect((rejectErr as Error).message).toContain("Invalid recipient")

      Reflect.deleteProperty(process.env, "RESEND_API_KEY")
      const unconfiguredErr = await sendLatePaymentRefundAlert({
        to: "refund-support@example.com",
        orderId: "11111111-1111-4111-8111-111111111111",
        attemptId: "22222222-2222-4222-8222-222222222222",
        gatewayTxId: "ws_CO_LATE_3",
      }).catch((e: unknown) => e)
      expect(unconfiguredErr).toBeInstanceOf(Error)
      expect((unconfiguredErr as Error).message).toContain(
        "Email is not configured",
      )
    } finally {
      resendSpy.mockRestore()
      globalThis.fetch = originalFetch
      if (originalResendKey === undefined)
        Reflect.deleteProperty(process.env, "RESEND_API_KEY")
      else process.env.RESEND_API_KEY = originalResendKey
    }
  })
})
