# Post-Stack Hardening Blueprint

> Follow-up scope deferred from Stack #258 (`#168`, `#169`, `#454`, `#455`,
> `#456`) so the stack can land cleanly on `main` with `[skip release]` before
> cutting a release.

---

## 1. Migrate Rate Limiting from Upstash Redis to Supabase Postgres

- **Why:** Upstash free-tier quotas/rate-limiting caused
  `POST /api/payments/paypal/create` to fail with `429`
  (`c.map is not a function` from `@upstash/redis`) during live preview testing,
  and `RateLimiterServiceLive` in `src/server/effectHttp.ts` mapped transport
  failures into `RateLimitError` (`429`) instead of failing open.
- **Target Architecture:**
  - Add
    `public.rate_limits (key text primary key, count int not null, reset_at timestamptz not null)`
    with RLS enabled and no public policies.
  - Add `SECURITY DEFINER` RPC
    `public.check_rate_limit(p_key text, p_max integer, p_window_seconds integer) returns boolean`
    (`SET search_path = ''`) using atomic
    `INSERT ... ON CONFLICT (key) DO UPDATE`
    - `RETURNING`.
  - Update `RateLimiterServiceLive` (`src/server/effectHttp.ts`) and
    `createRateLimiter` (`src/lib/security/rateLimit.ts`) to call
    `check_rate_limit` via `SupabaseAdmin`, logging and failing open on DB
    transport errors rather than turning infra errors into `429`.
  - Remove `@upstash/ratelimit` and `@upstash/redis` dependencies and
    `UPSTASH_REDIS_*` env requirements; add pgTAP + Effect unit tests.

---

## 2. Database Snapshot CLI & Migration Chain Hygiene (`#168` Debt)

- **Classify remaining baseline tables (`scripts/db/snapshot.ts`):**
  - Add `postal_addresses` and `staff_members` to `TRANSIENT_TABLES`, and decide
    explicitly between `CARRIED_TABLES` vs `TRANSIENT_TABLES` for `store_config`
    so `unclassifiedTables()` succeeds on real schema dumps.
- **Filter stale historical DML in `carryFromMigrations`
  (`scripts/db/snapshot.ts`):**
  - Skip or rewrite statements referencing dropped tables (`collection_items`)
    or pre-rename columns (`o.price`) so generated baselines apply cleanly on
    fresh databases.
- **Squash `#168` intermediate migrations (optional before release):**
  - Consolidate the intermediate PLP / `sale_price` migrations (`20260805124652`
    through `20260806013834`) into clean, individually valid steps if desired,
    and expand proof coverage to invoke `apply_bag_coupon` and `checkout_bag`
    directly against a test bag (`PRRT_kwDORITWM86W0z5K`).
- **PLP filter / column-security follow-ups:**
  - Evaluate dynamic post-filter representative selection (`row_number` over the
    filtered set instead of pre-computed `is_representative`,
    `PRRT_kwDORITWM87ASv5R`) and extract the shared `get_filtered_products` /
    `get_facet_counts` predicate (`PRRT_kwDORITWM87ASv5b`).
  - Revoke `anon` column access to `offers.landed_cost` or move cost columns out
    of the anon-readable table (`PRRT_kwDORITWM87ASv6B`).

---

## 3. Remaining Offer-Card & Storefront UI Follow-Ups (`#168` / `#169`)

- **Retire `src/app/(store)/_components/promise-card.tsx`:** replace remaining
  usage with `PromoCard` (`OFFER_CARD_UI_CATCHUP.md` follow-up #6).
- **Consolidate offer CTA & `source` visibility:**
  - Restrict `source` / `source_url` exposure in `vw_plp_base` /
    `vw_offer_cards` to `affiliate` and `offsite` offers (with
    `whatsapp_offer_url(...)` for offsite).
  - Share one type-to-CTA handler between `OfferCard` and `checkout-module.tsx`.
- **Boy-scout `src/app/(store)/_components/footer-newsletter.tsx` cleanup:**
  - Replace the `sr-only` email label with a visible accessible `<label>`
    (`PRRT_kwDORITWM86W00bx`).
  - Remove the historical/archaeological comment above the form
    (`PRRT_kwDORITWM86W00bz`, `PRRT_kwDORITWM87ACc00`).
- **Kotlin codegen compile & Ktor request harness (`PRRT_kwDORITWM87ATZRQ`):**
  - Add a pinned Gradle/Kotlin JVM verification job that compiles
    `contracts/kotlin/Dto.kt` and `contracts/kotlin/ApiClient.kt` and exercises
    mock-engine Ktor requests (omitted optional fields, explicit `null` coupon,
    and authenticated calls).
- **Node vs Bun for `oxlint` plugin tests (`.devcontainer/devcontainer.json`):**
  - Re-evaluate whether `node` is needed in the devcontainer once `oxlint`
    supports Bun natively for JS plugins (`PRRT_kwDORITWM87AOrvi`).
---

## 4. Staff-Facing Refund Queue Discovery (`#455` Deferred Finding)

- **Context (`PRRT_kwDORITWM87AWBOT`):** Quarantined second charges stamp
  `public.payment_attempts.refund_required_at`, and
  `openwiki/operations/runbooks.md` documents the schema query for operators.
  Because `AGENTS.md` forbids running raw SQL directly against production,
  CodeRabbit suggested replacing the runbook SQL workflow with a permitted
  staff-facing endpoint or admin view.
- **Deferred Scope:** Evaluate whether a dedicated staff refund-queue API route
  or admin UI table (listing `payment_attempts WHERE refund_required_at IS NOT NULL`
  with `order_id`, `attempt_id`, `method`, `gateway_tx_id`, `receipt_number`,
  `collected_amount`, and `refund_required_at`) is needed now or YAGNI until
  staff refund volume warrants it.
