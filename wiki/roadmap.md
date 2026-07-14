# Pedie 3.0 Master Execution Roadmap

**Last Updated:** 2026-07-14

**TL;DR:** Phases 1–4 complete. Phase 5 (Storefront Merchandising) and The Great
Rename executed. Pre-alpha blockers B1–B4 resolved. Code review P0/P1 issues
resolved. Money architecture locked (numeric(12,2), KES-only, coercion
checkmate). Pre-Alpha Plate: design regression cleanup, optional GMC endpoint.
Post-alpha: dead code cleanup (Alpha 2), Admin section (Alpha 3), Beta 1 (shop +
admin + guest checkout). Alpha Ship Gate cleared and ready for deployment.

## Locked Decisions (All Parties Aligned)

Immutable architectural decisions ratified by all parties. Supersede any
conflicting legacy convention.

| #   | Decision                                                                                                                    | Status                                        |
| --- | --------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| 1   | Create `collections` + `collection_items` tables                                                                            | Executed                                      |
| 2   | Rename `promotions` → `discounts`, `offer_promotions` → `offer_discounts`                                                   | Executed                                      |
| 3   | PLP shows products (model level) with lean cards ("From KES XX,XXX")                                                        | Executed                                      |
| 4   | `products.image` (singular) for model hero; `product_variants.images` (plural) for press photos                             | Executed                                      |
| 5   | Root categories hidden from all storefront UI (`show_in_nav = false`)                                                       | Executed                                      |
| 6   | Green button variant renamed to `checkout` (revenue actions only)                                                           | Executed                                      |
| 7   | Slate/dark pill button variant renamed to `primary` (universal CTA)                                                         | Executed                                      |
| 8   | Condition filter added to PLP sidebar                                                                                       | Executed (partial: search done, shop pending) |
| 9   | Offer Stack on PDP for stuck offers (multiple offers at same condition)                                                     | Executed                                      |
| 10  | `metadata` JSONB on offers; merge `notes` into `metadata.cosmetic_notes`; drop `notes` and `admin_notes`                    | Executed                                      |
| 11  | Keep `battery_health`, `includes` as regular columns (filterable/display)                                                   | Executed                                      |
| 12  | Delete `vw_storefront_offer_grid` from existence (YAGNI)                                                                    | Executed                                      |
| 13  | Rename `vw_storefront_product_grid` → `vw_storefront_plp`                                                                   | Executed                                      |
| 14  | PDP view replaced by RPC `get_pdp_data()`                                                                                   | Executed                                      |
| 15  | `badge_text` on `collections` table (nullable, admin-managed)                                                               | Executed                                      |
| 16  | Badge inheritance: collection badge scopes to section; discount badge applies to offers globally                            | Executed                                      |
| 17  | `show_heart` excluded from collections scope (belongs to wishlisting)                                                       | Locked                                        |
| 18  | Seeding in `supabase/seed.sql`, never in migration files                                                                    | Executed                                      |
| 19  | PLP grid cards lean: name + "From KES" + image + optional badge. No condition badges, color swatches, brands                | Locked                                        |
| 20  | Homepage is PLP impostor — same grid cards, fed by collections                                                              | Executed                                      |
| 21  | PDP is the canonical offer selection page (condition, color, storage)                                                       | Executed                                      |
| 22  | Search returns GROUPED results via refactored RPC                                                                           | Executed                                      |
| 23  | Zero-state collections: hide if empty or fallback to auto                                                                   | Executed                                      |
| 24  | Handle `vw_homepage_collections` edge cases immediately                                                                     | Executed                                      |
| 25  | ~~`product_groups` → `products` (deferred)~~ — Executed via The Great Rename                                                | Executed                                      |
| 26  | ~~`product_groups` → `product_variants` rename deferred~~ — Executed via The Great Rename                                   | Executed                                      |
| 27  | Hero banner database-driven deferred (static JSON for alpha)                                                                | Locked                                        |
| 28  | 3-level hierarchy preserved: `products` (model) → `product_variants` (variant) → `offers` (device)                          | Locked                                        |
| 29  | Image waterfall: offer images → variant images → product image → placeholder                                                | Locked                                        |
| 30  | PDP variant selection is state-based (no URL navigation) — prevents infinite loop                                           | Executed                                      |
| 31  | `collection_type` enum: exactly `manual`, `automatic`, `flash_sale` — behavior driven by `auto_rules` JSONB                 | Locked                                        |
| 32  | Dead code cleanup happens post-alpha, not during feature work                                                               | Locked                                        |
| 33  | Money: `numeric(12,2)` in DB, `z.coerce.number()` in SupaZod, hardcoded KES in UI. Draft orders >= 0, converted orders > 0. | Locked                                        |
| 34  | `discount_type` uses `'fixed'` not `'fixed_amount'`. CHECK constraint and all views aligned.                                | Locked                                        |
| 35  | NULL `valid_through` = perpetual discount. All time-bound checks use `(valid_through IS NULL OR valid_through >= now())`.   | Locked                                        |
| 36  | `discount_pct_gt` parameter renamed to `hasDiscount: boolean`. Maps to `discount_badge IS NOT NULL`.                        | Locked                                        |
| 37  | `order_items.total_price`: `GENERATED ALWAYS AS (unit_price * quantity) STORED`. Snapshot immutability by DB.               | Locked                                        |

