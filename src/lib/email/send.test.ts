import { describe, expect, test } from "bun:test"
import {
  claimPendingSlot,
  EmailSendUncertainError,
  recordOutcome,
  type NotificationLogAdminClient,
} from "./send"

function makeFakeAdmin(
  existingRow: {
    id: string
    status: string
    resend_count: number
    last_attempt_at: string | null
  } | null,
  claimedRows: { id: string }[] = [{ id: "log-1" }],
  claimError: { code: string; message: string } | null = null,
) {
  const upserts: unknown[] = []
  const updates: unknown[] = []
  const filters: [string, string][] = []
  const update = Object.assign(Promise.resolve({ error: null }), {
    eq(column: string, value: string) {
      filters.push([column, value])
      return update
    },
    select() {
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
          last_error: "Resend down",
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
})
