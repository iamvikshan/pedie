---
type: Playbook
title: Operations and Development Runbooks
description:
  Detailed walkthroughs for local database syncs, M-Pesa/PayPal integration
  testing, checkout state machines, and testing boundaries.
resource: /scripts/mockMpesaCallback.ts
tags: [operations, runbook, payments, database, testing, mpesa, paypal]
---

# Operations and Development Runbooks

This guide outlines key administrative developer workflows, integration
pathways, database maintenance scripts, and quality control commands.

---

## Local Database Development Pipeline

All schema modifications, testing, and migration checks must occur local-first.
Direct pushes to remote production branches are forbidden.

### 1. Start the Local Workspace Sandbox

Run the local Supabase container infrastructure:

```bash
bun db start
```

Note: Ensure Docker is active prior to starting.

### 2. Create a New Migration Script

Create a new timestamped migration:

```bash
bun db:mg <migration_name>
```

Write custom SQL schemas under the generated `supabase/migrations/` output.

### 3. Reset and Apply Schema Changes

To rebuild the local sandbox container and apply migrations:

```bash
bun db:reset
```

This applies the migration steps, updates `types/supabase.ts`, and regenerates
Zod structures under `src/schemas/supazod.ts`.

---

## Payment Gateways Integration Runbook

Pedie handles mobile payment triggers (M-Pesa STK Push) and credit cards (PayPal
REST API).

### M-Pesa STK Push Callback Testing

Local callback hooks require testing without safaricom sandbox constraints.

#### Step 1: Initialize an Active Order

Create an order on the storefront and record its UUID value. The order status
will initially be set to `bag`.

#### Step 2: Transition Order status to `payment_due`

Proceed to checkout and fill out shipping addresses. Confirming checkout changes
the status parameter in the database from `bag` to `payment_due`.

#### Step 3: Trigger the Local Callback Mock

Run the callback simulation script using the order UUID:

```bash
bun run mock:mpesa <order_id_uuid>
```

_(Alternative alias: `bun run mock:mpesa <id>` maps to
`scripts/mockMpesaCallback.ts`)_.

The simulation will:

1. Read the order amount (`amount_due_now`) from Supabase.
2. Build the exact webhook body format returned by Daraja APIs.
3. Fire a POST request to the local route handler
   `/api/payments/mpesa/callback`.
4. Update the order status to `processing` and verify transactional logs.

---

### Production M-Pesa Callback Ingress & Verification

In production (`VERCEL_ENV=production` or `NODE_ENV=production`),
`/api/payments/mpesa/callback` verifies callers via two layers:

- **Shared secret (`MPESA_CALLBACK_SECRET`)**: When set, requests must supply a
  matching `x-callback-secret` header. If `DARAJA_ENV` is not `"production"`,
  `MPESA_CALLBACK_SECRET` is mandatory in production (the handler fails closed
  without it).
- **Safaricom IP allowlist (`DARAJA_ENV=production`)**: Client IP is read from
  `x-real-ip`, then `x-vercel-forwarded-for`, then the first entry of
  `x-forwarded-for`. Production ingress / reverse proxies **must** overwrite or
  strip untrusted `x-forwarded-for`, `x-real-ip`, and `x-vercel-forwarded-for`
  headers before forwarding to the app, and should pair `DARAJA_ENV=production`
  with `MPESA_CALLBACK_SECRET` (for example via a query/header rewrite at the
  edge).

**Pre-enablement checklist (before enabling M-Pesa in production):**

1. Confirm `MPESA_API_URL`, `MPESA_CALLBACK_URL`, `MPESA_CONSUMER_KEY`,
   `MPESA_CONSUMER_SECRET`, `MPESA_SHORTCODE`, and `MPESA_PASSKEY` belong to the
   intended Daraja environment.
2. If `MPESA_CALLBACK_SECRET` is configured, verify that trusted ingress strips
   any client-supplied `x-callback-secret` / forwarded IP headers and injects
   the expected `x-callback-secret`.
3. Execute a controlled end-to-end callback test through production ingress and
   verify that the attempt settles in `public.payment_attempts` (HTTP
   `200 Accepted` alone does not confirm settlement, since rejected callbacks
   also return `Accepted`).

---

### Finding charges that require a refund