## Core Architecture Principles

1. **Zero Trust** — RLS on every table, invoker views, least-privilege helpers.
2. **No Mercy** — Delete dead code, deprecated wrappers, legacy layers on sight.
3. **YAGNI** — Build only what's required. Drop speculative
   tables/columns/helpers.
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
12. **Money Architecture** — All prices stored as `numeric(12,2)`. SupaZod
    coerces to `z.coerce.number()`. Storefront surfaces KES only via hardcoded
    `formatPrice()`. No currency parameter, no USD surfacing.

---

## Phase 1: Database Foundation — COMPLETE

Created the full Schema.org-compliant relational schema: 17 tables, 6 enums, EAV
attribute engine, cart/checkout persistence, order pipeline, RLS on all tables,
performance indexes, flattened views, and transactional triggers. Migrated
legacy data from Pedie 2.0 via ETL scripts.

**Key outputs:** `04_tables.sql`, `05_policies.sql`, `06_triggers.sql`,
`07_views.sql`, `08_rpcs.sql`, `seed.sql`

---

## Phase 2: Frontend Bootstrapping — COMPLETE

Regenerated types, killed all re-export wrappers, rewired data fetchers to new
views/tables, built server actions for cart/checkout, implemented Zustand store,
and established the SupaZod type pipeline.

**Key outputs:** `types/supabase.ts`, `src/schemas/supazod.ts`, data fetchers in
`src/lib/data/`, cart/checkout server actions

---

## Phase 3: Storefront Resurrection — COMPLETE

Rewired all public-facing routes to the new data model. Implemented PLP, PDP,
search, deals, category navigation, SEO JSON-LD pipeline, and sitemap.
Established the E2E test suite with 16 colocated Playwright spec files.

**Deferred from Phase 3:**

- 3.5.1–3.5.2: Facet counter on PLP sidebar → partially done (search wired, shop
  pending). See Pre-Alpha Plate.
- 3.6.1: Customer reviews pipeline → blocked on auth. Mapped to Phase 7.3.

---

## Phase 4: High-Conversion Checkout Pipeline — COMPLETE

Built the full checkout flow: contact/shipping forms, M-Pesa STK Push + PayPal
integration, coupon system, order submission, success page, retry payment for
dangling orders. Guest session management with PKCE cart merge. Payment
hardening with COMPLETED guard, security logging, receipt capture.

**Deferred from Phase 4:**

- 2.5.5: PayPal webhook cryptographic signature verification → security concern,
  see Deferred Registry.
- 4.5.5: Production build passes → blocked by admin/account exclusion. See
  Pre-Alpha Plate.

---

## Phase 5: Storefront Merchandising Refactoring — COMPLETE

