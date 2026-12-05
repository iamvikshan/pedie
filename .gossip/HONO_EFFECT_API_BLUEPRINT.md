# Hono + Effect Multi-Client API Blueprint

> **Base branch:** `feat/offer-card-ui` (PR #169, stacked on
> `feat/offer-card-db` PR #168) **Target branch:** `feat/hono-effect-api`
> **Goal:** Replace scattered Next.js API route handlers and Server Actions with
> a single embedded Hono + `@hono/zod-openapi` + Effect-TS backend, eliminating
> duplicate modules while keeping the UI thin and dumb across Next.js, Kotlin
> (KMP), WhatsApp Flows, and future Mina concierge clients.

## Branch Topology & Stacked PR Plan

```text
main
 └─ feat/offer-card-db          (PR #168: offer-level PLP views & sale_price)
     └─ feat/offer-card-ui      (PR #169: supazod numeric coercion, offer cards, type boundary)
         └─ feat/hono-effect-api        (PR 1: Hono + Effect core, /api/* migration, duplicate cleanup)
             └─ feat/payment-hardening  (PR 2: payment_attempts, 2-phase RPCs, webhook sigs, outbox)
                 └─ chore/ci-contract-gates (PR 3: db lint, pgTAP, OpenAPI/SupaZod drift gates)
```

Mina shopper concierge (Cloudflare AI Gateway `pedie-concierge`, pgvector/SQL
catalog RPCs, and search UI integration) is explicitly deferred until after this
stack lands.

## Core Design Principles

1. **One HTTP surface for all clients:** Next.js Client Components call `/api/*`
   directly via Hono's typed `hc<AppType>` client. React Server Components
   (`page.tsx`) call `src/server/services/*` directly during SSR without HTTP
   self-fetches.
2. **Fat DB + Fat `src/server/services/*`, Dumb UI:** Moving mutations from
   Server Actions to `/api/*` must not push orchestration into React. Multi-step
   workflows (ownership check, `checkout_bag` freeze-on-pay, gateway call)
   execute inside a single Hono endpoint / service call.
3. **Three-Layer Import Map preserved:** All imports continue to route through
   `types/supabase.ts` (`@app-types/supabase`), `src/schemas/supazod.ts`
   (`@schemas/supazod`), and `src/lib/effect.ts` (`@lib/effect`).
4. **Little code that does more:** Collapse duplicate helpers, delete dead
   `_account/` routes, and share pure domain rules (`resolveOffer`) across all
   clients.

## Target Directory Structure (PR 1)

```text
src/
├── app/
│   ├── api/[[...route]]/route.ts      # Single Hono (hono/vercel) catch-all + /api/openapi.json
│   └── (auth)/, (checkout)/, (elpida)/, (store)/
├── server/                            # Pure Hono + shared backend (zero Next UI coupling)
│   ├── app.ts                         # OpenAPIHono app, CSRF/Origin guard, Effect HTTP exit mapper
│   ├── routes/
│   │   ├── orders.ts                  # Bag item add/remove, draft contact/shipping, coupon, checkout, cancel, claim, receipt resend
│   │   ├── payments.ts                # PayPal create/capture + M-Pesa stkpush/status
│   │   ├── webhooks.ts                # PayPal webhook + Safaricom M-Pesa callback
│   │   ├── catalog.ts                 # Search suggestions + offer resolution endpoints
│   │   └── ops.ts                     # Newsletter subscription, cache revalidation, health
│   └── services/
│       ├── orders.ts                  # Shared Effect services for bag, checkout, ownership, claim
│       ├── payments.ts                # PayPal & M-Pesa orchestration
│       ├── notifications.ts           # Payment receipt dispatch & cooldown-gated resend
│       └── catalog.ts                 # Search suggestions + resolveOffer()
├── lib/
│   ├── effect.ts                      # Domain TaggedErrors, Context.Tag Layers, validatedRpcEffect, runToHttp
│   ├── api/client.ts                  # Typed Hono hc<AppType> browser client
│   ├── data/                          # Existing RSC fetchers
│   ├── payments/                      # Pure gateway HTTP clients (mpesa.ts, paypal.ts)
│   ├── supabase/                      # Client/server/admin factories
│   └── format.ts                      # Single price & display-pricing module
└── schemas/
    └── supazod.ts                     # Single Zod + OpenAPI source of truth
```

## Detailed Changes for PR 1 (`feat/hono-effect-api`)

### 1. Effect Error Model & Dependency Injection (`src/lib/effect.ts`)

Replace ad-hoc `Effect.runPromise` + `Effect.promise` + `Effect.catchAllDefect`
blocks and the hardcoded `runSafe<T>(Effect<T, SupabaseRPCError>)` signature:

- **Domain `Data.TaggedError` types:**
  - `UnauthorizedError` (401)
  - `ForbiddenError` (403)
  - `NotFoundError` (404, existing)
  - `BadRequestError` / `ValidationError` (400)
  - `ConflictError` (409, e.g. order not in `payment_due`)
  - `RateLimitError` (429)
  - `GatewayError` (502, PayPal / Daraja upstream failures)
  - `ServiceUnavailableError` (503, gateway killswitches)
  - `SupabaseQueryError` / `SupabaseRPCError` (500, existing)
- **`Context.Tag` Services & `Layer`:**
  - `SupabaseAdmin` (`createAdminClient()`)
  - `OrderCaller` (`resolveOrderCaller()` from Supabase auth + guest `sid`
    cookie, or bearer token for mobile)
  - `RateLimiter` (`@upstash/ratelimit` wrapper)
- **`validatedRpcEffect`:** Closes Stage 3 of
  `openwiki/architecture/type-boundary.md` by parsing RPC outputs inside Effect
  and failing loudly with `ValidationError` instead of returning `[]`.
- **Centralized HTTP exit mapper:** One `runEffectToResponse(c, effect)` helper
  in `src/server/app.ts` using `Effect.runPromiseExit` + `Cause.match` so route
  handlers contain zero `try/catch` or status boilerplate.

### 2. Embedded Hono + OpenAPI Router (`src/server/app.ts` & `src/app/api/[[...route]]/route.ts`)

- Mount `OpenAPIHono` via `handle(app)` from `hono/vercel` for `GET`, `POST`,
  `PATCH`, `DELETE`.
- Expose `/api/openapi.json` directly from the same `supazod`-derived schemas
  (`@hono/zod-openapi`) so Kotlin DTOs and Ktor clients generate verbatim with
  zero manual types.
- Apply Hono `csrf()` / `Origin` verification middleware to cookie-authenticated
  mutating routes while exempting `/api/webhooks/*` and bearer-token clients.
- Delete `src/lib/api/handler.ts` (`withApiHandler`) and all scattered
  `src/app/api/*/route.ts` files.

### 3. Server Actions & Client Migration

- Extract business mutations from `src/lib/actions/orders.ts`, `order-claim.ts`,
  and `notifications.ts` into `src/server/services/orders.ts` and
  `src/server/services/notifications.ts`.
- Expose REST/RPC endpoints under `/api/orders/*`, `/api/payments/*`,
  `/api/webhooks/*`, `/api/catalog/*`, and `/api/ops/*`.
- Switch client components in `(store)`, `(checkout)`, and `(auth)` to call
  `/api/*` via `hc<AppType>` (`src/lib/api/client.ts`) + `router.refresh()`
  where per-session server state updates, then delete `src/lib/actions/*`.

### 4. Duplicate & Anomaly Cleanup

- **Format collision:** Merge `src/lib/format/price.ts` into
  `src/lib/format.ts`, drop the 1-line `formatKes` alias, and derive pricing
  display types from `@schemas/supazod`.
- **Order helpers:** Consolidate `src/lib/helpers/orderOwnership.ts`,
  `orderOwnership.server.ts`, and `orderClaim.ts` into
  `src/server/services/orders.ts`.
- **Buried domain logic:** Move
  `src/app/(store)/products/[slug]/_components/resolve-offer.ts` (and its test)
  to `src/server/services/catalog.ts` (or a shared pure
  `@lib/catalog/resolveOffer.ts` module) so web, Kotlin, and WhatsApp share one
  contract.
- **Dead / misplaced files:** Remove tombstoned `src/app/_account/` (24 files)
  and `types/banned/`, and relocate `supabase/migrations/offerCards.test.ts` to
  `src/lib/data/`.
- **Newsletter cleanup:** Replace
  `(supabase.from as any)("newsletter_subscribers")` and hand-rolled email regex
  in `newsletter` with `publicNewsletterSubscribersInsertSchema`.

## Follow-Up Stacked PRs (Out of Scope for PR 1)

### PR 2: Checkout & Payment Hardening (`feat/payment-hardening`)

- **PayPal webhook security & ID fix:** Verify `PAYPAL-TRANSMISSION-SIG` via
  PayPal's `verify-webhook-signature` API, resolve orders by `order.id`
  (`reference_id`) instead of `order_number`, and route settlement through the
  shared payment settlement path.
- **`payment_attempts` ledger & atomic two-phase RPCs:**
  - `init` RPC locks the 1-of-1 `offers` unit and `orders` row in Postgres
    before calling Daraja/PayPal, preventing TOCTOU double-booking.
  - `complete` RPC attaches the gateway reference (`CheckoutRequestID` / PayPal
    order ID) to `payment_attempts` without overwriting
    `orders.gateway_transaction_id`.
  - `settle` RPC handles idempotent webhook retries and quarantines late
    post-expiry payments into `paid_refund_required`.
- **Transactional outbox:** Move post-payment receipt emails
  (`after(() => sendOrderPaymentConfirmation(...))`) and future WhatsApp/R2
  cleanup into a Postgres outbox table written inside the settlement transaction
  and drained via `pg_cron` + `pg_net`.

### PR 3: CI Gates & Multi-Client Codegen (`chore/ci-contract-gates`)

- Add `supabase db lint --level error`, `supabase test db` (pgTAP), and
  `git diff --exit-code` checks on `types/supabase.ts`,
  `src/schemas/supazod.ts`, and `/api/openapi.json` to CI.
- Enforce `security_invoker = true` on all public views in CI.
- Wire automated Kotlin DTO / Ktor client generation from `/api/openapi.json`.

## Verification Gates

- `bun run f` (oxfmt)
- `bun run check` (`bun lint && bun types && bun guards`)
- `bun test` (colocated unit & route tests for every new service/route)
- `bun run build` (Next.js production build validation)
