# Checkout & Payment Hardening Blueprint

> **Base branch:** `feat/hono-effect-api` (PR #454, stacked on
> `feat/offer-card-ui` PR #169)  
> **Target branch:** `feat/payment-hardening`  
> **Goal:** Eliminate 1-of-1 inventory TOCTOU races, `gateway_transaction_id`
> overwrites, unverified PayPal webhooks, order-reference lookup mismatches, and
> best-effort `after()` receipt dispatch by normalizing payment state onto a
> `payment_attempts` ledger, introducing atomic two-phase Postgres RPCs, adding
> PayPal webhook signature verification, and moving side effects to a
> transactional outbox — while paying down Effect `Layer` DI and
> `guards.baseline.json` debt on the touched payment surface.

## Branch Topology & Stacked PR Plan

```text
main
 └─ feat/offer-card-db          (PR #168: offer-level PLP views & sale_price)
     └─ feat/offer-card-ui      (PR #169: supazod numeric coercion, offer cards, type boundary)
         └─ feat/hono-effect-api        (PR #454: Hono + Effect core, /api/* migration, duplicate cleanup)
             └─ feat/payment-hardening  (this PR: full payment normalization, 2-phase RPCs, webhook sigs, outbox)
                 └─ chore/ci-contract-gates (next PR: db lint, pgTAP, OpenAPI/SupaZod drift gates)
```

Mina shopper concierge (`pedie-concierge` Cloudflare AI Gateway, pgvector/SQL
catalog RPCs, and search UI integration) remains deferred until after this stack
lands.

## Core Design Principles

1. **Full normalization — zero duplicated payment columns:**
   - **`offers`** owns inventory (`quantity`, `status`, pricing). `checkout_bag`
     continues to lock `offers` `FOR UPDATE` and reserve stock on `bag` →
     `payment_due`.
   - **`orders`** owns the commercial order and lifecycle only (`status`,
     totals, frozen `kes_usd_rate`/`gateway_currency`/`gateway_amount`,
     addresses, plus
     `settled_attempt_id uuid REFERENCES public.payment_attempts(id)` and
     `expires_at timestamptz`). Mutable payment columns (`payment_method`,
     `gateway_transaction_id`, `payment_metadata`) and the implicit
     `trg_handle_order_payment_state_transition` trigger are **dropped**.
   - **`payment_attempts`** is the single source of truth for every gateway
     interaction (`method`, `status`, `gateway_tx_id`, `receipt_number`,
     `amount`, `currency`, `raw_payload`).
   - **`vw_order_receipts`** joins `payment_attempts` so storefront/admin views
     keep a single clean read contract without duplicating columns on `orders`.
2. **Fat DB state machine, thin TS orchestrator:** Locking `orders`
   (`FOR UPDATE`), creating/superseding `payment_attempts`, transitioning
   `orders.status`, and enqueuing outbox jobs happen atomically inside
   `SECURITY DEFINER` Postgres RPCs (`SET search_path = ''`, structured
   `RAISE LOG` before every `RAISE EXCEPTION`). TypeScript never mutates
   `orders.status` directly.
3. **Idempotent, conflict-safe settlement:** Concurrent or retried payment
   initiations record distinct `payment_attempts` rows (with one active open
   attempt per order enforced at the DB level) instead of overwriting a single
   slot. Late callbacks arriving after expiry, cancellation, or unit sale
   quarantine the order into `paid_refund_required` rather than silently
   returning `200 Accepted`.
4. **Zero unverified webhooks:** Every PayPal webhook verifies
   `PAYPAL-TRANSMISSION-SIG` against PayPal's `verify-webhook-signature` API
   before touching database state, and resolves orders by `order.id`
   (`reference_id`) / `payment_attempts.gateway_tx_id` instead of
   `order_number`.
5. **Effect `Layer` DI & Three-Layer Import Map:** Payment services consume
   `SupabaseAdmin` and `RateLimiterService` via `@lib/effect` `Context.Tag`
   layers so tests inject mock layers cleanly without `mock.module`, and all
   new/modified tables, views, and RPCs flow through `types/supabase.ts` and
   `@schemas/supazod`.

## Chunked Execution Plan

### Chunk 1: Normalized Schema, `payment_attempts`, Two-Phase RPCs & Outbox

- **Migration (`bun db:mg payment_hardening` for UTC-0 Supabase timestamp):**
  - Extend `public.order_status` enum with `'paid_refund_required'`.
  - Create `public.payment_attempts` ledger (`id`, `order_id` FK `orders`,
    `method` [`payment_method`], `status` [`initiated` | `pending_gateway` |
    `succeeded` | `failed` | `superseded` | `expired`],
    `gateway_tx_id text UNIQUE` nullable, `receipt_number text` nullable,
    `amount numeric(12,2)`, `currency text`, `raw_payload jsonb`, `created_at`,
    `updated_at`) with RLS enabled (service-role / `authorize()` policies) and a
    partial unique index
    `UNIQUE (order_id) WHERE (status IN ('initiated', 'pending_gateway'))`.
  - Create `public.payment_outbox` transactional outbox (`id`, `order_id`,
    `attempt_id`, `event_type`, `payload jsonb`, `status` [`pending` |
    `processing` | `sent` | `failed`], `attempts`, `next_attempt_at`,
    `last_error`, `created_at`, `processed_at`) with RLS enabled.
  - Normalize `public.orders`:
    - Add `settled_attempt_id uuid REFERENCES public.payment_attempts(id)` and
      `expires_at timestamptz` (set on `checkout_bag`).
    - Drop `trg_handle_order_payment_state_transition` and
      `public.handle_order_payment_state_transition()`.
    - Drop `payment_method`, `gateway_transaction_id`, and `payment_metadata`
      from `public.orders`.
  - Update `public.vw_order_receipts` (and any dependent views/RPCs) to join
    `public.payment_attempts` via `orders.settled_attempt_id` so receipt views
    expose `payment_method`, `gateway_tx_id`, and `receipt_number` from one
    source of truth.
  - Implement atomic two-phase + settlement `SECURITY DEFINER` RPCs (every
    `RAISE EXCEPTION` preceded by `RAISE LOG`):
    1. `init_payment_attempt(p_order_id uuid, p_method public.payment_method, p_amount numeric, p_currency text)`:
       locks the `orders` row (`FOR UPDATE`), verifies
       `orders.status = 'payment_due'` (and not expired), supersedes any prior
       `initiated`/`pending_gateway` attempt on that order, and inserts a new
       `payment_attempts` row (`initiated`) before any external Daraja/PayPal
       HTTP call.
    2. `complete_payment_attempt(p_attempt_id uuid, p_gateway_tx_id text)`:
       attaches `CheckoutRequestID` / PayPal order ID to `payment_attempts`
       (`pending_gateway`) without touching `orders`; no-ops when a callback has
       already settled the attempt, since settlement records the authoritative
       gateway reference.
    3. `settle_payment_attempt(p_gateway_tx_id text, p_method public.payment_method, p_receipt_number text, p_raw_payload jsonb)`:
       locks the matching `payment_attempts` + `orders` + `offers` rows;
       idempotently returns if already settled; transitions `payment_due` →
       `processing`, sets `orders.settled_attempt_id`, marks the attempt
       `succeeded` with `receipt_number` + `raw_payload`, and inserts a
       `payment_receipt` job into `payment_outbox` inside the same transaction;
       or quarantines late post-expiry / cancelled / unit-unavailable payments
       into `paid_refund_required` + `payment_outbox` alert.
- **Type & Schema Regeneration:**
  - Verify migration against the ephemeral Supabase DB, then run `bun db types`
    to regenerate `types/supabase.ts` and `src/schemas/supazod.ts`.

### Chunk 2: PayPal Webhook Verification, Lookup Alignment & Two-Phase Service Flow

- **PayPal Client (`src/lib/payments/paypal.ts`):**
  - Add `verifyPayPalWebhookSignature(headers, rawBody)` calling
    `/v1/notifications/verify-webhook-signature` with `PAYPAL_WEBHOOK_ID` and
    `PAYPAL-TRANSMISSION-SIG`, `PAYPAL-TRANSMISSION-ID`,
    `PAYPAL-TRANSMISSION-TIME`, `PAYPAL-CERT-URL`, and `PAYPAL-AUTH-ALGO`.
- **Webhook Route & Service (`src/server/routes/webhooks.ts`,
  `src/server/services/payments.ts`):**
  - Pass request headers + parsed raw JSON into `handlePaypalWebhookEffect`.
  - Verify PayPal webhook signature before any DB read/write (fail with
    `UnauthorizedError` / `401` on invalid signature).
  - Resolve orders by `order.id` (`reference_id`) /
    `payment_attempts.gateway_tx_id` instead of `orders.order_number`, and
    settle through `settle_payment_attempt`.
- **Payment Orchestration & Read Callers (`src/server/services/payments.ts`,
  `src/lib/data/orders.ts`, `src/server/services/notifications.ts`,
  `src/app/(checkout)/checkout/page.tsx`):**
  - Update `initiateMpesaStkEffect` and `createPayPalCheckoutEffect` to run
    `init_payment_attempt` → external gateway call → `complete_payment_attempt`
    (marking the attempt `failed` if the gateway call rejects).
  - Update `processCapture` (`capturePaypalOrderEffect`) and
    `handleMpesaCallback` to settle exclusively via `settle_payment_attempt`.
  - Update `getOrderByPaymentRef`, `findOrderByCheckoutRequestId`,
    `getMpesaStatusEffect`, `sendOrderPaymentConfirmation`, and
    `checkout/page.tsx` to read payment attempt state via `payment_attempts` /
    `vw_order_receipts` instead of dropped `orders` columns.
  - Fix `TERMINAL_STATES` (`"delivered"` → `"fulfilled"`, include `"refunded"`
    and `"paid_refund_required"`).

### Chunk 3: Transactional Outbox Worker & `after()` Removal

- **Remove `after()` (`src/server/services/payments.ts`):**
  - Delete `after(() => sendOrderPaymentConfirmation(...))` calls from
    `processCapture` and `handleMpesaCallback`; receipt jobs are written
    atomically by `settle_payment_attempt`.
- **Outbox Drain Endpoint & Worker (`src/server/services/notifications.ts`,
  `src/server/routes/ops.ts`):**
  - Deployment requirement: schedule recurring authorized
    `POST /api/ops/outbox/drain` calls (e.g. every 1-2 minutes via Supabase
    `pg_cron` + `pg_net` or external scheduler with
    `x-outbox-secret: $OUTBOX_DRAIN_SECRET`).
  - Add `drainPaymentOutboxEffect` to claim due `payment_outbox` rows
    (`SKIP LOCKED` via RPC, with a lease so rows stranded in `processing` by a
    crash are reclaimable), dispatch `sendOrderPaymentConfirmation` (and mark
    `sent` or schedule exponential backoff / `failed`), and expose an internal
    `POST /api/ops/outbox/drain` route guarded by secret header for `pg_cron` +
    `pg_net`.

### Chunk 4: Scoped Tech Debt Paydown & Verification

Paid down directly within this branch's scope (from
`.gossip/TECH_DEBT_LEDGER.md`):