Executed the 27 locked decisions governing collections, discounts rename, lean
PLP cards, offer stack, badge inheritance, and category navigation. Verified by
Thalia (Chunk 1), Elpida (Chunks 2–3), and fix pass (Chunk 3.5).

**Key outputs:**

- `collections`, `collection_items` tables with `discounts` rename
- `vw_storefront_plp` (grouped PLP view with discount badge)
- `vw_homepage_collections` (dynamic homepage sections)
- `get_pdp_data()` RPC (PDP with offer stack)
- `get_filtered_products` RPC (grouped search)
- `CollectionSection` + `CountdownTimer` components
- Button variant rename (`primary` / `checkout`)
- Category navigation (`show_in_nav` filter)

**Open items from Phase 5:**

- 5.1.8: Seed backfill — collections/discounts/images done; metadata sample rows
  added. Partial.
- 5.2.7: SEO JSON-LD grouped structures — views exist but variant-centric. →
  Phase 6.1
- 5.4.4: PLP condition filter on `/shop` routes — search wired, shop pending.
  See Pre-Alpha Plate.
- 5.4.5: PDP offer stack — code done, RPC repaired. Needs manual verification.
- 5.4.7: Search grouped — code done, RPC repaired. Needs manual verification.

---

## The Great Rename — COMPLETE

Renamed the 3-level catalog taxonomy to match industry standards.

```
product_groups          → products          (model: iPhone 15 Pro)
products                → product_variants  (variant: 256GB Blue)
product_group_categories → product_categories
product_group_id        → product_id        (everywhere)
```

All SQL files, TypeScript types, data fetchers, storefront components, and seed
data updated. PDP infinite loop fixed (variant selection is state-based, not
URL-based). 180 tests pass. Zero stale references in storefront code.

**Key outputs:** All 6 SQL files rewritten, `types/supabase.ts` regenerated,
`src/schemas/supazod.ts` regenerated, all storefront data fetchers and
components updated.

---

## Pre-Alpha Plate

Items between us and a deployable alpha.

### Blockers (resolved)

| #   | Item                                                       | Status   | Notes                              |
| --- | ---------------------------------------------------------- | -------- | ---------------------------------- |
| B1  | Exclude admin/account from Vercel build                    | Resolved | Directory rename + tsconfig update |
| B2  | Image column fix (products.image, product_variants.images) | Resolved | Schema + views + RPCs updated      |
| B3  | Supabase linter remediation                                | Resolved | search_path + revokes              |
| B4  | Sitemap static generation fix                              | Resolved | Cookie-free static client          |

### Review Issues (P0 — resolved)

| #   | Issue                            | Status   | Notes                      |
| --- | -------------------------------- | -------- | -------------------------- |
| R1  | Attribute GRANT SELECT missing   | Resolved | 05_policies.sql            |
| R2  | Variant selector state inversion | Resolved | selectedOffer-first lookup |
| R3  | Condition filter hijack          | Resolved | Scoped to currentSibling   |
| R4  | Discount type CHECK mismatch     | Resolved | 'fixed_amount' → 'fixed'   |
| R5  | Perpetual discount dropped       | Resolved | NULL valid_through handled |

### Review Issues (P1 — resolved)

| #   | Issue                               | Status   | Notes                     |
| --- | ----------------------------------- | -------- | ------------------------- |
| R6  | getFacetCounts RPC signature crash  | Resolved | Filter-only args          |
| R7  | JSON-LD slug mismatch               | Resolved | product_slug in view      |
| R8  | Test fixtures broken columns        | Resolved | price + total_price       |
| R9  | Money architecture                  | Resolved | numeric(12,2) + coercion  |
| R10 | getFacetCounts port to new taxonomy | Resolved | Products/product_variants |
| R11 | hasDiscount rename                  | Resolved | discount_pct_gt purged    |

### Cleanup (ship quality, not blockers)

