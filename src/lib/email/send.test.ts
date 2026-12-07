import { describe, expect, test } from "bun:test"
import {
  claimPendingSlot,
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
  claimError: unknown = null,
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
        return Promise.resolve({ error: null })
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

  test("claimPendingSlot updates existing pending last_attempt_at when resendReserved is false", async () => {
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
      force: false,
      resendReserved: false,
    })

    expect(upserts).toHaveLength(1)
    expect(upserts[0]).toHaveProperty("last_attempt_at")
    expect(upserts[0]).not.toMatchObject({
      last_attempt_at: "2026-12-05T11:59:00.000Z",
    })
  })

  test.each([true, false])(
    "recordOutcome completes only a successful reserved resend (succeeded=%s)",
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
      })

      expect(updates).toHaveLength(1)
      expect(updates[0]).not.toHaveProperty("resend_count")
      expect(filters[0]).toEqual(["dedupe_key", "payment_confirmation:ord-1"])
      if (succeeded) {
        expect(filters).toHaveLength(2)
        expect(filters[1]).toEqual(["resend_reserved_at", token])
        expect(updates[0]).toMatchObject({
          status: "sent",
          resend_reserved_at: null,
        })
      } else {
        expect(filters).toHaveLength(2)
        expect(filters[1]).toEqual(["resend_reserved_at", token])
        expect(updates[0]).not.toHaveProperty("resend_reserved_at")
        expect(updates[0]).toMatchObject({
          status: "failed",
          last_error: "Resend down",
        })
      }
    },
  )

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

  test("claimPendingSlot scopes update by resend_reserved_at when reservationToken is provided", async () => {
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
    })

    expect(upserts).toHaveLength(0)
    expect(updates).toHaveLength(1)
    expect(filters).toEqual([
      ["dedupe_key", "payment_confirmation:ord-1"],
      ["resend_reserved_at", token],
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
      { message: "connection lost" },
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
