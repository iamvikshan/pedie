# Payment Hardening Follow-Up Fixes Blueprint (PR #455)

> **Branch:** `feat/payment-hardening` (PR #455, stacked on
> `feat/hono-effect-api` PR #454) **Scope:** 35 active unresolved review threads
> across Greptile, Qodo, and CodeRabbit + `#454` carryovers, executed in 4
> batches (grill first per batch, then implement, verify, and test).

## Batch 1: SQL, Migration & Supazod (11 findings + `#454` carryovers)

**Files:** `supabase/migrations/20261204171652_payment_hardening.sql`,
`scripts/db/supazod.ts`

1. **Snapshot compatibility (`carryFromMigrations`, `:225`, Greptile P1):**
   Exclude or guard the one-time legacy `DO` block checking
   `orders.payment_method` / `gateway_transaction_id` / `payment_metadata` when
   those columns no longer exist in generated snapshots.
2. **Backfill `raw_payload` object guard (`:249`, Qodo Medium):** Wrap
   non-object, non-SQL-null `orders.payment_metadata` values (scalars, arrays,
   JSON `null`) under an explicit legacy key (e.g.
   `jsonb_build_object('legacy_payload', o.payment_metadata)`) before inserting
   into `payment_attempts.raw_payload`.
3. **Backfill PayPal `receipt_number` (`:246`, CodeRabbit Minor):** Extract the
   PayPal capture ID from the stored capture response or
   `PAYMENT.CAPTURE.COMPLETED` webhook payload for `receipt_number` while
   retaining the PayPal order ID as `gateway_tx_id`; preserve M-Pesa mapping.
4. **Live M-Pesa guard for concurrent M-Pesa retries (`:399`, CodeRabbit
   Major):** Extend the `init_payment_attempt` live-attempt guard to also block
   a second M-Pesa initiation while an `initiated`/`pending_gateway` M-Pesa
   attempt is within its active protection window.
5. **M-Pesa protection window timestamp (`:431`, CodeRabbit Minor):** Explicitly
   set `updated_at = clock_timestamp()` on `payment_attempts` `INSERT` in
   `init_payment_attempt` so order-lock wait time does not eat into the 2-minute
   protection window.
6. **Ordered offer locks in cancellation trigger (`:455`, CodeRabbit Major):**
   Restore `ORDER BY offer_id` before `FOR UPDATE` in
   `restore_stock_on_order_cancel` to match settlement lock order and prevent
   deadlocks.
7. **Discount reservation release & double-decrement guard (`:808`, Greptile P2;
   `:813`, Qodo Medium):** Track discount restoration idempotently (e.g.,
   `discount_restored_at timestamptz` on `orders`) so `settle_payment_attempt`
   releases reserved discount uses when moving an unfulfilled order to
   `paid_refund_required`, and `decrement_discount_uses_on_order_cancel` never
   decrements `discounts.current_uses` twice on
   `cancelled -> paid_refund_required -> refunded`.
8. **Outbox lease retry cap (`:861`, Qodo Medium):** Enforce the max retry
   budget inside `claim_payment_outbox` before reclaiming expired `processing`
   leases, transitioning exhausted jobs to `failed` with a clear `last_error`.
9. **Receipt send/resend claim coordination (`:1000`, Qodo Medium):** Coordinate
   `reserve_receipt_resend` and automatic outbox `payment_confirmation` delivery
   through a shared DB claim/state so a manual resend cannot race an active
   outbox send with a different idempotency key.
10. **`checkout_bag` `#454` carryovers (`:268-356`):** Carry forward
    `-- ponytail:` (`oi.quantity <= off.quantity` for `'standard'` offers +
    active parent `products`/`product_variants`/`brands` checks) and custom
    `USING ERRCODE`s (`P0404`, `P0409`, `P0400`) from
    `20261203120000_checkout_bag_errcodes.sql`.
11. **`scripts/db/supazod.ts` (`:119`, Greptile P1):** Update `coerceUuids` to
    match `pgNumber()` (emitted by `coerceNumerics`) instead of
    `z.coerce.number()` so `retry_after_seconds` keeps `.nullable()`.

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
5. **M-Pesa callback metadata validation (`routes/payments.ts:102`, CodeRabbit
   Minor):** Tighten M-Pesa callback metadata guard beyond arbitrary non-null
   objects, and verify `handleMpesaCallback` auth/amount checks (`#454`
   carryover).
6. **Email claim & attempt-5 `markSent` recovery (`email/send.ts:196`, Qodo
   Medium; `notifications.ts:457`, CodeRabbit Minor):** Ensure
   `sendProjectEmail` surfaces/handles 0-row token-scoped claims cleanly and
   attempt-5 outbox delivery remains recoverable if `markSent` fails.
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

## Verification Protocol (Per Batch / Final)

- `oxfmt --write` on touched files
- `oxlint` (0 errors, 0 warnings on touched files)
- `./node_modules/.bin/tsc --noEmit` (0 errors)
- `bun scripts/guards.ts`
- `bun test` (plus pgTAP / `eph` SQL tests before push)
- Apply updated migration to `eph` (`pckcmfvqsqwcgfybweos`),
  `gh stack rebase --no-trunk`, and `gh stack push` only upon approval.