- **Effect `Layer` DI (`src/server/services/payments.ts`,
  `src/server/effectHttp.ts`, `src/server/services/payments.test.ts`):** Wire
  `SupabaseAdmin` and `RateLimiterService` `Context.Tag` layers from
  `@lib/effect` into the payment service so tests inject mock layers via
  `Effect.provide` without `mock.module` or growing `PaymentServiceDeps`.
- **`scripts/guards.baseline.json` paydown:** Ensure all new/modified SQL
  functions emit `RAISE LOG` before `RAISE EXCEPTION` (0 new SQL violations),
  and remove baselined entries for touched files as colocated test coverage is
  completed.
- **Test isolation & fixture alignment:** Update `orders` test fixtures
  (`orders-list.test.tsx`, `orders.test.ts`, `payments.test.ts`) to match the
  normalized schema, add unit/route/SQL tests for PayPal webhook signature
  verification, `order.id` resolution, concurrent `init_payment_attempt`
  locking, `paid_refund_required` quarantine, idempotent settlement retries, and
  outbox draining, and fix `mpesa-payment.test.tsx` `next/image` mock isolation
  if checkout UI is touched for `paid_refund_required` status handling.

## Out of Scope (Deferred)

- `newsletter_subscribers` table migration (`src/server/routes/ops.ts`).
- Group E coss UI imposter sweep (70 `pedie/*` lint warnings) and Zustand bag
  store consolidation.
