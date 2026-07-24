# Pedie — Master Execution Roadmap

**Last Updated:** 2026-07-23 **Current Branch:** `fix/payment-identity`
(post-#129 payment hardening) **Current Version:** `v0.1.0` (package `0.1.0`).
Workflow-generated release ghosts are owner-managed and intentionally ignored by
agents; release-reference cleanup remains manual.

**TL;DR:** The e2e guest storefront shipped as **v0.0.0-alpha.1** — catalog +
faceting, collection routes, CDN-in-DB, SEO JSON-LD, data integrity (2c),
DB-driven offer/CTA + two-bag payment model (3a), condition-first variant
selector, per-color image waterfall, trust-page stubs, branded 404, every
footer/nav link resolving. 57 decisions locked. Since then, two hardening
passes: **#128 (merged)** fixed guest checkout at the payment endpoints, added
the M-Pesa killswitch, forgiving phone normalization, and a Kenya county picker,
and reconciled the `payment_method` default. **#129 (merged)** shipped unique
one-of-one bags and the tabbed, freeze-on-pay checkout redesign. The immediate
post-#129 hardening closes a deeper identity edge case: user and guest `sid` are
resolved independently at every payment boundary, guest orders can be claimed
only after authentication, existing-account and true-guest emails receive the
correct post-payment account path, Preview uses sandbox gateways, and method
errors remain isolated. Next up is the final storefront revamp (vs Pedie 2.0)
and Phase 11a (trust-page real content).

## Execution Sequence

```
Storefront finishing                 ← shipped as v0.0.0-alpha.1
  → Guest-checkout + bag/checkout hardening  ← #128/#129 shipped
    → Payment identity + account claim hardening ← now
      → Final storefront revamp (vs Pedie 2.0)   ← queued
        → Phase 11a                    ← trust pages & messaging
          → Phase 7                    ← auth + accounts
            → Phase 11b                ← trust features (admin-dependent)
              → Phase 8                ← admin rewrite
                → Phase 6              ← SEO, feeds, cleanup
                  → Phase 9–15         ← growth
```

---

## Core Architecture Principles

1. **Zero Trust** — RLS on every table, invoker views, least-privilege helpers.
2. **No Mercy** — Delete dead code, deprecated wrappers, legacy layers on sight.
3. **YAGNI** — Build only what's required. No speculative tables, columns, or
   helpers.
4. **External Standards First** — Schema.org vocabulary. Industry patterns
   before internal preferences.
5. **Single Source of Truth** — Auto-generated types/schemas only. Zero
   hand-written aliases.
6. **Database-Driven UI** — Business logic, pricing, faceting in Postgres. UI
   renders.
7. **Lean Cards** — PLP/homepage cards: name, price, image, optional badge only.
8. **Colocated Tests** — Every test adjacent to its source file.
9. **Fail-Fast Config** — Zod-validated config fails at import time.
10. **Seed Separation** — Seed data in `supabase/seed.sql` only.
11. **Badge Integrity** — Collection badge scopes to section; discount badge
    applies globally.
12. **Money Architecture** — `numeric(12,2)` in DB, `z.coerce.number()` in
    SupaZod, hardcoded KES in UI.
13. **Structured Logging** — Every failure path logs with structured context. No
    silent error swallowing. PostgreSQL: `RAISE LOG`. TypeScript: structured
    objects.

---

## Locked Decisions

Decisions 1–37 governed the catalog schema (3-level hierarchy: products →
product_variants → offers), storefront UX (lean PLP cards, PDP as canonical
offer page, state-based variant selection, collection system with badge
inheritance), naming conventions (promotions → discounts, product_groups →
products), and data architecture (money as `numeric(12,2)`, offer metadata
JSONB, image waterfall). All executed or locked.

| #   | Decision                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Status   |
| --- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 38  | **`draft` → `bag`** — Order status renamed across SQL enum, tables, views, RPCs, seed data, TypeScript. RPCs renamed: `get_or_create_active_order` → `get_or_create_bag`, etc.                                                                                                                                                                                                                                                                                                                                                                                                      | Executed |
| 39  | **JSON-LD product-level aggregation** — `vw_product_seo_jsonld` rewritten for ProductGroup/hasVariant. Fixes PGRST116.                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Executed |
| 40  | **Guest session fix** — `add_to_bag` accepts `p_session_id` instead of relying on `public.session_id()` cookie. Fixes cart for first-time guests.                                                                                                                                                                                                                                                                                                                                                                                                                                   | Executed |
| 41  | **Effect-TS at the data boundary** — `src/lib/effect.ts` with `rpcEffect()`, `queryEffect()`, `runSafe()`. Tagged errors: `SupabaseRPCError`, `SupabaseQueryError`, `ValidationError`, `NotFoundError`.                                                                                                                                                                                                                                                                                                                                                                             | Executed |
| 42  | **Structured logging** — Every failure path logs with structured object. RPCs use `RAISE LOG`. Silent error swallowing eliminated.                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Executed |
| 43  | **JSON-LD `<script>` tags** — Entities emitted as separate `<script>` tags or single `@graph`. Never wrap in custom keys.                                                                                                                                                                                                                                                                                                                                                                                                                                                           | Executed |
| 44  | **UI vocabulary "Bag"** — Labels, store names, components, aria-labels all say "Bag." "Order" reserved for post-checkout entities.                                                                                                                                                                                                                                                                                                                                                                                                                                                  | Locked   |
| 45  | **Named condition grades** — Customer-facing tiers with plain-language wear definitions, visible-distance thresholds. Consistent across PDP, filters, marketing. All grades 100% functional.                                                                                                                                                                                                                                                                                                                                                                                        | Locked   |
| 46  | **Battery health ≥80% guaranteed** — `battery_health` % disclosed on every offer. ≥80% guaranteed or free replacement. Customer-facing.                                                                                                                                                                                                                                                                                                                                                                                                                                             | Locked   |
| 47  | **IMEI verification** — Every offer verified against GSMA-level blacklists before listing. Sourcing statement on PDP. No KRA DIRS references (struck down 2025-07-18).                                                                                                                                                                                                                                                                                                                                                                                                              | Locked   |
| 48  | **Real per-device photos** — Non-New offers ship with photos of the actual unit. Falls back through Decision 29 waterfall. Inversion of Back Market's generic-imagery policy.                                                                                                                                                                                                                                                                                                                                                                                                       | Locked   |
| 49  | **No dead links** — Every footer/nav href resolves to a real page or is removed from the component.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Locked   |
| 50  | **`noindex` staging** — Non-production hostnames serve `noindex` until cutover. Production canonical remains pedie.tech.                                                                                                                                                                                                                                                                                                                                                                                                                                                            | Locked   |
| 51  | **CDN resolution is DB-only** — `asset_url(text)` resolves storage keys to absolute CDN urls in SQL; JSON-LD and storefront views emit absolute urls. `asset.ts`/`getCdnUrl` retired as views are absolutized (no stubs; broken admin imports parked in `types/banned/*`).                                                                                                                                                                                                                                                                                                          | Locked   |
| 52  | **Tiered preorder deposit** — Deposit computed in the DB (`get_deposit_rate`) on the offer selling `price`: 5% under KES 70,000, 10% at/above. Standard pays in full. Rates + threshold live in the `store_config` KV table (admin-editable, no deploy). Superseded in part by Decisions 56/57. Shipping stays 0 until zones.                                                                                                                                                                                                                                                       | Locked   |
| 53  | **No affixes in identifiers** — No `pedie_` prefix, no `_kes` suffix on DB objects/columns/functions. Existing `deposit_amount_kes` is a smell to reconcile, not a pattern.                                                                                                                                                                                                                                                                                                                                                                                                         | Locked   |
| 54  | **Collection page as canonical route** — Collections live at `/shop/collection/[slug]` (not a filter param) with SEO-canonical URLs, per-collection metadata + JSON-LD, and breadcrumbs. Rendered dynamically like the category route (session cookie); slugs are enumerated for crawlers in the sitemap. The legacy `/deals` route is deleted; `hot-deals` is the flash-sale collection at that URL. Facet-blind fetchers are retired; both `get_filtered_products` and `get_facet_counts` accept `p_collection_slug` through the shared `collection_product_ids(slug)` DB helper. | Locked   |
| 55  | **Facets emit real color hex** — `get_facet_counts` joins `color_dictionary` and returns `{ count, hex_code, is_light }` per color family; the hardcoded `#000000` swatch is retired. The shared `mapAvailableFilters` uses minimal facet-option types composed from origin supazod schemas — no more padded `PublicCategoriesRow`/`PublicBrandsRow` placeholders.                                                                                                                                                                                                                  | Locked   |
| 56  | **Two-bag model + amount_due_now** — Standard and preorder items never mix: `bag_type` enum + `orders.bag_type` let one standard bag and one preorder bag coexist per shopper; `add_to_bag`/`add_offer_to_bag` reject cross-type and off-platform offers; each bag checks out independently (`/checkout?orderId`). `orders.deposit_amount` renamed to `amount_due_now` (+ frozen `balance_due`); `vw_bag_totals` emits both. Gateways charge `amount_due_now`. No client-side money math anywhere; `calculateDeposit` + config constants deleted.                                   | Locked   |
| 57  | **Offer CTA resolved in the DB** — `offer_type` drops `consignment`, adds `affiliate` + `offsite`. `get_pdp_data` emits a per-offer `cta` descriptor (`add_to_bag`/`external`/`whatsapp`, label, url) so the UI renders one button verbatim: Add to Bag, Preorder, Get it on {Source} (affiliate link), or Order on WhatsApp (DB-assembled `wa.me` deep link, missing-URL safety net). `source`/`source_url` are provenance and never leak to the customer for standard/preorder. WhatsApp number lives in `store_config`.                                                          | Locked   |

---

## Completed Work

### Phases 1–3: Database, Frontend, Storefront

Schema.org-compliant relational schema: 17 tables, 6 enums, EAV attribute
engine, RLS on all tables, transactional triggers, flattened views. Frontend
bootstrapped with SupaZod type pipeline, data fetchers, server actions, Zustand
store. All public routes wired: PLP, PDP, search, deals, category navigation,
SEO JSON-LD, sitemap. 16 Playwright spec files.

### Phase 4: Checkout Pipeline

Full checkout flow: contact/shipping forms, M-Pesa STK Push + PayPal, coupon
system, order submission, success page, retry payment. Guest session management
with PKCE cart merge. Payment hardening with COMPLETED guard, security logging,
receipt capture.

### Phase 5: Merchandising

Collections system (manual, automatic, flash_sale), discounts rename, lean PLP
cards, offer stack, badge inheritance, category navigation. Verified across
three review passes (Thalia, Elpida, fix pass).

### The Great Rename

`product_groups` → `products`, `products` → `product_variants`. All SQL files,
TypeScript types, components, seed data. PDP infinite loop fixed (state-based
variant selection). 180 tests pass.

### Pre-Alpha Resolution

All blockers resolved: admin build exclusion (B1), image columns (B2), Supabase
linter (B3), sitemap generation (B4). All review issues resolved: attribute
GRANT (R1), variant selector (R2), condition filter (R3), discount CHECK (R4),
perpetual discount (R5), facet counts (R6), JSON-LD slug (R7), test fixtures
(R8), money architecture (R9), hasDiscount rename (R11). Cleanup done: WhatsApp
redirect (C1), design tokens (C2), PLP filters (C4).

### Alpha.3: Bag Rename + Effect-TS + Logging

`draft` → `bag` across 6 SQL files + 8 TypeScript files. Effect-TS initialized
with tagged errors and `rpcEffect`/`queryEffect`/`runSafe` wrappers. Structured
logging on all 13 RPCs (entry, exception, silent-failure). 38+ lint errors
resolved. JSON-LD ProductGroup aggregation. Guest session `p_session_id` fix.
`bun run check` passes at 0 errors.

### Storefront Hardening (post-alpha.1, on `main`)

- **Deps + security + payment recovery (#112):** dropped unused `g` and `pm2`,
  regenerated the lockfile, restored the payment-recovery totals path
  (`payment_due` orders included in the bag views), redacted guest session ids
  to `md5` in RPC logs, and fixed discount-badge formatting (`10% OFF`) — SP3.
- **Integration-target reconcile:** the integration database carried a stale
  pre-`bag`-rename schema (the GitHub integration skips already-applied
  timestamps, so in-place migration edits never reached it). Reset + replayed
  all migrations fresh + reseeded the PII-free catalog + restored team profiles;
  the ledger now matches the repo. Resolves the DP2 stale-schema risk.
- **Faceting + collection route (#115):** `collection_product_ids(slug)` DB
  helper (manual + automatic + flash_sale membership in one place);
  `get_filtered_products` + `get_facet_counts` gain `p_collection_slug`; color
  facet emits real hex + `is_light`; new `vw_storefront_collections` +
  `vw_collection_seo_jsonld` views; `/shop/collection/[slug]` page with static
  generation, breadcrumbs, JSON-LD, and full filter sidebar; shared
  `mapAvailableFilters` retires the fake filter rows and hardcoded swatch color;
  robust results counter; out-of-range redirect preserves query params; the
  `/deals` route deleted (Decision 49); `asset.ts` retirement dependencies
  cleared.
- **Data integrity 2c (#118):** storage normalized to short form (`256GB`) with
  a `CHECK` guard against re-introduction; `offers.product_id` → `variant_id`
  renamed and cascaded through every view + RPC that joined on it; attribute
  facet remap; SP2 (attribute normalization) + SP4 (search counter parity)
  closed.
- **Offer acquisition + payment model 3a (#119):** two-bag model (`bag_type`
  enum; one standard + one preorder bag coexist, each checked out
  independently); DB-driven per-offer `cta` descriptor
  (`add_to_bag`/`external`/`whatsapp`) so the UI renders one button verbatim;
  `orders.deposit_amount` → `amount_due_now` with frozen `balance_due`; tiered
  preorder deposit in `store_config`; affiliate + offsite channels;
  preorder/affiliate/offsite stock-trigger exemptions; deposit capped at the net
  total. Zero client-side money math — `calculateDeposit` + config constants
  deleted.
- **PDP polish + alpha.1 blockers (#119 follow-ups on `main` + #120):** variant
  selector rewritten condition-first (Condition + Storage persistent, Color
  dependent — unavailable colors hidden, current selection always shown);
  `?sku=` deep-linking; per-color image waterfall from
  `product_variants.images`; Vercel preview reads `NEXT_PUBLIC_SUPABASE_*` from
  env when present; 12 trust-page stubs mirroring `/trade-in`; branded
  `not-found.tsx`; Bag-vocabulary sweep (header aria-label, account widget); the
  `/deals` nav anchor in the header repointed to `/shop/collection/hot-deals`.
  Every footer/nav link now resolves (Decision 49).
- **SEO structured data + DB CDN + search a11y (#113):** `vw_global_seo_jsonld`
  emits one valid `@graph` (SP1, Decision 43); `vw_product_seo_jsonld` gained
  schema.org `aggregateRating`; `asset_url()` resolves CDN urls in the DB
  (Decision 51); `seo.ts` moved onto Effect-TS (first `data/` fetcher on
  Effect); restored the `/search` sitemap route (SP5) and search combobox ARIA
  (SP6).

### Post-alpha.1: Guest Checkout + Bag/Checkout Hardening

- **Guest checkout payment fix + bag polish (#128, merged):** the PayPal
  (`/api/payments/paypal/create`) and M-Pesa (`/api/payments/mpesa/stkpush`)
  routes authorized by `user.id` only, so guest orders (owned by `sid`) hit a
  silent 401 at "Pay". Both now authorize by user **or** session id, with rate
  limits keyed the same way. Added the `NEXT_PUBLIC_MPESA_ENABLED` killswitch,
  forgiving phone normalization (accepts `+254…`/`0…`, coerces to Daraja shape),
  a Kenya 47-county picker, and reconciled the `orders.payment_method` default.
  Condition badges retained in the bag (explicitly not deprecated).

- **Bag hardening + checkout redesign (#129, merged):** unique one-of-one
  inventory — `add_to_bag` is now `ON CONFLICT (order_id, offer_id) DO NOTHING`
  (a repeat add of the same offer is a no-op instead of climbing quantity), and
  `checkout_bag` only gates `quantity > 0` for standard offers so
  preorder/affiliate reach payment. The PDP CTA flips to "Remove from bag" once
  an offer is in a bag (server-seeded in-bag map). PayPal data-loss fixed: no
  mid-payment `revalidatePath` during freeze-on-pay, and the empty-subtotal
  home-redirect is scoped to `status = 'bag'` (a `payment_due` order is never
  bounced home). Icon buttons render as true circles (`size="icon"` counts as an
  explicit width). Checkout gained a non-sticky header + back-to-shop escape
  hatch, and was redesigned to **tabbed steps** with the real M-Pesa/PayPal SVG
  marks (theme-responsive on light plates), a **one-screen payment section**
  (canonical gold PayPal button + "or" + M-Pesa pre-expanded with its phone
  field inline — flag-aware, DRY across the flow and the recovery banner), and
  the trust strip relocated to the checkout footer. Migration
  `20260722120000_fix_bag_add_conflict_and_checkout_availability.sql`.

- **Payment identity + account claims (post-#129):** payment routes resolve the
  authenticated user and guest `sid` independently, so a sid-owned checkout
  remains payable after sign-in. `claim_guest_orders` securely reassigns every
  sid-owned bag and historical order only after authentication, preserving the
  active guest bag id and deduplicating unique offer units. Guest receipts
  require the matching sid. Post-payment email and confirmation UI distinguish
  real guests from emails with existing accounts without treating email as proof
  of ownership. PayPal capture now checks caller ownership, Preview uses sandbox
  configuration, API errors parse before success-only schemas, payment-method
  error state is isolated, and confirmation labels use `payment_method`.

---

## Release Milestones

> Workflow-generated release refs may reappear as synchronization ghosts. The
> owner manages those refs manually; agents ignore them and do not perform tag
> or release cleanup. Product work continues from the current `main` commit and
> uses `[vX.Y.Z]` or `[release: vX.Y.Z]` only when the owner directs a release.

| Version        | Content                                                                                                                                                                                                                                                                               | Status      |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- |
| v0.0.0-alpha.0 | Initial storefront                                                                                                                                                                                                                                                                    | Shipped     |
| v0.0.0-alpha.1 | E2E guest storefront: catalog + faceting, collection routes, CDN-in-DB, SEO JSON-LD, data integrity (2c), DB-driven offer/CTA + two-bag payment model (3a), condition-first variant selector, per-color image waterfall, trust-page stubs, branded 404, all links resolve (#112–#120) | Shipped     |
| v0.1.0         | Guest-checkout payment baseline + M-Pesa killswitch + county picker (#128); one-of-one bags + tabbed freeze-on-pay checkout (#129)                                                                                                                                                    | Shipped     |
| _post-v0.1.0_  | Symmetric user/sid ownership, secure guest-order claims, existing-account guest handling, preview sandbox config, payment error isolation, capture and confirmation hardening                                                                                                         | In progress |
| v0.1.1         | Trust surfaces — real content for the stubbed pages (Phase 11a)                                                                                                                                                                                                                       | Planned     |
| v0.0.0-beta.0  | Auth + accounts + trust features (Phase 7, 11b)                                                                                                                                                                                                                                       | Planned     |
| v0.0.0-beta.1  | Admin rewrite (Phase 8)                                                                                                                                                                                                                                                               | Planned     |
| v0.0.1-rc.0    | SEO cleanup, feeds, advanced storefront (Phase 6, 9)                                                                                                                                                                                                                                  | Planned     |
| v0.0.1         | Multi-platform, growth (Phase 10–15)                                                                                                                                                                                                                                                  | Planned     |

---

## Execution Sequence — Detail

### Now: Storefront Hardening

Component-by-component cleanup landing on `main` via sequenced PRs. The alpha.1
set (bag rename, Effect-TS, structured logging, JSON-LD, guest session) is
verified and shipped.

- [x] SEO structured data, aggregate ratings, DB-resolved CDN urls (#113)
- [x] CDN-in-DB rollout; retire the client-side resolver (#114)
- [x] Facet correctness + collection route (`/shop/collection/[slug]`) (#115)
- [x] Data integrity: attribute normalization (SP2), search counter parity
      (SP4), storage normalization, `offers.product_id` → `variant_id` (#118)
- [x] Money model: two-bag + `amount_due_now` + DB-driven offer CTA, computed in
      the DB (#119)
- [x] PDP polish (condition-first selector, per-color waterfall) + alpha.1
      blockers (trust stubs, branded 404, Bag vocabulary, `/deals` nav) (#120)

**Storefront hardening is complete.**

### Now: Payment Identity and Account Claims

- [x] Resolve authenticated user and guest sid independently at payment routes
- [x] Require ownership on both PayPal capture entry paths
- [x] Replace bag-only guest merge with authenticated all-order claiming
- [x] Require the matching sid for guest receipt access
- [x] Route true guests to signup and existing-account guests to sign-in after
      payment
- [x] Send guest payment confirmations with the correct account action
- [x] Add a real Preview config using sandbox payment endpoints
- [x] Parse API errors before success schemas and isolate per-method error state
- [x] Render confirmation payment labels from persisted payment_method

**Gate:** Dev migration and generated types are current; focused ownership and
payment tests pass. Production receives the migration only through merge to
main.

### This Week: Deployment Parity Plate

The live build predates alpha.1. Everything we've built is invisible until it
ships.

| #   | Item                                                                                                           | Effort | Notes                                        |
| --- | -------------------------------------------------------------------------------------------------------------- | ------ | -------------------------------------------- |
| DP1 | Deploy `mg/csp` to v3.pedie.tech                                                                               | 30 min | Live build has WhatsApp CTA, no shop filters |
| DP2 | Point production at merge-candidate branch                                                                     | 15 min | Prevents stale-main → stale-prod recurrence  |
| DP3 | Post-deploy verification: shop filters, Add to Bag → STK checkout, search counter, homepage padding, countdown | 1 hr   | Re-test live-only bug list from audit        |
| DP4 | `noindex` v3 subdomain (Decision 50)                                                                           | 15 min | Before Google indexes staging                |

**Gate:** Live site is current. We can audit what users actually see.

### Next: Storefront Polish Plate

Component-by-component audit. Button by button, card by card. Kill every PoC
artifact. Unify the design language. Premium mobile-first quality.

**Status:** SP1, SP5, SP6 shipped in #113; SP3 in #112; CDN-in-DB in #114; facet
correctness + `/shop/collection/[slug]` in #115; SP2 (attribute normalization) +
SP4 (search counter parity) in the 2c data-integrity migrations (#118); the
two-bag + DB-CTA money model in #119. SP7 (Order → Bag), SP10 (branded
`not-found.tsx`), and SP12 (`/track` — stubbed, Decision 49) shipped in #120.
SP8 (beta copy is now version-accurate — "Pedie 3.0 (Beta)") done post-alpha.1.
**Remaining:** SP9 (mobile header overflow ≤390px) and SP11 (metadata copy
claims laptops/tablets — owner call: phones-only vs multi-category) — minor
polish, folded into the final storefront revamp vs Pedie 2.0.

| #    | Item                                                                                                                                                                                  | Effort   | Notes                                                                                                    |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------- |
| SP0  | **Full UI audit** — every button, card, layout, typography choice, spacing, and interaction examined for premium quality. Kill PoC artifacts. Unify design language across all pages. | 1–2 days | The real work. SP1–12 below are specific items surfaced.                                                 |
| SP1  | Global JSON-LD emission (Decision 43)                                                                                                                                                 | 30 min   | `@graph` in layout.tsx for Organization + WebSite. PDP gets ProductGroup. Verify with Rich Results Test. |
| SP2  | Normalize attribute values ("256 GB" vs "256GB")                                                                                                                                      | 1–2 hrs  | DB constraint + migration to normalize existing data. UI re-verify after.                                |
| SP3  | Discount badge formatting (`10.00% OFF` → `10% OFF`)                                                                                                                                  | 15 min   | Trim trailing zeros in formatter.                                                                        |
| SP4  | Search result counter parity                                                                                                                                                          | 30 min   | "0 Results" over 4 cards = counter reads wrong source.                                                   |
| SP5  | `/search` in sitemap or document the cut                                                                                                                                              | 15 min   | Legacy parity.                                                                                           |
| SP6  | ARIA combobox/listbox in search-bar                                                                                                                                                   | 1 hr     | Screen-reader UX. Legacy parity.                                                                         |
| SP7  | UI rename Order → Bag (Decision 44)                                                                                                                                                   | 1–2 hrs  | Labels, aria-labels, store names, component file names.                                                  |
| SP8  | Retire "Pedie 2.0 (Beta)" toast copy                                                                                                                                                  | 5 min    | Version-accurate or delete.                                                                              |
| SP9  | Mobile header overflow ≤390px                                                                                                                                                         | 30 min   | Icon labels truncate at viewport edge on small phones.                                                   |
| SP10 | Custom `not-found.tsx` with header/footer/search                                                                                                                                      | 1 hr     | Default Next.js 404 is unbranded. Decision 49 dependency.                                                |
| SP11 | Metadata/copy audit: remove laptops/tablets claims                                                                                                                                    | 30 min   | Site descriptions promise absent categories.                                                             |
| SP12 | `/track-order` page (order number + phone lookup)                                                                                                                                     | 2–3 hrs  | Footer already links to it. Dead link until built. Decision 49.                                          |

**Gate:** Every component is audited. The storefront looks and feels premium on
mobile and desktop. Guest shopping flow (browse → PDP → bag → checkout → pay →
confirmation) is polished end-to-end.

### Then: Phase 11 — Trust & Assurance Architecture

The moat. "Refurbished" is legally meaningless in Kenya — Pedie's grading system
IS the brand. Split into content-first (11a) and backend-dependent (11b).

#### 11a: Trust Pages & Messaging

No backend work required. Pages and messaging that build trust.

| #    | Item                                              | Effort  | Notes                                                           |
| ---- | ------------------------------------------------- | ------- | --------------------------------------------------------------- |
| 11.1 | Grading system page (Decision 45)                 | 2–3 hrs | Named tiers, wear definitions, "all grades 100% functional."    |
| 11.2 | Battery health on PDP/badges (Decision 46)        | 1–2 hrs | Read `battery_health` from offers. Display %. Guarantee banner. |
| 11.3 | Warranty & Returns page                           | 2 hrs   | Concrete SLAs. "7-day refund, 6-month warranty."                |
| 11.4 | 50-point inspection charter page                  | 2 hrs   | Checklist per category. Shows the process.                      |
| 11.5 | Data-wipe/factory-reset guarantee per offer       | 30 min  | Statement on PDP.                                               |
| 11.6 | "Refurbished vs Ex-UK vs Used" education hub      | 3 hrs   | Own the vocabulary buyers are confused by. Content moat.        |
| 11.7 | Company pages: About, Contact, FAQ, Shipping Info | 3 hrs   | Physical location, pickup info. Kills footer 404s.              |
| 11.8 | Editorial voice pass on all copy                  | 2 hrs   | Kill template copy. Confident, Kenya-aware voice.               |

**Gate:** Trust pages live. Every footer link resolves. Grading system
explained. Battery guarantee visible. Warranty SLAs concrete.

#### 11b: Trust Features

Requires backend pipelines, admin tooling, or external integrations.

| #     | Item                                         | Effort   | Notes                                                                         |
| ----- | -------------------------------------------- | -------- | ----------------------------------------------------------------------------- |
| 11.9  | IMEI blacklist verification (Decision 47)    | 1–2 days | GSMA Device Check API. Admin bulk check. PDP sourcing statement.              |
| 11.10 | Real per-device photo pipeline (Decision 48) | 1–2 days | Admin bulk upload. Offer images in waterfall. Blocked on Phase 8.             |
| 11.11 | Reviews read-path display                    | 3–4 hrs  | Wire existing v2 review data for display only. Submission gated on Phase 7.3. |

**Gate:** IMEI verification working. Real photos uploading via admin. Reviews
displaying.

### Then: Phase 7 — User Accounts & Dashboard

| #   | Item                                              | Notes                                           |
| --- | ------------------------------------------------- | ----------------------------------------------- |
| 7.1 | Restore authentication flows (remove auth bypass) | Supabase Auth with PKCE. Guest → account merge. |
| 7.2 | Account dashboard                                 | Order history, addresses, profile settings.     |
| 7.3 | Review submission workflows                       | Unblocks 11.11 submission.                      |
| 7.4 | Guest order consolidation on login                | Merge guest orders into account on sign-in.     |
| 7.5 | Address mapping from legacy profile blobs         | Deferred from Phase 1.7.7.                      |

### Then: Phase 8 — Admin & Operations Engine

Full admin rewrite from scratch. 1:1 EverShop back-office reference.

| #   | Item                           | Notes                                                                       |
| --- | ------------------------------ | --------------------------------------------------------------------------- |
| 8.1 | Shared admin components        | EntityEditorLayout, FilterSidebar, RelatedEntitiesPanel, ActivityTimeline   |
| 8.2 | Admin data fetchers            | Refactored for renamed tables (products, product_variants)                  |
| 8.3 | Product admin module           | Grid from `vw_admin_inventory_grid`, create/edit with variant management    |
| 8.4 | Product variant admin module   | Grid from `vw_admin_products_grid`, EAV attribute editor, offers panel      |
| 8.5 | Offer admin module             | Grid from `vw_admin_offers_grid`, offer editor with metadata, device photos |
| 8.6 | Category admin module          | CRUD with `product_categories` junction                                     |
| 8.7 | New entity modules             | Attributes, Collections, Discounts CRUD. Collection auto_rules UI.          |
| 8.8 | Order & customer detail routes | Order detail (summary, items, payment, timeline). Customer detail.          |
| 8.9 | Admin validation gate          | `bun run check` 0 errors, `bun test` pass, `bun run build` clean            |

**Gate:** Admin is fully functional. Products, variants, offers, categories,
orders, and customers manageable. Unblocks 11.9 (IMEI pipeline) and 11.10 (photo
pipeline).

### Then: Phase 6 — SEO, Commerce Feeds & Cleanup

Moved to post-admin: cleanup needs clarity on what's shared vs admin-only, and
feeds need admin management.

| #   | Item                                 | Notes                                                                 |
| --- | ------------------------------------ | --------------------------------------------------------------------- |
| 6.1 | Google Merchant Center feed endpoint | `/api/feed/google-merchant`. Admin manages feed.                      |
| 6.2 | Meta Commerce catalog integration    | Consumes GMC feed format.                                             |
| 6.3 | Dead code cleanup                    | Extract shared components, delete unused, move YAGNI to safe ignores. |
| 6.4 | SECURITY DEFINER → INVOKER migration | Requires full RLS policy audit. Do NOT without audit.                 |

### Then: Phase 9 — Advanced Storefront & Conversion

| #   | Item                                  | Notes                                  |
| --- | ------------------------------------- | -------------------------------------- |
| 9.1 | Bag buttons on individual offer cards | Hover desktop, always mobile.          |
| 9.2 | Wishlist hearts on cards + PDP        | Requires Phase 7 auth for persistence. |
| 9.3 | Bag drawer conversion nudges          | "Added!" feedback animation.           |
| 9.4 | Recently viewed tracking              | Zustand anon, DB authed.               |
| 9.5 | Continue Shopping auto-collection     | Browsing history.                      |
| 9.6 | Personalized recommendations          | Requires auth + browsing data.         |
| 9.7 | Database-driven hero banner           | Unlocks Decision 27.                   |
| 9.8 | Advanced search                       | Fuzzy matching, typo tolerance.        |

### Later: Phases 10–15

**Phase 10: Multi-Platform** — Flutter mobile app, push notifications, WhatsApp
Business API, SMS OTP.

**Phase 12: Payments Hardening** — PayPal webhook signature verification
(pre-production hard gate), M-Pesa UX hardening (STK retry, timeout, paybill
fallback), COD/pay-on-pickup decision memo, financing partnerships evaluation
(M-KOPA, Watu Simu, Aspira — no Lipa Later or Wabeh references).

**Phase 13: Fulfillment & Logistics** — Zone-based delivery SLAs (1hr CBD / 2hr
Nairobi / 24hr upcountry), courier tiering (Sendy, G4S, Pickup Mtaani), delivery
notifications via WhatsApp Business API.

**Phase 14: Trade-In & Repairs** — Transparent buyback calculator, M-Pesa
instant payout, trade-in-toward-purchase, repairs booking, optional
accidental-damage protection plan. Separate product line; detailed planning
deferred until Phase 8 admin is done.

**Phase 15: Merchandising & Brand Ops** — Collection seeding cadence (≥8 items
per section), flash-sale program, real impact stats (DB-derived, not hardcoded),
hero art direction (real photography), PWA manifest + install prompt.

---

## Deferred Items Registry

| #   | Item                                        | Origin      | Recommendation                    |
| --- | ------------------------------------------- | ----------- | --------------------------------- |
| D1  | Address mapping from legacy profile blobs   | Phase 1.7.7 | → 7.5                             |
| D2  | PayPal webhook signature verification       | Phase 2.5.5 | → 12.1 (pre-production hard gate) |
| D4  | Customer reviews submission                 | Phase 3.6.1 | → 7.3                             |
| D7  | Bag/wishlist on PLP cards                   | Phase 9     | → 9.1, 9.2                        |
| D8  | Hero banner from database                   | Decision 27 | → 9.7                             |
| D9  | Offer metadata full backfill                | Phase 5.1.8 | → 6.3 or admin bulk-edit          |
| D11 | SECURITY DEFINER → INVOKER for catalog RPCs | Phase 6.4   | Requires RLS audit                |
| D12 | GMC feed endpoint                           | Phase 6.1   | → 6.1                             |
| D13 | Reviews read-path display                   | Audit       | → 11.11                           |
| D14 | `category-showcase-dynamic.tsx` replacement | Code diff   | Compare after DP3                 |
| D15 | `api/orders/*` orphaned consumers           | Code diff   | Grep clients; close if clean      |

---

## Risk Matrix

| Risk                                                   | Severity | Mitigation                       |
| ------------------------------------------------------ | -------- | -------------------------------- |
| Production deploys drift from merge-candidate branch   | Critical | DP2: pin deployment branch       |
| Invalid global JSON-LD suppresses rich results         | High     | SP1 / Decision 43                |
| Footer dead links + default 404 destroy purchase trust | High     | SP10, 11.7, Decision 49          |
| Attribute value duplication corrupts variant selection | Medium   | SP2: normalize + constrain       |
| Trust messaging built on dead KRA DIRS scheme          | Medium   | Decision 47: GSMA-level only     |
| Financing references to collapsed BNPL providers       | Medium   | Phase 12: live partners only     |
| Stale wiki causes agent confusion                      | Low      | Wiki updates at phase boundaries |

---

## See Also

- [catalog.md](catalog.md) — Schema.org vocabulary, 3-level hierarchy, pricing
  trigger docs
- [database.md](database.md) — Migration protocols, sandbox constraints, RLS
  patterns
- [architecture.md](architecture.md) — Directory boundaries, data flow, import
  map rules
- [logistics.md](logistics.md) — Order lifecycle, payment ledger, bag → order
  pipeline
