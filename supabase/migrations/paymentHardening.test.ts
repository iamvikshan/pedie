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
    expect(migration).toContain("next_attempt_at = clock_timestamp() + v_lease")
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
      "RETURN QUERY SELECT false, NULL::integer, 'max_resends'::text, NULL::timestamptz, NULL::uuid;",
    )
    expect(migration).toContain(
      "RETURN QUERY SELECT false, v_remaining, 'cooldown'::text, NULL::timestamptz, NULL::uuid;",
    )
    expect(migration).toContain(
      "RETURN QUERY SELECT true, 0, 'reserved'::text, v_reserved_at, v_lease_token;",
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
    const statusCaseStart = migration.indexOf(
      "CASE WHEN o.status IN ('processing'",
    )
    expect(
      migration.slice(statusCaseStart, statusCaseStart + 250),
    ).not.toContain("o.gateway_transaction_id IS NOT NULL")
  })

  test("restricts orders UPDATE grants to customer-editable columns", () => {
    expect(migration).toContain(
      'REVOKE UPDATE ON "public"."orders" FROM PUBLIC, "anon", "authenticated";',
    )
    expect(migration).toContain(
      'GRANT UPDATE ("contact_email", "contact_phone", "shipping_address", "status") ON "public"."orders" TO "anon", "authenticated";',
    )
  })

  test("unmatched_mpesa_callbacks stores unconstrained numeric amounts", () => {
    const start = migration.indexOf('"unmatched_mpesa_callbacks"')
    const end = migration.indexOf(");", start)
    const tableDdl = migration.slice(start, end)
    expect(tableDdl).toContain('"amount" numeric,')
    expect(tableDdl).not.toContain('"amount" numeric(12,2)')
  })

  test("checkout_bag and expire_stale_payment_due_orders enforce clock_timestamp expires_at", () => {
    expect(migration).toContain(
      "expires_at = clock_timestamp() + interval '30 minutes',",
    )
    expect(migration).toContain(
      'CREATE OR REPLACE FUNCTION "public"."expire_stale_payment_due_orders"',
    )
    expect(migration).toContain(
      "COALESCE(o.expires_at, o.created_at + interval '30 minutes') <= clock_timestamp()",
    )
    expect(migration).toContain("FOR UPDATE OF o SKIP LOCKED")
  })

  test("settle_payment_attempt excludes superseded attempts from normal settlement", () => {
    expect(migration).toContain(
      "AND v_attempt.status IS DISTINCT FROM 'superseded'::public.payment_attempt_status",
    )
  })

  test("guards legacy payment_method check for normalized snapshots and wraps non-object backfill payloads", () => {
    expect(migration).toContain("FROM information_schema.columns")
    expect(migration).toContain(
      "jsonb_build_object('legacy_payload', o.payment_metadata)",
    )
    expect(migration).toContain(
      "o.payment_metadata #>> '{purchase_units,0,payments,captures,0,id}'",
    )
  })

  test("batch 1B: clock_timestamp payment_attempts trigger, concurrent M-Pesa guard, ordered cancel lock, discount_restored_at, and checkout_bag carryovers", () => {
    expect(migration).toContain(
      'CREATE OR REPLACE FUNCTION "public"."set_payment_attempts_updated_at"()',
    )
    expect(migration).toContain("NEW.updated_at := clock_timestamp();")
    expect(migration).not.toContain(
      "IF p_method = 'paypal'::public.payment_method\n       AND EXISTS",
    )
    expect(migration).toContain("ORDER BY offer_id\n            FOR UPDATE")
    expect(migration).toContain(
      'ADD COLUMN IF NOT EXISTS "discount_restored_at" timestamp with time zone',
    )
    expect(migration).toContain(
      'CREATE OR REPLACE FUNCTION "public"."decrement_discount_uses_on_order_cancel"()',
    )
    expect(migration).toContain("USING ERRCODE = 'P0404'")
    expect(migration).toContain("USING ERRCODE = 'P0409'")
    expect(migration).toContain("USING ERRCODE = 'P0400'")
    expect(migration).toContain("off.quantity >= oi.quantity")
  })

  test("batch 1C: claim_payment_outbox enforces retry cap before due claim and notification_log coordinates send_lease_expires_at", () => {
    expect(migration).toContain(
      "v_now CONSTANT timestamptz := clock_timestamp();",
    )
    expect(migration).toContain("po.attempts >= v_max_attempts")
    expect(migration).toContain("po.attempts < v_max_attempts")
    expect(migration).toContain(
      "ADD COLUMN IF NOT EXISTS send_lease_expires_at timestamptz",
    )
    expect(migration).toContain("'in_progress'::text")
    expect(migration).toContain(
      'CREATE OR REPLACE FUNCTION "public"."claim_notification_send"',
    )
  })

  test("batch 1 qodo CLI fixes: EXECUTE INTO, bag/abandoned discount skip, discounts->offers lock order, claim_notification_send preserves resend_reserved_at while release_receipt_resend clears it, and outbox sent reconciliation", () => {
    expect(migration).toContain("INTO v_has_unknown;")
    expect(migration).toContain("'bag'::public.order_status,")
    expect(migration).toContain(
      "PERFORM 1 FROM public.discounts WHERE id = v_order.discount_id FOR UPDATE;",
    )
    const claimStart = migration.indexOf(
      'CREATE OR REPLACE FUNCTION "public"."claim_notification_send"',
    )
    const claimEnd = migration.indexOf("$$;", claimStart)
    const claimBody = migration.slice(claimStart, claimEnd)
    expect(claimBody).not.toContain("resend_reserved_at = NULL")
    const releaseStart = migration.indexOf(
      'CREATE OR REPLACE FUNCTION "public"."release_receipt_resend"',
    )
    const releaseEnd = migration.indexOf("$$;", releaseStart)
    const releaseBody = migration.slice(releaseStart, releaseEnd)
    expect(releaseBody).toContain("resend_reserved_at = NULL,")
    expect(migration).toContain("WITH already_sent AS (")
  })

  test("batch 1.5: superseded quarantine preserves active replacement and expire_stale_payment_due_orders pre-locks discounts then offers", () => {
    expect(migration).toContain("v_has_replacement_attempt boolean := false;")
    expect(migration).toContain("IF NOT v_has_replacement_attempt THEN")
    expect(migration).toContain("v_stale_ids uuid[];")
    expect(migration).toContain("AND o.payment_metadata ? 'purchase_units'")
    expect(migration).toContain(
      "length(o.payment_metadata->>'id') BETWEEN 1 AND 128",
    )
    expect(migration).toContain("unique_paypal_candidates")
    expect(migration).toContain(
      "jsonb_typeof(o.payment_metadata->'id') = 'string'",
    )
    expect(migration).toContain("FROM taken_refs tr")
    expect(migration).toContain("tr.tx_id = pc.candidate_tx_id")
    expect(migration).toContain(
      "WHERE off.offer_type = 'standard'::public.offer_type",
    )
    expect(migration).toContain(
      'CREATE OR REPLACE FUNCTION "public"."start_payment_outbox_attempt"',
    )
  })

  test("batch 2 prerequisites: init_payment_attempt distinct SQLSTATEs, lease_token send coordination, and nullable unmatched receipt", () => {
    expect(migration).toContain("USING ERRCODE = 'PM003'")
    expect(migration).toContain("USING ERRCODE = 'PM002'")
    expect(migration).toContain("USING ERRCODE = 'PM001'")
    expect(migration).toContain("ADD COLUMN IF NOT EXISTS lease_token uuid")
    expect(migration).toContain(
      'RETURNS TABLE(\n    "claimed" boolean,\n    "lease_token" "uuid"\n)',
    )
    expect(migration).toContain("RETURN QUERY SELECT true, v_lease_token;")
    expect(migration).toContain("RETURN QUERY SELECT false, NULL::uuid;")
    expect(migration).not.toContain(
      "COALESCE(p_receipt_number, p_checkout_request_id)",
    )
  })

  test("batch 3A: payment_attempts seq ordering and clock_timestamp after FOR UPDATE", () => {
    expect(migration).toContain(
      '"seq" bigint GENERATED ALWAYS AS IDENTITY NOT NULL',
    )
    expect(migration).toContain(
      'ON "public"."payment_attempts" ("order_id", "created_at" DESC, "seq" DESC);',
    )
    expect(migration).toContain(
      '"created_at" timestamp with time zone DEFAULT "clock_timestamp"() NOT NULL',
    )
    const claimStart = migration.indexOf(
      'CREATE OR REPLACE FUNCTION "public"."claim_notification_send"',
    )
    const claimBody = migration.slice(claimStart, claimStart + 1200)
    expect(claimBody.indexOf("FOR UPDATE;")).toBeLessThan(
      claimBody.indexOf("v_now := clock_timestamp();"),
    )
  })

  test("DMvrs & C8uIB: M-Pesa backfill dedupes checkout_request_id and reserve_receipt_resend blocks uncertain sent resends while ignoring definitive rejections", () => {
    expect(migration).toContain("unique_mpesa_candidates AS")
    expect(migration).toContain("safe_mpesa_tx_id")
    expect(migration).toContain(
      "v_last_error NOT LIKE 'definitive_rejection:%'",
    )
    expect(migration).toContain(
      "v_status = 'sent'::public.notification_status AND v_resend_reserved_at IS NOT NULL",
    )
    expect(migration).toContain("pa.raw_payload->>'reconciliation_required'")
  })

  test("SQL hardening: expired order open-attempt check, M-Pesa ResultCode failure handling, replacement quarantine, and outbox receipt lease deferral", () => {
    expect(migration).toContain(
      "AND COALESCE(o.expires_at, o.created_at + interval '30 minutes') > clock_timestamp()",
    )
    expect(migration).toContain(
      "(v_unmatched.raw_payload->'Body'->'stkCallback'->>'ResultCode') IS NOT NULL",
    )
    expect(migration).toContain(
      "(p_raw_payload->'Body'->'stkCallback'->>'ResultCode') IS NOT NULL",
    )
    expect(migration).toContain(
      "IF v_attempt.status IN ('superseded'::public.payment_attempt_status, 'failed'::public.payment_attempt_status)",
    )
    expect(migration).toContain("AND NOT v_has_replacement_attempt")
    expect(migration).toContain("IF v_row.event_type = 'payment_receipt' THEN")
    expect(migration).toContain(
      "WHEN jsonb_typeof(raw_payload) = 'object'\n                     AND COALESCE((raw_payload->>'dispatch_in_progress')::boolean, false)\n                THEN NULLIF(raw_payload - 'reconciliation_required' - 'dispatch_in_progress', '{}'::jsonb)",
    )
  })
})