- `chore/ci-contract-gates` (`supabase db lint`, pgTAP CI runner, Kotlin DTO /
  Ktor client codegen).
- Dedicated staff-facing refund-queue endpoint/view for inspecting quarantined
  `public.payment_attempts` rows (`refund_required_at IS NOT NULL`) without raw
  SQL.

## Verification Gates

- `bun run f` (`oxfmt --write .`)
- `bun run check` (`bun lint && bun types && bun guards`)
- `bun test` (all unit, route, and service tests)
- `bun run build` (Next.js production build validation)

### Chunk 5: Post-Review Hardening Batches (PR #455 Follow-Ups)

- **Batch 3A — Build/Vercel Fix, Repo Guards, Governing Docs & SQL/Types:**
  - `src/lib/admin/refine/dataProvider.ts`: boundary cast to
    `Parameters<typeof supabaseDataProvider>[0]` (without `as unknown`) +
    `// INTENTIONAL:` note so both local `tsc@7.2` and Vercel `next build` pass.
  - `scripts/guards.ts` (`CuDun`) + governing docs (`AGENTS.md`,
    `.oxlintrc.jsonc`, `.agents/skills/*/SKILL.md`, `scripts/guards.test.ts`):
    replace `as unknown as` with `@ts-expect-error TS2379` on `ast`, replace
    retired `runSafe` with `@lib/effect` (`rpcEffect`, `validatedRpcEffect`,
    `queryEffect`) + `runEffectOrThrow` / `Effect.runPromiseExit`.
  - `supabase/migrations/20261204171652_payment_hardening.sql`:
    - `BHaFK`: add `seq bigint GENERATED ALWAYS AS IDENTITY` on
      `payment_attempts` + composite index
      `(order_id, created_at DESC, seq DESC)` and set
      `created_at = clock_timestamp()` explicitly in `init_payment_attempt`.
    - `CuDvp`: lock `notification_log` row (`FOR UPDATE`) before reading
      `clock_timestamp()` in `claim_notification_send`; compute
      `next_attempt_at` from `clock_timestamp()` after row locking in
      `claim_payment_outbox`.
  - `CuDvv`: drop leftover `cancel_payment_due_order` from `eph` DB and
    regenerate `types/supabase.ts` + `src/schemas/supazod.ts` via
    `bun db types`.

