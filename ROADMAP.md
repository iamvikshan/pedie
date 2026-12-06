# Pedie — Master Execution Roadmap

**Last Updated:** 2026-12-06  
**Version line:** `v0.0.0-alpha.x` → `v0.0.1-beta.0` → `v0.0.1` (no `v1.0.0`
planned) · **Shipped:** alpha.1, alpha.2 · **Active Priority 0:**
**`v0.0.0-alpha.3` — Admin Back Office, Offer-Card Stack (#168–#456) &
Post-Stack Hardening.**

> Living, priority-0 reference — **this doc leads.** `openwiki/architecture/*`
> is background context and may lag; when they disagree, trust the code and this
> roadmap.

**TL;DR:** The e2e guest storefront shipped (**alpha.1**) and was hardened
through payment identity, durable branded receipts, and official M-Pesa/PayPal
marks (**alpha.2**, #132). The **Admin Back Office** foundation landed on `main`
(#136, **release uncut**), and Stack **#258** (`#168` `feat/offer-card-db` →
`#169` `feat/offer-card-ui` → `#454` `feat/hono-effect-api` → `#455`
`feat/payment-hardening` → `#456` `chore/ci-contract-gates`) brings per-offer
cards, shape-based SupaZod numeric coercion, **Hono + `@hono/zod-openapi` +
Effect-TS**, transactional payment hardening + outbox, and CI contract/Kotlin
codegen gates. Stack #258 is intended to land with `[skip release]` followed by
a dedicated hardening PR (`.gossip/POST_STACK_HARDENING_BLUEPRINT.md`).

---

## Priority 0 — Admin Back Office (`v0.0.0-alpha.3`) & Offer-Card Stack

### Foundation — SHIPPED (#136, on `main`, release uncut)

- [x] `(elpida)` route group + shell (sidebar + topbar); unified DESIGN.md
      tokens scoped to `.elpida`; `cn` + `card`/`separator` shadcn primitives;
      `@tanstack/react-query` foundation; storefront ⇏ admin import-boundary
      lint.
- [x] Staff RBAC — `staff_members` roster, `role_permissions` matrix,
      `authorize()` / `current_staff_role()` / `post_auth_landing()`, custom
      access-token hook (`staff_role` → JWT). **Folded into `public`** (RLS +
      `authorize()` are the security boundary — _not_ a separate `admin`
      schema). Legacy `is_admin()` / `user_role` / `profiles.role` purged.
- [x] Staff gate — `proxy.ts` JWT edge gate + roster-backed `(elpida)` layout
      (instant revoke) + role-based post-auth landing (staff → their console;
      non-staff → validated `next`; never home).
- [x] Hygiene — old admin PoC deleted; `googleapis` + dead `api/sync` /
      `api/email` ghosts removed; pgvector fix (fresh applies); three-layer
      import-map compliance; supazod regen.

### Offer-Card Stack — IN REVIEW (#168 `feat/offer-card-db`, #169 `feat/offer-card-ui`)

- [x] Per-offer PLP views (`vw_plp_base`, `vw_collection_members`,
      `vw_offer_cards`), `price` → `sale_price` rename,
      `security_invoker = true` views, and `vw_sitemap_products`.
- [x] Migration proof blocks, `collections_promo_shape`, and badge-pairing
      remediation hardened on `#168`.
- [x] Shape-based numeric coercion in `scripts/db/supazod.ts`, `offer-card.tsx`,
      `collection-rail.tsx`, and `resolve-offer.ts` configurator resolver.
- [~] Defer remaining `snapshot.ts` and storefront polish items (`promise-card`
  retirement, `source`/`source_url` scoping, `footer-newsletter.tsx` cleanup) to
  `.gossip/POST_STACK_HARDENING_BLUEPRINT.md` after Stack #258 lands.

### Remaining Admin & UI Debt

- [~] **Orders** — first CRUD module (PR #137): list + read-only detail
  (`vw_order_receipts` + `vw_order_items`) + status-transition write via
  `set_order_status` RPC. IMEI-bound fulfilment deferred to Units.
- [~] **UI migration to coss ui — A–D shipped, E–H open.** Remaining: **E**
  imposter sweep (70 `pedie/*` warnings), **F** first-party particles, **G**
  routes, **H** final.
- [x] **Convention enforcement — SHIPPED** (`scripts/oxlint-plugin-pedie.ts` +
      `scripts/guards.ts` + `scripts/guards.baseline.json`).
- [x] **Zero `bun lint` errors** — all 31 errors resolved (70 Group E warnings
      and 163 baselined `guards.baseline.json` entries tracked in
      `.gossip/TECH_DEBT_LEDGER.md`).
- [ ] **Units** — intake · IMEI/GSMA + quarantine · grading · inspection + wipe
      attestation · photography · per-unit ledger.
- [ ] Products · Collections (catalog).
- [ ] **Payments core** — M-Pesa monitor, C2B unmatched queue, reconciliation,
      reversals, B2C payouts + per-unit COGS/margin.
- [ ] Customers · Settings · Staff management · core analytics · audit log.
- [ ] Auth cycle completion — proper logout endpoint so staff sign-in/out/revoke
      is fully testable.
- [ ] Prod owner seed at go-live.
- [~] **`bun db` — migration snapshot and ledger repair** (PR #167): `carry.ts`
  and `repair.ts` landed; remaining: `snapshot.ts` fixes
  (`.gossip/POST_STACK_HARDENING_BLUEPRINT.md`), repair runner, and retiring
  `scripts/db/supabase.sh`.

---

## Priority 1 — Multi-Client Hono API, Effect Services & Payment Hardening

Blueprints & debt tracking: `.gossip/PAYMENT_HARDENING_BLUEPRINT.md`,
`.gossip/POST_STACK_HARDENING_BLUEPRINT.md`, and `.gossip/TECH_DEBT_LEDGER.md`.

- [x] **Hono + Effect Core & Duplicate Cleanup (`feat/hono-effect-api`, PR
      #454)**
  - Expanded `src/lib/effect.ts` with domain `Data.TaggedError`s, `Context.Tag`
    dependency injection (`SupabaseAdmin`, `OrderCallerService`,
    `RateLimiterService`), and `validatedRpcEffect`; retired `runSafe` across
    the entire repository.
  - Mounted embedded `OpenAPIHono` at `src/app/api/[[...route]]/route.ts` with
    `/api/openapi.json` and centralized `HTTPException` Effect mapper
    (`src/server/effectHttp.ts`).
  - Migrated all `src/app/api/*` routes and `src/lib/actions/*` mutations into
    `src/server/services/*` + `src/server/routes/*`, switched web client callers
    (`useNewsletter`, `search-bar`, `orders`, `mpesa-payment`, `paypal-payment`)
    to `hc<AppType>`, and deleted `src/lib/actions/*`, `src/lib/helpers/order*`,
    and `src/lib/api/handler.ts`.
  - Removed flagged duplicates and dead code: merged `src/lib/format/price.ts`
    into `src/lib/format.ts`, moved `resolve-offer.ts` to
    `src/lib/catalog/resolveOffer.ts`, relocated
    `supabase/migrations/offerCards.test.ts` to `tests/offerCards.test.ts`, and
    deleted `src/app/_account/` and `types/banned/`.
- [x] **Checkout & Payment Hardening (`feat/payment-hardening`, PR #455)**
  - Added PayPal webhook signature verification (`PAYPAL-TRANSMISSION-SIG`) and
    resolved orders by `order.id` (`reference_id`).
  - Introduced `payment_attempts` ledger and atomic two-phase Postgres RPCs
    (`init` / `complete` / `settle`) to eliminate 1-of-1 inventory TOCTOU races
    and quarantine late post-expiry callbacks into `paid_refund_required`.
  - Replaced `after()` receipt dispatch with a Postgres transactional outbox
    drained via `pg_cron` + `pg_net`.
- [x] **CI Gates & Multi-Client Codegen (`chore/ci-contract-gates`, PR #456)**
  - Enforced `supabase db lint --level error`, `supabase test db` (pgTAP),
    `security_invoker = true` on views, and `git diff --exit-code` on
    `types/supabase.ts`, `src/schemas/supazod.ts`, and `/api/openapi.json`.
  - Generated verbatim Kotlin DTOs and Ktor clients from `/api/openapi.json`.
- [ ] **Post-Stack Hardening (fresh PR off `main` after `[skip release]` merge —
      `.gossip/POST_STACK_HARDENING_BLUEPRINT.md`)**
  - Migrate rate limiting (`RateLimiterServiceLive` and `createRateLimiter`)
    from Upstash Redis to Supabase Postgres (`public.rate_limits` +
    `public.check_rate_limit` RPC, fail-open on transport errors).
  - Fix `scripts/db/snapshot.ts` table classification (`postal_addresses`,
    `staff_members`, `store_config`) and stale `carryFromMigrations` DML.
  - Complete remaining `#168` / `#169` storefront polish (`promise-card.tsx`
    retirement, `source`/`source_url` scoping + shared CTA handler,
    `footer-newsletter.tsx` cleanup).

**Then:** Phase B (eTIMS — hard gate — deliveries, RMA, WhatsApp/SMS, discounts,
CMS, **Mina shopper concierge** via `pedie-concierge` CF AI Gateway + search UI
integration) → Phase C (premium UX, trade-in, repairs) → Phase D (deferred /
YAGNI).

---

## Release Milestones

| Version            | Focus                                                                           | Status          |
| ------------------ | ------------------------------------------------------------------------------- | --------------- |
| **v0.0.0-alpha.1** | E2E guest storefront (catalog, faceting, collections, two-bag model, PDP)       | **Shipped**     |
| **v0.0.0-alpha.2** | Payment identity, durable receipts, RLS receipts, official payment marks (#132) | **Shipped**     |
| **v0.0.0-alpha.3** | **Admin Back Office** — foundation shipped (#136); release cut once functional  | **Active (P0)** |
| **v0.0.1-beta.0**  | Admin-unblocked: IMEI verification, per-device photos, commerce feeds           | Planned         |
| **v0.0.1**         | Account dashboard UI, storefront revamp (unified DESIGN.md rebrand), trade-in   | Planned         |

---

## Known storefront debt (non-blocking, ~85% → 100% when addressed)

- `OrderDetailItem` / `OrderItem` and the newsletter insert type are
  hand-written / banned-stub typed; the fix is supazod-deriving them.
  `(store)/orders/[id]` is legit guest order-tracking.
- **The bag caps only the AVAILABLE tail.** A shopper holding twenty units of
  one product still pages twenty times, because owned units are never cut and
  nothing yet collapses them.
- **`get_offer_siblings` has no colocated SQL test.**

---

## Standing laws (unchanged)

Fat-DB / dumb-UI · no client-side money math · no affixes on identifiers · RLS
on every table · colocated tests · `DESIGN.md` tokens only (no raw hex) · no
dead links · structured logging (no silent failures) · **three-layer import
map** (`types/supabase`, `@schemas/supazod`, `@lib/effect`) · **supazod-direct**
(no ad-hoc Zod primitives) · no direct `effect` / `zod` / `@supabase` imports.
Full numbered decision log lives in `openwiki/`.

**Codified 2026-07-26** (details in `admin.md` §Amendments): **Refine =
CRUD-screen accelerator only** (single resource / view); workflow verbs,
aggregations, transactions, cross-service fan-out → **native
Supabase-in-Effect**; N+1 beaten in the DB first (views/RPCs), then embeds /
`useMany` batching, never per-row hooks in a list. **Staff writes go through
column-scoped `SECURITY DEFINER` RPCs**, not blanket UPDATE policies.
**Primitives:** **Base UI LOCKED** as elpida's single headless system; elpida
uses themed shadcn Base UI in `components/ui`; legacy storefront primitives are
renamed `banned-*` and never used in new code; the no-inline-primitive rule
holds. **Docs:** `admin.md` + `ROADMAP.md` are hand-authored living docs (edited
inline); `openwiki/log.md` is append-only; other `openwiki/*` are
pipeline-generated (not hand-edited).