Quarantined charges—including a second charge on an order that is already
processing—are recorded in `public.payment_attempts` with `refund_required_at`
set. Prefer the attempt's `receipt_number` (the M-Pesa `MpesaReceiptNumber` or
captured PayPal capture ID) when present; when the provider omits a receipt or
capture ID, `receipt_number` is stored as `NULL` (never substituted with the
initiation `gateway_tx_id`). Use `gateway_tx_id` (PayPal order ID or M-Pesa
`CheckoutRequestID`) **only** to locate the corresponding provider capture or
transaction ID in the PayPal/Daraja dashboard before issuing a refund.

> **Legacy & Outbox Caution:** Migrated legacy `receipt_number` values and
> outbox `gateway_tx_id` fallbacks must be verified directly with the payment
> provider before issuing any refund—do not treat a legacy order reference or
> `CheckoutRequestID` as proof of a settled capture on its own.

#### Provider Refund Verification Details

- **PayPal**: Inspect `purchase_units[].payments.captures[]` on the PayPal order
  (via `gateway_tx_id`) to obtain the authoritative capture ID and captured
  amount/currency. When calling PayPal's capture refund endpoint
  (`POST /v2/payments/captures/{capture_id}/refund`):
  - Send an empty JSON body `{}` for a **full refund**, or
    `{ amount: { value, currency_code } }` for a **partial refund**.
  - Assign a unique `PayPal-Request-Id` header per refund operation and reuse it
    **only** for retries of that same operation. PayPal only deduplicates refund
    request IDs within its **45-day** retention window (not indefinitely);
    before retrying any unresolved refund outside the 45-day retention window,
    check PayPal's refund history on the capture/order to confirm the prior
    attempt did not already succeed.
- **M-Pesa (Daraja)**: Distinguish between `MpesaReceiptNumber` (the settled STK
  Push transaction ID stored in `receipt_number`) and `ConversationID` (returned
  by Daraja B2C / Transaction Reversal APIs). Reconcile the original
  `MpesaReceiptNumber` (or look it up from `CheckoutRequestID` in the Daraja
  portal) before initiating a reversal or B2C refund.

For **local/preview debugging**, the read-only schema reference below shows the
fields to inspect:

```sql
SELECT order_id, id AS attempt_id, method, gateway_tx_id, receipt_number,
       amount AS requested_amount, collected_amount, currency, refund_required_at
FROM public.payment_attempts
WHERE refund_required_at IS NOT NULL
ORDER BY refund_required_at;
```

`collected_amount` records the amount reported by M-Pesa. A null value means no
collected amount was recorded.

> **Note:** Never run raw SQL directly against production (see `AGENTS.md`).
> Until the dedicated staff-facing refund-queue endpoint/view tracked in
> `.gossip/PAYMENT_HARDENING_BLUEPRINT.md` ships, inspect quarantined production
> charges via a `service_role` admin query or read-only Supabase Dashboard
> inspection.

### Reconciling `uncertain_pending` Receipt Resends

If a receipt send times out or fails to persist its outcome,
`reserve_receipt_resend` blocks further manual resends with
`reason = 'uncertain_pending'` so the customer is not emailed twice with a new
idempotency key.

1. Check the Resend dashboard for the order's `dedupe_key`
   (`payment_confirmation:<order_id>`) and its latest idempotency key
   (`<dedupe_key>:<token>`).
2. Via a `service_role` admin action or read-only inspection + controlled admin
   update:
   - If Resend **delivered** the email, set `status = 'sent'`,
     `provider_message_id = '<id>'`, `sent_at = now()`, `last_error = NULL`,
     `resend_reserved_at = NULL`, `send_lease_expires_at = NULL`, and
     `lease_token = NULL` on `public.notification_log`.
   - If Resend **did not** receive/deliver the email, clear `last_error = NULL`,
     `resend_reserved_at = NULL`, `send_lease_expires_at = NULL`, and
     `lease_token = NULL` (keeping `status = 'failed'` if un-sent) so the
     customer or outbox can retry cleanly.

### PayPal Payment Validation & Mismatches

PayPal requires capturing payments on the server to prevent front-end tampering.

1. **Exchange Rates (USD Math)**: The database maintains `store_config` values
   mapping `kes_usd_rate` to convert KES invoices to USD requests
   (`gateway_amount` calculation).
2. **Post-payment Capture**: During webhook processing,
   `/api/payments/paypal/capture/route.ts` compares the captured USD value to
   the database `gateway_amount`.