| #   | Item                                                     | Effort    | Notes                                                            |
| --- | -------------------------------------------------------- | --------- | ---------------------------------------------------------------- |
| C1  | Remove WhatsApp checkout redirect override               | 5 min     | Legacy artifact from Pedie 2.0. Checkout flow is built.          |
| C2  | Design regression fixes (globals.css, unused primitives) | 1–2 hours | Components bypassing design system during rapid iteration.       |
| C3  | GMC feed endpoint (`/api/feed/google-merchant`)          | 1–2 hours | Low effort, enables Google Shopping + Meta Commerce.             |
| C4  | PLP condition filter on `/shop` routes                   | 30 min    | Search has it, shop doesn't. Wire `getFacetCounts` to shop page. |

### Verification (before ship)

| #   | Item                        | Notes                                                                   |
| --- | --------------------------- | ----------------------------------------------------------------------- |
| V1  | Manual PDP walkthrough      | Offer stack, metadata display, variant selection (state-based, no loop) |
| V2  | Manual search walkthrough   | Grouped results, all filters work                                       |
| V3  | Manual homepage walkthrough | Collections render, countdown timer, badges                             |
| V4  | `bun run check` — 0 errors  | Storefront files only (admin/account excluded)                          |

### Alpha Ship Gate

Cleared on 2026-07-14 after fixing discount filter parity, collection route
resolution, variant selector fallback, and currency wrapper cleanup. Storefront
release is ready for deployment.

---

## Strike 70 — Release Platheria Migration — COMPLETE

Replaced the monolithic `semantic-release` + 6-plugin ecosystem with a
composable GitHub Actions "platheria" of community actions. Zero custom scripts.

### What Changed

| Before                                                  | After                                                                      |
| ------------------------------------------------------- | -------------------------------------------------------------------------- |
| `semantic-release` (core)                               | `mathieudutour/github-tag-action@v6.2` (auto-tag)                          |
| `@semantic-release/commit-analyzer`                     | 4-Tier Tag Resolution (ref → override → commit → auto)                     |
| `@semantic-release/release-notes-generator`             | `requarks/changelog-action@v1`                                             |
| `@semantic-release/changelog` + `@semantic-release/git` | `requarks/changelog-action@v1` + `stefanzweifel/git-auto-commit-action@v5` |
| `@semantic-release/github`                              | `softprops/action-gh-release@v3`                                           |
| `@semantic-release/exec` (inline Node script)           | Clean inline bash                                                          |
| `release.config.mjs` (66 lines)                         | Workflow YAML only                                                         |
| Push to main only                                       | Push to main + tag push + workflow_dispatch                                |
| No pre-release support                                  | Auto-detects prereleases from tag suffix                                   |
| No draft support                                        | workflow_dispatch draft input                                              |

### 4-Tier Tag Resolution Hierarchy

1. `tag_from_ref` — Tag push event uses `GITHUB_REF_NAME`
2. `tag_override` — workflow_dispatch overrides via `inputs.tag_override`
3. `tag_from_commit` — HEAD commit message scanned for `[release: vX.Y.Z]`
4. `auto_tag` — `mathieudutour/github-tag-action` conventional commit bump

### Files Changed

| File                              | Action                                          |
| --------------------------------- | ----------------------------------------------- |
| `release.config.mjs`              | Deleted                                         |
| `package.json`                    | 8 `@semantic-release/*` deps removed            |
| `.github/workflows/release.yml`   | Replaced with 4-job Platheria workflow          |
| `.agents/skills/commit/SKILL.md`  | Added optional local tag creation               |
| `.agents/skills/publish/SKILL.md` | Added release signaling + PR Review Safety Rule |
| `.agents/skills/flow/SKILL.md`    | Added release signaling + PR Review Safety Rule |

### Agent Skill Upgrades

- `/commit` — Optional interactive local SemVer tag creation after commits
- `/publish` — Release signaling prompt + PR Review Safety Rule
  (`[release: vX.Y.Z]` in PR title to prevent stale tag SHAs)
- `/flow` — Same release signaling + PR Review Safety Rule + tag-aware PR title

**Key outputs:** `.github/workflows/release.yml`, updated skill files in
`.agents/skills/`.

---

