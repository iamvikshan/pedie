# Offer Card UI -- Catch-Up

> Synthesized 2026-10-01 from PR #169 description, 30 unresolved review threads
> (cubic, qodo, pullfrog), the CI code-health report, PR #168 context, commit
> history, and the two spec files on disk.

---

## Branch Topology

```
mainfeat/offer-card-db
 └─ feat/offer-card-db   PR #168  (19 commits, +4171/-144, 21 files)
     └─ feat/offer-card-ui  PR #169  (4 commits, +2956/-799, 46 files)  ← YOU ARE HERE
```

- **Neither PR is merged.** Both are open, both show `mergeable_state: clean`.
- **#168 targets main.** #169 targets #168. Merge #168 first.
- PR #169 opened 2026-08-06, last updated 2026-09-10. ~2 months stale.
- The full stack is **22 unique commits** ahead of main (72 files changed,
  +7376/-1212).

---

## What #168 Did (the DB layer underneath)

The PLP was keyed per PRODUCT. Four offer types collapsed into one row showing
`min(price)` with no way to distinguish what the button does. Now keyed
`(product_id, offer_type)`: 11 cards from 5 products, each with its own
`offer_id`, grade, price and CTA type.

Key deliverables:

- `vw_plp_base` -- one row per eligible offer with price derivations
- `vw_collection_members` -- `(collection_id, offer_id, position)`, single
  source of membership
- `vw_offer_cards` -- base + badge + group aggregates = the card
- `price` renamed to `sale_price` (not swapped, rename only)
- Collection `auto_rules` replaced with enum branches
- `discount_badge` inversion fixed
- RLS `quantity > 0` guard removed for affiliate/offsite
- `newest` sort fixed (was `product_id DESC` = random uuid)
- Known breakage: `lib/data/offers.ts` and sitemap left intentionally broken for
  this branch to fix

---

## What #169 Did (this branch -- the UI layer)

### Type Boundary (`openwiki/architecture/type-boundary.md`)

- **Numerics coerced by shape, not by name.** PostgREST serializes `numeric` as
  string; the old generator matched `price|amount` and missed `msrp`.
  Shape-based coercion catches 187 fields vs the old 48.
- **`SETOF <view>` gives RPCs a schema for free.** `get_filtered_products`
  proves it -- codegen emits a fully typed schema with zero hand-writing.
- **Two declared jsonb exceptions:** facet map (dynamic keys) and PDP tree
  (product->variants->offers). Promo payload is the third.

### Database Additions (migration `20260806034044`)

- `get_pdp_data` and `get_offer_siblings` jsonb key `price` -> `sale_price`
  (scoped, not catalogue-wide, to protect schema.org SEO views)
- `vw_sitemap_products` -- one row per product with >=1 listable offer
- `get_related_offer_cards` -- `DISTINCT ON` in SQL returning
  `SETOF vw_offer_cards`

### Client

- `fetchStorefrontProducts` **deleted** -- grid now routes through
  `get_filtered_products`
- Every RPC in `lib/data/offers.ts` goes through one Effect-wrapped helper
- Bug found: `getStorefrontCollections` parsed with the wrong schema (table
  schema vs view schema -- shapes differ: view omits `auto_rules`/`show_timer`,
  adds `has_timer`)

### UI Components

| Component                     | Purpose                                                                                                                 |
| ----------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `particles/card.tsx`          | Primitive: anchor on title with stretched pseudo-element; action row sits above in z-order. No `<button>` inside `<a>`. |
| `offer-card.tsx`              | One card per offer, branching on `offer_type` for the action (bag / preorder / affiliate / offsite).                    |
| `collection-rail.tsx`         | Two mocked variants as ONE component. Promo+counter and countdown+tone are prop combinations.                           |
| `collection-rail-section.tsx` | Boundary component: safeParses collection.items into offer-card rows.                                                   |
| `promo-card.tsx`              | DB-driven shell with `promoPayloadSchema` (declared jsonb exception).                                                   |

**Deleted:** `catalog-card.tsx`, `collection-section.tsx`

### Tests

555 pass, 2 fail (pre-existing PayPal payment tests unrelated to this work).

---

## Unresolved Review Findings

Three bots reviewed: **cubic** (15 issues), **qodo** (10 issues), **pullfrog**
(CHANGES_REQUESTED with 2 blockers). All 30 threads are unresolved. None have
been addressed.

### BLOCKERS (P1) -- Must fix before merge