3. **Tolerance Gates**: An `AMOUNT_TOLERANCE_USD` gate (defined as `$0.50`) is
   enforced. If the captured amount deviates from the expected invoice amount,
   the transaction fails with `amount_mismatch` and triggers security logging
   flags.

---

## Shipping Audit & Guest Cart Merging

- **Shipping Address Snapshotting**: To protect order history, validated address
  details are fully snapshotted inside the `shipping_address` JSONB column on
  the `orders` table. Subsequent profile address updates will never modify
  history.
- **PKCE Session Cart Merging**: If a customer populates their bag anonymously,
  items are linked to a guest token. Upon authentication/login events, client
  stores trigger the Supabase RPC `merge_guest_order`. This moves the guest
  order items to the user's permanent shopping bag.
- **Guest Checkout Identity Hardening**: Guest order claims are now tied to a
  unique `payment_identity` hash. Guest accounts verified via payment status are
  securely mapped to temporary claims that are promoted to full user accounts
  upon account registration completion.

---

## Testing & Quality Control Assurance

To guarantee system stability, developers must run formatting and type-checking
checks.

### 1. Code Formatting

Pedie has a zero-pollution policy on formatting. Format all code targets:

```bash
bun run f
```

### 2. Linting and Type Checking

Validate typing definitions:

```bash
bun run check
```

This runs `oxlint` constraints and executes type diagnostics.

### 3. Unit and Integration Tests

Execute component unit tests co-located inside the directories:

```bash
bun test
```

- **Mocking Strategy**: Backend query dependencies are mocked using Bun's native
  `mock.module` api (see `route.test.ts` setups).
- **RSC Testing**: Async React Server Components are rendered directly using:
  `render(await Component())`.

### 4. End-to-End browser Tests

Launch E2E headless validation:

```bash
bun run e2e
```

Or open the visual debugging interface:

```bash
bun run e2e:ui
```

E2E files are configured inside the `tests/` path.

---

## Workspace Backup & Restore Utility

Pedie provides a workspace migration and backup script in `scripts/migrate.ts`
mapped to `bun run mg`. This utility archives local settings, AI assistant
configurations, tool state, and Supabase database files, uploading it directly
to Cloudflare R2 for seamless agent/state transitions.

### Environment Requirements

Ensure the following credentials are configured in your local environment prior
to executing backup or restore routines:

- `R2_ACCOUNT_ID`: Cloudflare account ID.
- `R2_ACCESS_KEY_ID`: Cloudflare R2 Access Key ID.
- `R2_SECRET_ACCESS_KEY`: Cloudflare R2 Secret Access Key.

### Commands

**1. Create Backup Archive**

```bash
bun run mg backup
```

This command checks local environments, packages all targeted files, generates a
compressed tarball (`.tar.gz`), uploads the archive under the `migration/`
prefix to the Cloudflare R2 bucket `pedie-stuff`, maintains a 5-backup remote
retention limit, and performs local cleanup.

**2. Restore Workspace**

```bash
bun run mg restore
```

Downloads the newest database and settings tarball package, extracts files
locally, re-establishes workspace-to-Hermes skill symlinks
(`~/.hermes/skills/pedie-agents` pointing to `.agents`), and clones a fresh copy
of the Evershop catalog reference repository to `.gossip/evershop`.

**3. Restore Supabase Files Only**

```bash
bun run mg restore --supabase   # or -s
```

Stages the backup extraction in `/tmp` and extracts **only** the `supabase/`
subdirectory files (including seeds and schemas) into your active workspace
project. Non-database config changes inside `$HOME` or other workspace paths are
bypassed.

### Tracked Settings / Backup Paths

The utility snapshots specific system config vectors:

- **LLM / Assistant States**: `~/.gemini/config`,
  `~/.gemini/antigravity-cli/antigravity-oauth-token`,
  `~/.gemini/antigravity-cli/settings.json`, and
  `~/.gemini/antigravity-cli/jetski_state.pbtxt`.
- **Workspace Configs**: `~/.atlasrc`, `~/.rlscleanerrc`, `~/.omniroute`,
  `~/.openwiki`, `~/.config/opencode/opencode.json`, `{cwd}/.env`,
  `{cwd}/opencode.json`, and `{cwd}/.opencode/` plugin mappings.
- **Database Seeds**: `{cwd}/supabase/seed.sql` and `{cwd}/supabase/.temp/`.
- **Chat Logs**: `{cwd}/.gossip/`.
