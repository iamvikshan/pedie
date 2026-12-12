# Pedie Tech Debt & Follow-Up Ledger

> Tracked across Stack #258 (`#168` `feat/offer-card-db` → `#169`
> `feat/offer-card-ui` → `#454` `feat/hono-effect-api` → `#455`
> `feat/payment-hardening` → `#456` `chore/ci-contract-gates`). All `bun lint`
> errors are at `0` (70 warnings remain) and `runSafe` has been retired.
> Immediate post-merge follow-up scope is specified in
> `.gossip/POST_STACK_HARDENING_BLUEPRINT.md`.

## Remaining Debt (Prioritized)

### 1. Storefront UI Imposters (70 `bun lint` Warnings)

- **Scope:** `pedie/no-inline-alert`, `pedie/no-stretched-button`,
  `pedie/no-inline-badge`, `pedie/no-inline-skeleton`,
  `pedie/no-button-as-container`, and `pedie/no-native-disclosure` warnings
  (Group E of the coss UI migration, including `mpesa-payment.tsx` and
  `paypal-payment.tsx`).
- **Action:** Replace remaining inline imposters with `@components/ui/*`
  primitives, then flip those 6 rules from `"warn"` to `"error"` in
  `.oxlintrc.jsonc`.

### 2. Data-Boundary, Rate Limiting & Layer Injection

- **Rate limiting (Upstash → Supabase Postgres):** Replace `@upstash/ratelimit`
  / `@upstash/redis` in `RateLimiterServiceLive` (`src/server/effectHttp.ts`)
  and `createRateLimiter` (`src/lib/security/rateLimit.ts`) with a Postgres
  `public.rate_limits` table + `SECURITY DEFINER` `public.check_rate_limit` RPC
  that fails open on transport errors
  (`.gossip/POST_STACK_HARDENING_BLUEPRINT.md` §1).
- **`src/lib/data/offers.ts` (`callRpc`):** Still catches RPC errors and returns
  `null` so callers fall back to `[]`. Migrate callers to `validatedRpcEffect`
  and surface schema/RPC failures as real incidents.
- **Effect `Layer` wiring in `src/server/services/*`:** `SupabaseAdmin`,
  `RateLimiterService`, and `OrderCallerService` tags exist in
  `src/lib/effect.ts`; wire `Layer.provide` in `src/server/app.ts` and
  remaining service functions so tests can inject mock layers without
  `mock.module` (post-`#456`).
- **`src/schemas/api.ts` & `src/schemas/payment.ts`:** `newsletter_subscribers`
  is absent from `types/supabase.ts`, requiring a scoped `NewsletterTableClient`
  adapter in `src/server/routes/ops.ts`. Add the table migration and regenerate
  `types/supabase.ts` + `src/schemas/supazod.ts`.

### 3. Accepted-Risk Boundaries (`#454`)

- **No app-level `bodyLimit` (413) in `src/server/app.ts`:** Accepted as low
  risk for `#454` because no route sets `bodyLimit` today and platform/proxy
  limits bound request sizes; add a calibrated limit only after measuring max
  legitimate webhook/order payload sizes.
- **Client-supplied `x-forwarded-for` in `src/server/routes/ops.ts`:** The
  newsletter rate limiter keys on `x-forwarded-for` / `x-real-ip`; relies on the
  edge proxy overwriting `x-forwarded-for` before reaching the app.

### 3b. Database Snapshot CLI & Storefront Polish (`#168` / `#169` Deferments)

- **`scripts/db/snapshot.ts`:** Classify `postal_addresses`, `staff_members`,
  and `store_config`, and filter stale `carryFromMigrations` DML referencing
  dropped tables (`collection_items`) or pre-rename columns (`o.price`)
  (`.gossip/POST_STACK_HARDENING_BLUEPRINT.md` §2).
