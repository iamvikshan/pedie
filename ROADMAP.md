# Pedie — Master Execution Roadmap

**Last Updated:** 2026-07-24  
**Current Branch:** `fix/payment-identity` (PR #132 — payment identity +
storefront reliability).  
**Version Line:** `v0.0.0-alpha.x`.  
**Current Status:** `v0.0.0-alpha.1` **Shipped**, `v0.0.0-alpha.2` ready to
ship. **Active Milestone:** **`v0.0.0-alpha.3` (Admin Back Office — Phase 8)**.

**TL;DR:** The storefront foundation shipped as **v0.0.0-alpha.1** (catalog,
faceting, collection routes, CDN-in-DB, SEO JSON-LD, data integrity 2c, two-bag
payment model 3a, condition-first PDP selector, per-color image waterfall,
trust-page stubs, branded 404). Two subsequent hardening passes delivered
**v0.0.0-alpha.2** (guest checkout at payment endpoints, M-Pesa killswitch,
county picker, independent user/guest identity resolution, secure guest order
claiming via `claim_guest_orders`, consolidated branded receipt email with
durable outbox retry + cooldown cap, RLS-independent receipts, official
M-Pesa/PayPal marks, `SearchField` primitive).

With the storefront in a reliable state and remaining UI items categorized as
non-critical polish (improvements rather than bugs), the execution priority now
shifts decisively to the **Admin Back Office (Phase 8)**. Delivering a fully
working Admin Alpha (`v0.0.0-alpha.3`) is the primary gate required to reach
`v0.0.0-beta.0`, as it unblocks catalog operations, IMEI verification (11.9),
real per-device photo pipelines (11.10), and commerce feed management (Phase 6).

---

## Execution Sequence

