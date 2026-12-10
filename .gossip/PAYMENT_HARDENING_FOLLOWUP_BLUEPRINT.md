# Payment Hardening Follow-Up Fixes Blueprint (PR #455)

> **Branch:** `feat/payment-hardening` (PR #455, stacked on
> `feat/hono-effect-api` PR #454) **Scope:** 35 active unresolved review threads
> across Greptile, Qodo, and CodeRabbit + `#454` carryovers, executed in 4
> batches (Batch 1 sub-batched into 1A, 1B, 1C; grill first per batch, then
> implement, verify, and test).

## Batch 1: SQL, Migration & Supazod (11 findings + `#454` carryovers)

**Files:** `supabase/migrations/20261204171652_payment_hardening.sql`,
`scripts/db/supazod.ts`, `scripts/db/supazod.test.ts`,
`supabase/migrations/20261204171652_payment_hardening.test.ts`

### Batch 1A: `supazod.ts` + Migration Backfill & Snapshot Safety

1. **`scripts/db/supazod.ts` (`:119`, Greptile P1):** Match
   `(?:pgNumber|z\.coerce\.number)\(` for `retry_after_seconds` in `coerceUuids`
   so `.nullable()` survives `coerceNumerics -> coerceUuids`, plus regression &
   idempotency tests in `scripts/db/supazod.test.ts`.
2. **Snapshot compatibility (`:225`, Greptile P1):** Guard the pre-drop legacy
   `DO` check with `information_schema.columns` (`EXECUTE` only when
   `payment_method`, `gateway_transaction_id`, `payment_metadata` exist on
   `public.orders`) so generated snapshots apply cleanly on an empty DB without
   touching `carry.ts`.
3. **Backfill `raw_payload` object guard (`:249`, Qodo Medium):** Wrap
   non-object, non-SQL-null `orders.payment_metadata` values (including JSON
   `'null'::jsonb`) under
   `jsonb_build_object('legacy_payload', o.payment_metadata)`, keep SQL `NULL`
   as `NULL`, and guard `jsonb_typeof = 'object'` before reading
   `->>'checkout_request_id'`.
4. **Backfill PayPal `receipt_number` (`:246`, CodeRabbit Minor):** Extract
   PayPal `receipt_number` only from `{purchase_units,0,payments,captures,0,id}`
   or `PAYMENT.CAPTURE.COMPLETED` `{resource,id}` (leaving `NULL` when absent
   rather than falling back to `gateway_transaction_id`); preserve M-Pesa
   mapping.

### Batch 1B: Core Payment State Machine, Locks & `checkout_bag` Carryover

5. **`checkout_bag` `#454` carryovers (`:268-356`):** Carry forward
   `-- ponytail:` (`oi.quantity <= off.quantity` for `'standard'` offers +
   active `products` / `product_variants` / `brands` checks) and custom
   `USING ERRCODE`s (`P0404`, `P0409`, `P0400`) from
   `20261203120000_checkout_bag_errcodes.sql`.
6. **Live M-Pesa guard for concurrent M-Pesa retries (`:399`, CodeRabbit
   Major):** Remove `p_method = 'paypal' AND` from `init_payment_attempt` so
   concurrent M-Pesa requests are also blocked while an
   `initiated`/`pending_gateway` M-Pesa attempt is within the 2-minute window
   (keep `ERRCODE = '22023'` with a distinguishable message for Batch 2
   `ConflictError` mapping).
7. **M-Pesa protection window timestamp (`:431`, CodeRabbit Minor):** Explicitly
   set `updated_at = clock_timestamp()` on `INSERT` in `init_payment_attempt`,
   and switch `update_payment_attempts_updated_at` to a
   `payment_attempts`-specific `clock_timestamp()` trigger function
   (`set_payment_attempts_updated_at()`) so `complete_payment_attempt`
   (`initiated -> pending_gateway`) starts a fresh 2-minute window without
   affecting unrelated tables.
8. **Ordered offer locks in cancellation trigger (`:455`, CodeRabbit Major):**
   Restore `ORDER BY offer_id` before `FOR UPDATE` in
   `restore_stock_on_order_cancel` to match settlement lock order while
   preserving `order_items` row locks.
9. **Discount reservation release & double-decrement guard (`:808`, Greptile P2;
   `:813`, Qodo Medium):** Add `discount_restored_at timestamptz` to
   `public.orders` (backfilled only for existing `cancelled`/`refunded` rows),
   and update `decrement_discount_uses_on_order_cancel` to return early when
   `OLD.discount_restored_at IS NOT NULL OR OLD.status IN ('cancelled', 'refunded', 'paid_refund_required')`
   while decrementing once and stamping
   `NEW.discount_restored_at := clock_timestamp()` on transition into
   `('cancelled', 'refunded', 'paid_refund_required')`.

### Batch 1C: Outbox Retry Cap & `notification_log` Shared Mutex

10. **Outbox lease retry cap (`:861`, Qodo Medium):** Capture
    `v_now := clock_timestamp()` once in
    `claim_payment_outbox(p_limit integer DEFAULT 10, p_max_attempts integer DEFAULT 5)`,
    first sweep
    `status IN ('pending', 'processing') AND attempts >= p_max_attempts`
    (`next_attempt_at <= v_now` for `processing`) with `FOR UPDATE SKIP LOCKED`
    to `status = 'failed'`, then claim `due` rows (`attempts < p_max_attempts`).
11. **Receipt resend vs outbox shared mutex (`:1000`, Qodo Medium):** Add
    `send_lease_expires_at timestamptz` to `public.notification_log` as the
    shared mutex between `reserve_receipt_resend` (`reason = 'in_progress'` when
    `send_lease_expires_at > clock_timestamp()`, sets lease on reserve, clears
    on `release_receipt_resend`) and automatic outbox delivery (conditional
    claim in Batch 2 + `reservationToken`-keyed provider idempotency key).

### Batch 1.5: Post-Push SQL & Contract Wrap-Up (Completed Locally, Pending Push)

> **Deployment coupling (must land together before production deploy):** `claim_payment_outbox` no longer increments `attempts` at claim time; Batch 2B (`src/server/services/notifications.ts`) **must** call `start_payment_outbox_attempt(p_outbox_id, p_expected_lease_at)` before dispatching each claimed row so failed jobs increment `attempts` and respect `p_max_attempts`.

12. **Superseded quarantine on payable orders (`:962`, Qodo High / CodeRabbit Major):** *(Done locally in `6c3dcfc5`)* Preserve `payment_due`, stock, and discount when quarantining a superseded attempt if an unexpired order still has an active replacement attempt.
13. **Expiry batch lock order (`:1402`, Qodo High / CodeRabbit Major):** *(Done locally in `6c3dcfc5` + `73af800a`)* Pre-lock all batch `discounts` then `offers` via `v_stale_ids` before updating `orders`.
14. **PayPal backfill collisions & JSON type guard (`:269, :285`, Qodo CLI):** *(Done locally in `73af800a`)* Require `jsonb_typeof(o.payment_metadata->'id') = 'string'` and exclude M-Pesa `o2.payment_metadata->>'checkout_request_id'` collisions in `unique_paypal_candidates`.
15. **Generated contracts for `claim_payment_outbox` (`:1020`, CodeRabbit Minor):** *(Done locally in `73af800a`)* Regenerated `types/supabase.ts` and `src/schemas/supazod.ts` from `eph` so `p_max_attempts` and `start_payment_outbox_attempt` are exposed.
16. **Outbox batch starvation (`:1103`, CodeRabbit Major):** *(Done locally in `73af800a`; TS caller wired in Batch 2B)* `claim_payment_outbox` claims without incrementing `attempts`; added `start_payment_outbox_attempt(p_outbox_id, p_expected_lease_at)` (`SECURITY DEFINER`, `service_role` only).
17. **Migration test filename & pgTAP lease test (`paymentHardening.test.ts`, `payment_settlement.sql`, CodeRabbit Minor/Trivial):** *(Done locally in `73af800a`)* Renamed `20261204171652_payment_hardening.test.ts` -> `paymentHardening.test.ts` and updated `payment_settlement.sql` (`36/36` pgTAP assertions on `eph`) to assert `claim_notification_send` refusal while live, takeover after expiry, old-token release preservation, `claim_payment_outbox` + `start_payment_outbox_attempt`, and `LT14` `WHERE` formatting.

## Batch 2: Payment Services, Routes & Email (12 findings + `#454` carryover)

**Files:** `src/server/services/payments.ts`, `src/lib/payments/paypal.ts`,
`src/server/routes/payments.ts`, `src/server/routes/ops.ts`,
`src/lib/email/send.ts`, `src/server/services/notifications.ts`

1. **PayPal capture currency/amount validation & quarantine
   (`payments.ts:343, 392, 395`, Qodo High, CodeRabbit Major x2):** Validate
   currency and numeric amount before direct capture; treat unparseable or
   mismatched completed captures via `paid_refund_required` quarantine instead
   of rejecting/dropping.
2. **PayPal webhook verification 5xx handling (`paypal.ts:220`, CodeRabbit
   Minor):** Throw `GatewayError` on PayPal verification 5xx/outages instead of
   returning `false` (`401`).
3. **Daraja `ResultCode: "0"` without receipt while `payment_due`
   (`payments.ts:1111`, CodeRabbit Major):** Avoid treating `ResultCode: "0"` as
   paid settlement when `order_status` is still `payment_due` without a receipt.
4. **Daraja declined/failed callback persistence (`payments.ts:1333, 1335`, Qodo
   Medium, CodeRabbit Minor):** Call `fail_payment_attempt` when a Daraja
   callback reports non-zero `ResultCode` failure/cancellation.
5. **M-Pesa callback metadata & `initAttemptEffect` 409 mapping
   (`routes/payments.ts:102`, `payments.ts`, CodeRabbit Minor + `#454`
   carryover):** Tighten M-Pesa callback metadata guard beyond arbitrary
   non-null objects, verify `handleMpesaCallback` auth/amount checks, and map
   live-M-Pesa `init_payment_attempt` rejections to `ConflictError` (409).
6. **Email shared `notification_log` claim, `reservationToken` idempotency key &
   attempt-5 `markSent` recovery (`email/send.ts:196`, Qodo Medium / Qodo
   `4868144114`; `notifications.ts:457`, CodeRabbit Minor; `sql:1248`, CodeRabbit
   Minor; `payment_settlement.sql:15`, CodeRabbit):** Wire both automatic and
   manual paths in `sendProjectEmail` (`claimPendingSlot` via
   `claim_notification_send`) to the shared `notification_log` lease mutex,
   clear `send_lease_expires_at = NULL` in `recordOutcome` on matching resend
   success (`4868439794`, so post-cooldown resends aren't blocked by
   `in_progress`), surface 0-row token-scoped claims cleanly, key forced resends
   on `reservationToken` instead of `Date.now()`, bound email send timeouts
   well inside the 2-minute lease (and guard against lease loss before
   recording success), fence `markSent` on `status = 'processing'`, ensure
   attempt-5 outbox delivery remains recoverable if `markSent` fails, and add
   interleaving, lease-timeout, and drain-to-sender tests.
7. **Outbox drain route body limit/defaults (`routes/ops.ts:122`, CodeRabbit
   Minor):** Verify `required: true` vs omitted JSON body behavior with default
   `limit`.
8. **Remove unused `requireSingle` (`payments.ts`, `#454` carryover):** Verify
   `requireSingle` is removed from `PaymentServiceDeps`.

## Batch 3: Checkout UI & Data Layer (6 findings)

**Files:** `src/app/(checkout)/checkout/page.tsx`,
`src/app/(checkout)/checkout/_components/mpesa-payment.tsx`,
`src/app/(checkout)/checkout/_components/payment-recovery.tsx`,
`src/lib/data/orders.ts`

1. **M-Pesa UI `ResultCode: "0"` & reload prompt (`mpesa-payment.tsx:93`,
   `checkout/page.tsx:111`, Qodo Medium x2):** Prevent reload from unlocking the
   phone prompt during an active `initiated` M-Pesa attempt without a gateway
   ref, and handle `ResultCode: "0"` without premature success state while
   `payment_due`.
2. **`paid_refund_required` checkout rendering (`checkout/page.tsx:130`,
   `orders.ts:186`, Qodo Medium, CodeRabbit Major):** Ensure
   `paid_refund_required` orders do not fail `vw_bag_totals` lookup or bounce
   shoppers home.
3. **`latchedGatewayTxId` & superseded attempt selection
   (`payment-recovery.tsx:203`, `orders.ts:170, 315`, CodeRabbit Minor x3):**
   Sync `latchedGatewayTxId` with `pendingMpesaGatewayTxId` changes, avoid
   resuming superseded M-Pesa attempts, and handle `payment_attempts` summary
   query errors gracefully.

## Batch 4: Mock Script, Guards Baseline & Docs (5 findings)

**Files:** `scripts/mock-mpesa-callback.ts`, `scripts/guards.baseline.json`,
`.gossip/PAYMENT_HARDENING_BLUEPRINT.md`, `openwiki/operations/runbooks.md`

1. **Mock M-Pesa script safety (`mock-mpesa-callback.ts:33, 51`,
   `payments.ts:1237`, Qodo Medium x2, CodeRabbit Minor):** Guard against
   non-local DB URLs, abort on lookup errors, and round mock callback amounts to
   whole shillings.
2. **Guards baseline line keys (`guards.baseline.json:142`, CodeRabbit Major):**
   Update stale `orders.ts` line numbers (521, 526, 697) and trim resolved
   entries.
3. **Docs (`PAYMENT_HARDENING_BLUEPRINT.md:145`, `runbooks.md:103`, CodeRabbit
   Minor x2):** Fix `capturePaypalOrderEffect` -> `capturePayPalApiEffect` and
   document `CheckoutRequestID` fallback before refund `receipt_number`.

## Verification Protocol (Per Sub-Batch / Final)

- `oxfmt --write` on touched files
- `oxlint` (0 errors, 0 warnings on touched files)
- `./node_modules/.bin/tsc --noEmit` (0 errors)
- `bun scripts/guards.ts`
- `bun test` (plus pgTAP / `eph` SQL tests before push)
- `qodo review --base origin/feat/payment-hardening --full`
- Apply updated migration to `eph` (`pckcmfvqsqwcgfybweos`),
  `gh stack rebase --no-trunk`, and `gh stack push` only upon approval.
