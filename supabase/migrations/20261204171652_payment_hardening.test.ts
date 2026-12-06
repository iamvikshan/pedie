import { describe, expect, test } from "bun:test"

const migration = await Bun.file(
  `${import.meta.dir}/20261204171652_payment_hardening.sql`,
).text()

describe("payment hardening migration", () => {
  test("complete_payment_attempt tolerates a callback arriving before the gateway id", () => {
    expect(migration).toContain(
      "IF v_status = 'succeeded'::public.payment_attempt_status THEN",
    )
    expect(migration).toContain("complete_payment_attempt noop")
  })

  test("claim_payment_outbox reclaims processing rows whose lease expired", () => {
    expect(migration).toContain(
      "po.status IN ('pending'::public.outbox_status, 'processing'::public.outbox_status)",
    )
    expect(migration).toContain("next_attempt_at = now() + v_lease")
  })

  test("reserve_receipt_resend locks notification_log and enforces cooldown and max resends", () => {
    expect(migration).toContain(
      'CREATE OR REPLACE FUNCTION "public"."reserve_receipt_resend"',
    )
    expect(migration).toContain("FOR UPDATE;")
    expect(migration).toContain(
      "IF COALESCE(v_resend_count, 0) >= p_max_resends THEN",
    )
    expect(migration).toContain(
      "RETURN QUERY SELECT false, NULL::integer, 'max_resends'::text, NULL::timestamptz;",
    )
    expect(migration).toContain(
      "RETURN QUERY SELECT false, v_remaining, 'cooldown'::text, NULL::timestamptz;",
    )
    expect(migration).toContain(
      "RETURN QUERY SELECT true, 0, 'reserved'::text, v_reserved_at;",
    )
  })

  test("complete_payment_attempt validates unmatched callback amount before settling", () => {
    expect(migration).toContain("v_unmatched.amount = ceil(v_amount_due_now)")
    expect(migration).toContain("NOT v_amount_valid")
  })

  test("backfill only marks cancelled orders succeeded when payment_metadata confirms payment", () => {
    expect(migration).toContain(
      "CASE WHEN o.status IN ('processing','fulfilled','refunded','paid_refund_required')\n                     OR (o.status = 'cancelled' AND o.payment_metadata IS NOT NULL)\n                THEN 'succeeded'",
    )
    expect(migration).not.toContain("o.gateway_transaction_id IS NOT NULL")
  })
})