```
Storefront baseline                        ← shipped as v0.0.0-alpha.1
  → Guest checkout & payment identity       ← shipped as v0.0.0-alpha.2 (#132)
    → Admin Back Office (Phase 8)           ← v0.0.0-alpha.3 (ACTIVE PRIORITY)
      → Admin-unblocked capabilities        ← Phase 11b (IMEI & Photos) + Phase 6 (Feeds)
        → Storefront Revamp & Polish        ← Non-critical UI improvements (SP0, SP9, SP11)
          → Phase 11a                       ← Trust pages content fill
            → Phase 7                       ← Auth & Accounts UI restoration
              → Phases 9–15                 ← Growth & Expansion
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

## Locked Decisions Summary

Decisions 1–37 governed the 3-level catalog hierarchy (`products` →
`product_variants` → `offers`), storefront UX (lean PLP cards, PDP canonical
page, state-based variant selector, collection system with badge inheritance),
naming conventions (`promotions` → `discounts`), and money architecture.

| #     | Key Locked Decision Summary                                                                                                                         | Status   |
| ----- | --------------------------------------------------------------------------------------------------------------------------------------------------- | -------- |
| 38    | **`draft` → `bag`** — Order status & RPCs renamed across DB and TypeScript.                                                                         | Executed |
| 39    | **JSON-LD product aggregation** — `vw_product_seo_jsonld` rewritten for ProductGroup/hasVariant.                                                    | Executed |
| 40    | **Guest session fix** — `add_to_bag` accepts `p_session_id` parameter.                                                                              | Executed |
| 41    | **Effect-TS at data boundary** — `@lib/effect` with `rpcEffect`, `queryEffect`, `runSafe`, tagged errors.                                           | Executed |
| 42    | **Structured logging** — RPC `RAISE LOG` and TypeScript structured error logging.                                                                   | Executed |
| 43    | **JSON-LD `@graph`** — Structured data emitted as `@graph` or separate tags.                                                                        | Executed |
| 44    | **UI vocabulary "Bag"** — UI surfaces "Bag"; "Order" reserved for post-checkout entities.                                                           | Locked   |
| 45–48 | **Trust & Quality Standards** — Named condition grades, battery health ≥80%, GSMA IMEI verification, real per-device photos.                        | Locked   |
| 49–51 | **Site Standards** — Zero dead links, `noindex` staging, CDN resolution in DB (`asset_url`).                                                        | Locked   |
| 52–53 | **Store Config & Identifiers** — Tiered deposit in `store_config`; no `pedie_` prefixes / `_kes` suffixes.                                          | Locked   |
| 54–55 | **Collections & Facets** — `/shop/collection/[slug]` canonical routes, color facets emit real hex code.                                             | Executed |
| 56–57 | **Two-Bag Model & DB CTA** — Independent standard & preorder bags; `amount_due_now`; offer CTA resolved in DB (`add_to_bag`/`external`/`whatsapp`). | Executed |

---

## Completed Milestones & Work Summary

### 1. Catalog & Database Foundation (Phases 1–3)

- 17 Schema.org-compliant PostgreSQL tables, 6 enums, EAV attribute engine,
  strict RLS policies, transactional stock triggers.
- SupaZod type generation pipeline (`types/supabase.ts`,
  `src/schemas/supazod.ts`), Effect-TS boundary, Zustand client overlays.
- Public storefront routes: PLP, PDP, search, collection navigation, dynamic
  breadcrumbs, Schema.org JSON-LD.

### 2. Checkout Pipeline & Merchandising (Phases 4–5)

- Contact/shipping forms, guest session tracking with PKCE cart merge, coupon
  engine, order submission, receipt page.
- Payment integrations: M-Pesa STK push, PayPal Checkout, payment recovery,
  COMPLETED status guards.
- Collections system (manual, automatic, flash sales), discount engine, offer
  stack, badge inheritance.
- Catalog hierarchy rename (`product_groups` → `products`, `products` →
  `product_variants`).

### 3. Storefront Hardening & v0.0.0-alpha.1

- DB-resolved CDN URLs (`asset_url()`), global JSON-LD `@graph`
  (`vw_global_seo_jsonld`), aggregate ratings.
- Collection routes (`/shop/collection/[slug]`) powered by
  `collection_product_ids(slug)`.
- Data integrity (2c): attribute & storage normalization (`256GB`),
  `offers.variant_id` FK.
- Two-bag money model (3a): `bag_type` enum, `amount_due_now`, DB-driven offer
  CTAs. Zero client-side money math.
- PDP polish: condition-first variant selector, per-color image waterfall, 12
  trust-page route shells, branded `not-found.tsx`.

### 4. Payment Identity & v0.0.0-alpha.2 (#132)

- Independent user and guest `sid` resolution across all payment routes; secure
  guest order claiming via `claim_guest_orders`.
- Consolidated, storefront-branded transactional receipt email
  (`support@pedie.tech`) with durable `after()` outbox retry, Resend idempotency
  key, and customer resend cooldown cap.
- RLS-independent receipt snapshot (`order_items` product name/SKU snapshot).
- Official M-Pesa and PayPal brand marks (footer, hero, checkout), Lipa na
  M-Pesa pay button, `SearchField` shell primitive.
- Completed Storefront Polish Plate items: SP1 (JSON-LD `@graph`), SP2 (storage
  normalization), SP3 (discount formatting), SP4 (counter parity), SP5
  (`/search` sitemap), SP6 (search ARIA), SP7 (Bag UI rename), SP8 (version
  copy), SP10 (branded 404), SP12 (`/track` route).

---

## Release Milestones

| Version            | Deliverables / Focus                                                                                | Status            |
| ------------------ | --------------------------------------------------------------------------------------------------- | ----------------- |
| **v0.0.0-alpha.1** | E2E guest storefront: catalog, faceting, collections, CDN-in-DB, two-bag model, PDP selector        | **Shipped**       |
| **v0.0.0-alpha.2** | Payment identity, secure guest claims, durable receipt emails, RLS receipts, official payment marks | **Shipped**       |
| **v0.0.0-alpha.3** | **Admin Back Office (Phase 8)** — Ground-up rebuild of admin control plane (working alpha)          | **ACTIVE (Next)** |
| **v0.0.0-beta.0**  | Admin-unblocked trust features (IMEI, device photos), commerce feeds, full catalog ops              | **Planned**       |
| **v1.0.0**         | Account dashboard UI (Phase 7), storefront revamp, trade-in platform, production launch             | **Planned**       |

---

## Prioritized Execution Sequence

### Phase 8: Admin Back Office (`v0.0.0-alpha.3`) — IMMEDIATE PRIORITY

Ground-up rebuild of the administrative back office (aligned 1:1 with EverShop
reference architecture). Building a functional Admin Alpha is the primary
requirement for `beta.0`, unblocking catalog curation, inventory control, IMEI
verification, and media management.

| #       | Task Module                      | Scope & Key Deliverables                                                                                                   | Status  |
| ------- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------- | ------- |
| **8.1** | **Shared Admin UI Components**   | `EntityEditorLayout`, `FilterSidebar`, `RelatedEntitiesPanel`, `ActivityTimeline`, admin table primitives.                 | Pending |
| **8.2** | **Admin Data Layer & Fetchers**  | Data fetchers and server actions in `src/lib/data/admin/` & `src/lib/actions/admin/` aligned with updated catalog schemas. | Pending |
| **8.3** | **Product Admin Module**         | Grid view from `vw_admin_inventory_grid`, product CRUD, variant association.                                               | Pending |
| **8.4** | **Variant & EAV Admin Module**   | Grid view from `vw_admin_products_grid`, EAV attribute editor, offer management panel.                                     | Pending |
| **8.5** | **Offer & Media Admin Module**   | Grid view from `vw_admin_offers_grid`, offer pricing/condition editor, real per-device photo uploader.                     | Pending |
| **8.6** | **Category & Collection Module** | Category hierarchy CRUD, collection rule builder (manual, automatic, flash sale).                                          | Pending |
| **8.7** | **Discounts & Orders Module**    | Discount code CRUD, order fulfillment detail view, customer timeline.                                                      | Pending |
| **8.8** | **Admin Validation & CI Gate**   | Remove `src/app/_admin` from `tsconfig.dev.json` exclude list. Pass `bun run check` at 0 errors.                           | Pending |

---

### Post-Admin Unblocked Capabilities

Once the Admin Alpha is functional, the following administrative-dependent
features become actionable:

#### Phase 11b: Trust Features

- **11.9 IMEI Verification Pipeline (Decision 47):** Integration with GSMA
  Device Check API for bulk admin IMEI verification and PDP sourcing statements.
- **11.10 Real Per-Device Photo Pipeline (Decision 48):** Admin photo uploader
  and PDP image waterfall binding.

#### Phase 6: Commerce Feeds & SEO Cleanup

- **6.1 Google Merchant Center Feed:** Automated XML/JSON feed endpoint at
  `/api/feed/google-merchant`.
- **6.2 Meta Commerce Feed:** Catalog synchronization consuming GMC feed format.
- **6.4 RLS Security Audit:** SECURITY DEFINER → INVOKER audit for catalog RPCs.

---

### Storefront Revamp & Non-Critical Polish

Non-critical UI improvements deferred until after Admin Alpha completion:

- **SP0 Full UI Audit Pass:** Mobile and desktop spacing, typography, and
  micro-interaction pass.
- **SP9 Mobile Header Overflow:** Adjust icon label truncations on small screens
  (≤390px).
- **SP11 Metadata & Copy Audit:** Refine meta descriptions to reflect exact
  phone catalog scope.
- **Deployment Parity Plate (DP1–DP4):** Final deployment branch pinning
  (`v3.pedie.tech`) and live staging verification.

---

### Phase 11a: Trust Pages Content Fill

Route shells and navigation stubs are live (satisfying Decision 49). Remaining
work is 100% copy and content creation:

- **11.1 Grading System:** Plain-language wear definitions and visible-distance
  thresholds.
- **11.3 Warranty & Returns:** 7-day refund and 6-month warranty SLA
  documentation.
- **11.4 Inspection Charter:** 50-point inspection breakdown per category.
- **11.6 Education Hub:** "Refurbished vs Ex-UK vs Used" buyer guide.
- **11.7 Company Pages:** About Us, Contact Us, FAQ, and Shipping details.

---

### Phase 7: User Accounts & Dashboard UI

Backend guest claims (`claim_guest_orders`) and post-payment account routing
were delivered in `v0.0.0-alpha.2`. Remaining work covers client UI:

- **7.1 Authentication UI:** Re-enable Supabase Auth UI flows and toggle
  `config.authDisabled`.
- **7.2 Account Dashboard:** Order history, address book, profile settings.
- **7.3 Review Submissions:** Authenticated buyer review submission flow.

---

### Phases 9–15: Growth & Expansion

- **Phase 9:** Advanced Storefront (wishlists, recently viewed, DB hero banner).
- **Phase 10:** Multi-Platform (Flutter mobile app, WhatsApp Business API, SMS
  OTP).
- **Phase 12:** Payments Hardening (PayPal webhook signature verification,
  M-Pesa retry UX).
- **Phase 13:** Fulfillment & Logistics (CBD/Upcountry delivery SLAs, courier
  tiering).
- **Phase 14:** Trade-In & Repairs Platform (Instant M-Pesa buyback calculator).
- **Phase 15:** Brand Ops & PWA (PWA manifest, hero art direction).

---

## Deferred Items Registry

Only active deferred items awaiting implementation are retained. Completely
orphaned items (e.g. `category-showcase-dynamic.tsx` and legacy `/api/orders`
endpoints) have been removed.

| #   | Deferred Item                         | Origin      | Active Target / Strategy      |
| --- | ------------------------------------- | ----------- | ----------------------------- |
| D1  | Legacy profile address mapping        | Phase 1.7.7 | → Phase 7.5                   |
| D2  | PayPal webhook signature verification | Phase 2.5.5 | → Phase 12.1                  |
| D4  | Customer review submissions           | Phase 3.6.1 | → Phase 7.3                   |
| D7  | Bag / Wishlist actions on PLP cards   | Phase 9     | → Phase 9.1, 9.2              |
| D8  | Database-driven hero banner           | Decision 27 | → Phase 9.7                   |
| D9  | Offer metadata full backfill          | Phase 5.1.8 | → Phase 8.5 Admin bulk editor |
| D11 | SECURITY DEFINER → INVOKER audit      | Phase 6.4   | → Phase 6.4                   |

---

## Risk Matrix

| Risk                                              | Severity | Mitigation                                                                         |
| ------------------------------------------------- | -------- | ---------------------------------------------------------------------------------- |
| Admin layer code exclusions hide TypeScript drift | High     | Phase 8.8: Un-gate `src/app/_admin` in `tsconfig.dev.json` and enforce zero errors |
| Production deploys drift from merge candidate     | High     | DP2: Pin deployment branch on release                                              |
| Pre-device photo pipeline delayed without admin   | Medium   | Prioritize Phase 8.5 Offer & Media admin module                                    |
| Storefront copy promises unstocked categories     | Low      | SP11: Copy audit during storefront revamp                                          |