| #   | Location                         | Finding                                                                                                                                                                                                                                                                                                                                                                    | Source                              |
| --- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| 1   | `scripts/db/supazod.ts:48`       | **`coerceNumerics` rewrites `z.string()` fields into numbers.** The money regex `(?:string\|number)` matches `z.string()` too, and `value` in the name list hits `option_value`, `text_value`. Text columns become `z.coerce.number().nonnegative()` -- parsing `"Midnight"` or `"128 GB"` fails silently, fetcher catch returns `[]`. Fix: restrict to `z.number()` only. | cubic, qodo, **pullfrog (blocker)** |
| 2   | `catalog-page-layout.tsx:59`     | **`dedupeRows` still collapses by `product_id`.** Collection pages show one card per product instead of one per offer type. Dedupe on `offer_id` or drop it.                                                                                                                                                                                                               | cubic, **pullfrog (blocker)**       |
| 3   | `collection-rail-section.tsx:28` | **Homepage rails dropped.** Parse requires `is_representative` but `vw_homepage_collections` omits that key from JSON items. All rails render empty.                                                                                                                                                                                                                       | cubic                               |
| 4   | `offers.ts:309`                  | **Sitemap drops all dynamic routes.** `.select('product_slug')` omits `product_id` but schema requires it. Use `.pick({ product_slug: true })` on the schema.                                                                                                                                                                                                              | cubic                               |
| 5   | `offer-card.tsx:181`             | **Bag count not refreshed after add.** Successful add doesn't call `router.refresh()` or `useBagToggle`. Bag drawer stays stale.                                                                                                                                                                                                                                           | cubic                               |
| 6   | `migration:81`                   | **Sitemap assertion too strict.** `n_sitemap >= n_cards` fails when every product has exactly one offer type. Should be `>` not `>=`.                                                                                                                                                                                                                                      | cubic                               |

### IMPORTANT (P2) -- Should fix

| #   | Location                              | Finding                                                                                                                               | Source |
| --- | ------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| 7   | `collection-rail-section.test.tsx:32` | Tests 3 & 4 pass for the wrong reason (empty items, rail returns null). Need valid offer rows.                                        | cubic  |
| 8   | `collection/[slug]/page.tsx:47`       | Null title fallback not applied to openGraph.title and `<h1>`. Shows "null \| Pedie" on share cards.                                  | cubic  |
| 9   | `particles/card.tsx:67`               | Badge wrapper blocks the stretched link click. Add `pointer-events-none`.                                                             | cubic  |
| 10  | `offers.ts:283`                       | `availableFiltersSchema.parse(total)` outside try/catch. Facet parse failure crashes category page. Use `.safeParse()` with fallback. | cubic  |
| 11  | `checkout-module.tsx:34`              | PDP badge contract misaligned: payload emits `discount_badge`, code reads `badge_label`. Discounted offers lose their sale treatment. | cubic  |
| 12  | `offer-card.tsx:231`                  | Affiliate cards with empty `source_url` (`""`) still show active CTA. Treat `""` as missing.                                          | cubic  |
| 13  | `migration:144`                       | `LIMIT NULL` is unlimited. RPC caller can pass `p_limit: null` to bypass 24-card cap. Add `COALESCE`.                                 | cubic  |
| 14  | `offer-card.tsx:243`                  | Banned term "listing" reintroduced in UI string ("View listing") and code comment. Use Schema.org vocabulary.                         | qodo   |
| 15  | `offer-card.tsx:84,124,171`           | Inline prop types instead of composing from domain types.                                                                             | qodo   |
| 16  | `offer-card.tsx:206`                  | `Button` uses `flex-1` directly -- prohibited, parent should own layout.                                                              | qodo   |
| 17  | `offer-card.tsx:232`                  | Missing `nativeButton={false}` on `Button` using `render` to output `<a>`. Affects affiliate/offsite actions.                         | qodo   |
| 18  | `offer-card.tsx:198`                  | Sold-out button still enabled: `quantity === 0` check doesn't cover `null` or negative, but `availabilityOf()` does.                  | qodo   |
| 19  | `collection-rail-section.tsx:31-36`   | Error log shape non-compliant. Must be `{ error, context: { function, input_summary, condition } }`.                                  | qodo   |
| 20  | `supazod.ts:97`                       | `@ts-expect-error` directive on `require.cache` stub. Needs removal or proper typing.                                                 | qodo   |

### ADVISORY (P3)

