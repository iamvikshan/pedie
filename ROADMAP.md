# Pedie — Master Execution Roadmap

**Last Updated:** 2026-12-04  
**Version line:** `v0.0.0-alpha.x` → `v0.0.1-beta.0` → `v0.0.1` (no `v1.0.0`
planned) · **Shipped:** alpha.1, alpha.2 · **Active Priority 0:**
**`v0.0.0-alpha.3` — Admin Back Office & Offer-Card Stack (#168, #169).**

> Living, priority-0 reference — **this doc leads.** `openwiki/architecture/*`
> is background context and may lag; when they disagree, trust the code and this
> roadmap.

**TL;DR:** The e2e guest storefront shipped (**alpha.1**) and was hardened
through payment identity, durable branded receipts, and official M-Pesa/PayPal
marks (**alpha.2**, #132). The **Admin Back Office** foundation landed on `main`
(#136, **release uncut**), and the offer-card DB/UI stack (**#168**
`feat/offer-card-db` and **#169** `feat/offer-card-ui`) aligns
PLP/PDP/collections around per-offer cards and shape-based SupaZod numeric
coercion. Next in the stack is unifying the backend on **Hono +
`@hono/zod-openapi` + Effect Layers** so Next.js, Kotlin (KMP), WhatsApp Flows,
and future Mina concierge share one typed API surface.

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
- [x] Shape-based numeric coercion in `scripts/db/supazod.ts`, `offer-card.tsx`,
      `collection-rail.tsx`, and `resolve-offer.ts` configurator resolver.
- [~] Resolve remaining #169 review threads (see
  `.gossip/OFFER_CARD_UI_CATCHUP.md`) and merge #168 → #169.

### Remaining Admin & UI Debt

- [~] **Orders** — first CRUD module (PR #137): list + read-only detail
  (`vw_order_receipts` + `vw_order_items`) + status-transition write via
  `set_order_status` RPC. IMEI-bound fulfilment deferred to Units.
- [~] **UI migration to coss ui — A–D shipped, E–H open.** Remaining: **E**
  imposter sweep, **F** first-party particles, **G** routes, **H** final.
- [x] **Convention enforcement — SHIPPED** (`scripts/oxlint-plugin-pedie.ts` +
      `scripts/guards.ts` + `scripts/guards.baseline.json`).
- [ ] **Pay down the surfaced debt** — 87 lint findings (30 errors concentrated
      in `api/` route handlers as `no-unsafe-*`, 57 warnings for inline
      imposters) plus baselined `guards.baseline.json` entries.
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
  and `repair.ts` landed; remaining: `snapshot.ts`, repair runner, and retiring
  `scripts/db/supabase.sh`.

---

## Priority 1 — Multi-Client Hono API, Effect Services & Payment Hardening

Detailed blueprint: `.gossip/HONO_EFFECT_API_BLUEPRINT.md`. Delivered as a clean
stacked sequence on top of `#169`:

- [ ] **Hono + Effect Core & Duplicate Cleanup (`feat/hono-effect-api`)**
  - Expand `src/lib/effect.ts` with domain `Data.TaggedError`s, `Context.Tag`
    dependency injection (`SupabaseAdmin`, `OrderCaller`, `RateLimiter`),
    `validatedRpcEffect`, and a centralized HTTP exit mapper.
  - Mount embedded `OpenAPIHono` at `src/app/api/[[...route]]/route.ts`
    (`hono/vercel`) with `/api/openapi.json` auto-generated from
    `@schemas/supazod`.
  - Migrate all `src/app/api/*` routes and `src/lib/actions/*` mutations into
    `src/server/services/*` + `src/server/routes/*`, switch web client calls to
    `hc<AppType>`, and delete `src/lib/actions/*` and `src/lib/api/handler.ts`.
  - Remove flagged duplicates and dead code: merge `src/lib/format/price.ts`
    into `src/lib/format.ts`, consolidate `src/lib/helpers/order*`, move
    `resolve-offer.ts` out of `_components/`, relocate
    `supabase/migrations/offerCards.test.ts`, and delete `src/app/_account/` and
    `types/banned/`.
- [ ] **Checkout & Payment Hardening (`feat/payment-hardening`)**
  - Add PayPal webhook signature verification (`PAYPAL-TRANSMISSION-SIG`) and
    fix `order.id` (`reference_id`) lookup.
  - Introduce `payment_attempts` ledger and atomic two-phase Postgres RPCs
    (`init` / `complete` / `settle`) to eliminate 1-of-1 inventory TOCTOU races
    and quarantine late post-expiry callbacks into `paid_refund_required`.
  - Replace `after()` receipt dispatch with a Postgres transactional outbox
    drained via `pg_cron` + `pg_net`.
- [ ] **CI Gates & Multi-Client Codegen (`chore/ci-contract-gates`)**
  - Enforce `supabase db lint --level error`, `supabase test db` (pgTAP),
    `security_invoker = true` on views, and `git diff --exit-code` on
    `types/supabase.ts`, `src/schemas/supazod.ts`, and `/api/openapi.json`.
  - Generate verbatim Kotlin DTOs and Ktor clients from `/api/openapi.json`.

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
  `(store)/orders/[id]` is legit guest order-tracking; `_account/` gets deleted
  in `feat/hono-effect-api`.
- **The bag caps only the AVAILABLE tail.** A shopper holding twenty units of
  one product still pages twenty times, because owned units are never cut and
  nothing yet collapses them.
- **`revalidatePath("/", "layout")` survives in `cancelOrder`**, while
  `addOrderItem` and `removeOrderItem` rely on `router.refresh()`. Moving
  mutations to `/api/*` eliminates `revalidatePath` from order actions.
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