- **Batch 3B — Email Outbox, Resend & Notifications:**
  - `src/server/services/notifications.ts`: derive `StartOutboxAttemptResult` /
    `ResendReservation` from `@schemas/supazod` (`CuDvQ`), handle 0-row fenced
    matches vs DB errors in `markRetryOrFailed` (`CuDvV`), and handle
    `start_payment_outbox_attempt` per-row failures without aborting the batch
    (`CuDvX`).
  - `src/lib/email/send.ts`: check `remainingMs` before provider retry
    (`CuDuw`), preserve `send_lease_expires_at` + `lease_token` on
    `send_timeout` and enforce `reservationToken` (`CuDu7`, `BL5wr`), preserve
    `status='sent'`, `provider_message_id`, and `sent_at` on forced-resend
    failure (`CuDu1`), and classify Resend SDK errors so only definitive
    rejections release the slot (`CuDux`, `BL5wr`).
  - Tests: `send.test.ts` (`CuDus`, `BL5wr`), `notifications.test.ts` (`CLDkB`
    real drain-to-sender live-lease test), `ops.test.ts` (`CuDvA`).

- **Batch 3C — Payment Services, Routes & Callback Hardening:**
  - `src/server/routes/payments.ts` (`CuDvE`): finite integer `ResultCode`,
    non-negative safe integer `Amount` (quarantining invalid amounts on
    `ResultCode === 0`).
  - `src/server/services/payments.ts`: swap `PM002`/`PM003` (`CuDvf`), return
    `500` `PAYMENT_RECONCILIATION_REQUIRED` + idempotent binding retry when all
    3 `completePaymentAttempt` writes fail (`CuDvh`), and validate Daraja
    config/URL/callback ingress prerequisites before STK push (`CuDvm`).
  - Tests: `payments.test.ts` (`BL5xZ`, `CuDvc`, `CuDvf`, `CuDvh`) and
    `webhooks.test.ts` (`CuDvN`).

- **Batch 3D — Checkout Data Layer, UI, Scripts & Runbooks:**
  - `src/lib/data/orders.ts`: 3-way `latestAttempt` / `paymentSummaryStatus`
    (`available` | `not_found` | `unavailable`) (`BHaEz`, `Brk61`), filter
    active attempts before `ORDER BY created_at DESC, seq DESC` (`Brk6n`), and
    `paid_refund_required` `ActiveOrderTotals` fallback (`Brk6w`).
  - `src/app/(checkout)/checkout/page.tsx` & `refund-required/page.tsx`:
    ownership check before empty-items redirect, redirect `paid_refund_required`
    to `/checkout/refund-required` with helpful customer order/reference details
    and dynamic `refund-support@<SITE_URL host>` email (`BL5xi`), and gate
    `PaymentRecovery` on
    `expiresAt !== null || gateway_tx_id || status === "failed"` (`BL5wK`).
  - `payment-recovery.tsx` (`Brk6j`) & `mpesa-payment.tsx` (`Brk7k`, `CuDuq`,
    `CuDvh`): key `PaymentRecovery` by `order.id`, gate success on
    `settlement_status === "settled"`, uncertain timeout message, handle
    `PAYMENT_RECONCILIATION_REQUIRED`, scope attempt-level `refund_required` to
    refresh server state without locking attempt B.
  - `scripts/mock-mpesa-callback.ts` (`BL5xJ`, `Brk6c`) &
    `openwiki/operations/runbooks.md` (`Brk6P`, `CuDuf`).