## Alpha Ship Gate

PASS CONDITION: ✅ Pre-Alpha Plate blockers resolved (B1–B4) ✅ Code review
P0/P1 resolved (R1–R11) ✅ Money architecture locked (Decision 33–37) ✅
`bun run check` — 0 storefront errors ✅ `bun run build` — passes ✅ Vercel
deployment succeeds

---

## Phase 6: SEO, Commerce Feeds & Storefront Cleanup (Post-Alpha 2)

### 6.1 SEO

- [ ] Update SEO JSON-LD views for product-level (model) structures (was
      variant-centric)
- [ ] Verify all structured data passes Google Rich Results Test

### 6.2 Commerce Feeds

- [ ] Ship Google Merchant Center feed endpoint (`/api/feed/google-merchant`)
- [ ] Meta Commerce catalog integration (consumes GMC feed format)

### 6.3 Storefront Dead Code Cleanup

- [ ] Extract shared components used by admin/account to their parent file trees
- [ ] Clean aliases, correct function names and constants vocabulary
- [ ] Delete everything the storefront does not use
- [ ] Move YAGNI logic to safe admin/account ignores
- [ ] Correct image resolution waterfall (offer → variant → product →
      placeholder)
- [ ] Remove WhatsApp checkout redirect override (if not done pre-alpha)
- [ ] Migrate 6 catalog RPCs from SECURITY DEFINER to SECURITY INVOKER (requires
      full RLS policy audit first — do NOT do this without audit)
- [ ] Propagate `hasDiscount` rename to all filter UI components
- [ ] Wire `formatPrice()` to all remaining price display points

### 6.4 Housekeeping

- [ ] Update `wiki/catalog.md` with new table names
      (products/product_variants/offers)
- [ ] Update `wiki/database.md` with current triggers, views, RLS, indexes
- [ ] Update `wiki/architecture.md` with current fetcher names and data flow
- [ ] Update `wiki/logistics.md` with order address snapshotting
- [ ] Delete `.gossip/evershop/` clone directory
- [ ] Full `wiki/` lint pass for current file paths, function names, table
      references

---

## Phase 7: User Accounts & Dashboard (Post-Alpha)

- [ ] **7.1** Restore authentication flows (remove auth bypass)
- [ ] **7.2** Account dashboard (order history, addresses, profile settings)
- [ ] **7.3** Review submission workflows (unblocks 3.6.1)
- [ ] **7.4** Guest order consolidation on login
- [ ] **7.5** Address mapping from legacy profile blobs (deferred from 1.7.7)

---

## Phase 8: Admin & Operations Engine (Post-Alpha)

Full admin rewrite from scratch (1:1 EverShop back-office reference).

### 8.1 Shared Admin Components

- [ ] `EntityEditorLayout`, `FilterSidebar`, `RelatedEntitiesPanel`,
      `ActivityTimeline`

### 8.2 Admin Data Fetchers

- [ ] Refactor `src/lib/data/admin/` for renamed tables (`products`,
      `product_variants`, `product_categories`)

### 8.3 Product Admin Module (model level)

- [ ] Grid from `vw_admin_inventory_grid`, create/edit with variant management

### 8.4 Product Variant Admin Module

- [ ] Grid from `vw_admin_products_grid`, EAV attribute editor, offers panel

### 8.5 Offer Admin Module

- [ ] Grid from `vw_admin_offers_grid`, offer editor with metadata, device
      photos

### 8.6 Category Admin Module

- [ ] CRUD with `product_categories` junction

### 8.7 New Entity Modules

- [ ] Attributes, Collections CRUD, Discounts management
- [ ] Collection auto_rules UI (visual rule builder or JSON editor)

### 8.8 Order & Customer Detail Routes

- [ ] Order detail (summary, items, payment, timeline)
- [ ] Customer detail (profile, addresses, order history)

### 8.9 Admin Validation Gate

- [ ] `bun run check` 0 errors, `bun test` pass, `bun run build` clean

---

## Phase 9: Advanced Storefront & Conversion