- **Storefront follow-ups:** Retire `promise-card.tsx` into `PromoCard`, scope
  `source`/`source_url` to affiliate/offsite offers with a shared
  `checkout-module.tsx` CTA handler, and clean up `footer-newsletter.tsx`
  (`.gossip/POST_STACK_HARDENING_BLUEPRINT.md` §3).

### 4. Store & Asset Hygiene

- **Bag state duplication:** Consolidate `src/store/bagStore.ts`,
  `src/store/bagContentsStore.ts`, and
  `src/app/(store)/_components/bag-contents-sync.tsx` into one store.
- **Git-tracked binaries:** Replace the 60+ `.webp` files in `bucket/` with an
  R2/Supabase Storage seed manifest.
- **Test isolation:**
  `src/app/(checkout)/checkout/_components/mpesa-payment.test.tsx` relies on
  `next/image` being mocked by an earlier test file in `happy-dom`; add a local
  `next/image` mock or shared test setup.

### 5. `scripts/guards.baseline.json` (163 Baselined Items)

- **Breakdown:** 133 files missing colocated tests, 1 remaining `.rpc()` outside
  Effect (`src/lib/data/orders.ts` or similar), and 29 SQL `RAISE EXCEPTION`
  sites lacking `RAISE LOG`. Pay down incrementally by deleting entries as files
  are touched.

## Stack #258 & Next PRs

1. **`feat/payment-hardening`** (active — see
   `.gossip/PAYMENT_HARDENING_BLUEPRINT.md`):
   - Harden `checkout_bag` (redefined in `20261204171652_payment_hardening.sql`)
     to enforce `oi.quantity <= off.quantity` for `'standard'` offers and active
     parent `products` / `product_variants` / `brands` checks (`-- ponytail:`
     from `#169`), and preserve the custom `ERRCODE`s (`P0404`, `P0409`,
     `P0400`) from `20261203120000_checkout_bag_errcodes.sql`.
   - Add PayPal webhook signature verification (`PAYPAL-TRANSMISSION-SIG`) and
     resolve orders by `order.id` (`reference_id`) instead of `order_number`.
   - Harden M-Pesa callback (`handleMpesaCallback`) with mandatory secret/IP
     checks outside production, deposit amount comparison, non-200 rejection
     signals, and atomic `status = 'payment_due'` preconditions; harden PayPal
     capture binding and ownership checks.
   - Remove unused `requireSingle` parameter from `PaymentServiceDeps` in
     `src/server/services/payments.ts`.
   - Introduce `payment_attempts` ledger and atomic two-phase Postgres RPCs
     (`init` / `complete` / `settle` + `paid_refund_required`) to eliminate
     1-of-1 inventory TOCTOU races and `gateway_transaction_id` overwrites.
   - Replace `after()` receipt dispatch in `src/server/services/payments.ts`
     with a Postgres transactional outbox drained via `pg_cron` + `pg_net`.
   - **Debt paid down in scope:** wire `SupabaseAdmin` / `RateLimiterService`
     Effect `Layer` DI in `src/server/services/payments.ts`, keep new/modified
     SQL functions compliant with `RAISE LOG`, and trim resolved
     `scripts/guards.baseline.json` entries on touched payment files.
2. **`chore/ci-contract-gates`** (PR 3 / `#456`):
   - Enforce `supabase db lint --level error`, `supabase test db` (pgTAP),
     `security_invoker = true` on views, and `git diff --exit-code` on
     `types/supabase.ts`, `src/schemas/supazod.ts`, and `/api/openapi.json`.
   - Generate verbatim Kotlin DTOs and Ktor clients from `/api/openapi.json`,
     and verify OpenAPI 3.1 `const` (`z.literal`) and type-array (`ResultCode`
     `z.union`) compatibility in the Kotlin generator.
3. **Mina Shopper Concierge** (deferred):
   - `pedie-concierge` Cloudflare AI Gateway + pgvector/SQL catalog RPCs +
     search UI integration.
3. **Post-Stack Hardening (fresh PR off `main` after `[skip release]` merge):**
   - See `.gossip/POST_STACK_HARDENING_BLUEPRINT.md`.