| #   | Location                         | Finding                                                                                                              | Source |
| --- | -------------------------------- | -------------------------------------------------------------------------------------------------------------------- | ------ |
| 21  | `page.tsx:47`                    | Homepage first collection lost `isFirstCollection` / image priority. LCP regression risk.                            | cubic  |
| 22  | `type-boundary.md:109`           | "Two declared exceptions" claim is stale -- `get_offer_siblings` and checkout/payment schemas are also hand-written. | cubic  |
| 23  | `offer-card.tsx:274-287`         | `WishlistButton` is inert scaffolding (no-boilerplate violation).                                                    | qodo   |
| 24  | `particles/card.tsx:49-69`       | New `Card` primitive instead of reusing `src/components/ui/`.                                                        | qodo   |
| 25  | `migration:1-4`                  | Missing extension guards (`vector`, `pg_trgm`) for fresh DB.                                                         | qodo   |
| 26  | `types/supabase.ts:268-269`      | `collections.promo` is a third unauthorized jsonb column with ad-hoc Zod schema in UI.                               | qodo   |
| 27  | `offer-card.test.tsx + 2 others` | Repeated `mock.module("next/image")` across 3 test files. Should consolidate.                                        | qodo   |

---

## Follow-Ups Listed in PR Description (priority order)

1. **`source` / `source_url` visibility by offer type.** Standard offers expose
   `source` (commercially sensitive). Offsite offers lack `source_url` (CTA
   routes to PDP instead of WhatsApp). `vw_plp_base` should emit both only for
   types that leave; offsite should carry `whatsapp_offer_url(...)`.

2. **`checkout-module.tsx` serves both surfaces.** Offer card re-implements
   type->CTA mapping the module already owns. One handler, both surfaces.

3. **Stage 3 of type boundary:** `validatedRpcEffect` so a parse failure is an
   incident, not an empty list. Fetchers still `catch -> []`.

4. **Stage 4:** Codify in `AGENTS.md` + oxlint rule that a schema in
   `src/schemas/` must be generated or registered.

5. **Docs not closed out:** `offer-card.md` says UI is unbuilt;
   `type-boundary.md` stops at Stage 2. Neither reflects this branch.

6. **`promise-card.tsx` still exists** in the grid. `PromoCard` is specced to
   replace it.

7. **Migration chain not squashed.** #168 carries 10 migrations that build the
   PLP layer twice. Agreed to squash later.

---

## CI Status (from code-health bot, last run)

| Gate   | Result   | Count                             |
| ------ | -------- | --------------------------------- |
| lint   | findings | 31 errors (see breakdown below)   |
| types  | pass     | 0                                 |
| guards | pass     | 0 (ratcheted, no new debt)        |
| tests  | findings | 2 failures (PayPal, pre-existing) |
| build  | pass     | 0                                 |

Top lint rules hit: `unicorn(filename-case)` x23, `pedie(no-stretched-button)`
x19, `pedie(no-inline-alert)` x10. Most are pre-existing, not introduced by this
PR.

---

## Deployment

- **Vercel preview:** deployed and ready at
  `pedie-git-feat-offer-card-ui-vikshan.vercel.app` (deployed 2026-08-06)
- **Supabase preview branch:** `kbfrhsrsbsvdzjkdehvn` -- migrations, seed, edge
  functions, configurations all green

---

## Spec Files on Disk

- [`openwiki/architecture/offer-card.md`](file:///workspaces/pedie/openwiki/architecture/offer-card.md) --
  the offer card spec (says UI is unbuilt, needs closing update)
- [`openwiki/architecture/type-boundary.md`](file:///workspaces/pedie/openwiki/architecture/type-boundary.md) --
  the type boundary spec (stops at Stage 2, needs closing update)

---

## Recommended Pick-Up Order

1. **Fix the two pullfrog blockers** (#1 coerceNumerics regex, #2 dedupeRows
   key) -- both are small, both are confirmed bugs.
2. **Fix the homepage rail parse** (#3) -- without it, the homepage shows
   nothing.
3. **Fix the sitemap schema** (#4) -- one `.pick()` call.
4. **Wire bag refresh** (#5) -- reuse `useBagToggle` or `router.refresh()`.
5. **Address the remaining P2s** in a sweep -- most are one-line fixes.
6. **Close out the spec docs** (follow-up #5).
7. **Decide on squash** of the #168 migration chain (follow-up #7) before
   merging to main.