- [ ] **9.1** Bag buttons on individual offer cards (hover desktop, always
      mobile)
- [ ] **9.2** Wishlist hearts on offer cards + PDP (next to "Add to Bag")
- [ ] **9.3** Bag drawer conversion nudges ("Added! ✓" feedback)
- [ ] **9.4** Recently viewed tracking (Zustand anon, DB authed)
- [ ] **9.5** Continue Shopping auto-collection (browsing history)
- [ ] **9.6** Personalized recommendations
- [ ] **9.7** Database-driven hero banner (unlocks Locked Decision 27)
- [ ] **9.8** Advanced search (fuzzy matching, typo tolerance)

---

## Phase 10: Multi-Platform Expansion

- [ ] **10.1** Flutter mobile app (consumes same Supabase + config)
- [ ] **10.2** Push notifications
- [ ] **10.3** WhatsApp Business API integration
- [ ] **10.4** SMS OTP authentication

---

## Deferred Items Registry

Items surfaced from completed phases that need placement or conscious deferral.

| #   | Item                                                                 | Origin             | Status   | Recommendation                                                                  |
| --- | -------------------------------------------------------------------- | ------------------ | -------- | ------------------------------------------------------------------------------- |
| D1  | Address mapping from legacy profile blobs                            | Phase 1.7.7        | Deferred | → Phase 7.5 (requires auth sync)                                                |
| D2  | PayPal webhook cryptographic signature verification                  | Phase 2.5.5        | Deferred | → Phase 6 or pre-deploy security review. Currently accepts raw payloads.        |
| D3  | PLP condition filter on `/shop` routes                               | Phase 3.5 / 5.4.4  | Partial  | → Pre-Alpha Plate C4 (small fix, search already wired)                          |
| D4  | Customer reviews pipeline (auth gates, submission, verified buyer)   | Phase 3.6.1        | Blocked  | → Phase 7.3 (requires auth)                                                     |
| D5  | Production build passes (`bun run build`)                            | Phase 4.5.5        | Resolved | B1 resolved — `_admin`/`_account` excluded from Vercel build.                   |
| D6  | SEO JSON-LD grouped structures                                       | Phase 5.2.7        | Deferred | → Phase 6.1                                                                     |
| D7  | Bag/wishlist on PLP cards                                            | Phase 9.1–9.2      | Deferred | → Phase 9 (requires auth for wishlist, UX decisions for bag button)             |
| D8  | Hero banner from database                                            | Locked Decision 27 | Deferred | → Phase 9.7                                                                     |
| D9  | Offer metadata full backfill (all offers, not just 3 sample rows)    | Phase 5.1.8        | Partial  | → Phase 6.3 or admin bulk-edit tool                                             |
| D10 | `product.image` (singular) vs `product.images` (plural) semantic fix | Post-rename        | Resolved | B2 resolved — schema + seed + views + RPCs updated. Locked Decision 4 executed. |

---

## Risk Matrix

| Risk                                                | Severity | Mitigation                                    |
| --------------------------------------------------- | -------- | --------------------------------------------- |
| ~~Admin/account build breaks Vercel deployment~~    | Critical | Resolved (B1: `_admin`/`_account` excluded)   |
| ~~Image column semantics inverted after rename~~    | High     | Resolved (B2: schema + views + seed fixed)    |
| Stale wiki documentation causes agent confusion     | Medium   | H.1–H.6: Wiki update pass in Phase 6.3        |
| Dead storefront code slows future development       | Medium   | Phase 6.3: Dedicated cleanup sprint           |
| PayPal webhook spoofing (no signature verification) | Medium   | D2: Security review before production traffic |
| PLP condition filter missing on shop routes         | Low      | C4: Wire `getFacetCounts` to shop page        |

---

## See also

- [catalog.md](catalog.md) — Schema.org vocabulary and pricing trigger docs
- [database.md](database.md) — Database sandbox constraints and migration
  protocols
- [architecture.md](architecture.md) — Directory boundaries and data flow rules
- [logistics.md](logistics.md) — Order lifecycle and payment ledger docs
