## Plan: Homepage Foundation Cleanup

Repair the foundations the homepage stands on before reworking the homepage itself: collapse duplicate shared-code trees (`helpers/` vs `utils/`), unify static-data location, extract a shared card primitive and a single pricing helper, fix the broken section skeletons, replace dishonest trust copy, parallelize over-sequential data fetches, and bring `proxy.ts` and `docs/product-architecture.md` into agreement on CSP. After this lands, every page reuses the same primitives and we can move section-by-section without re-fixing the same drift.

**Phase Rationale:** Phases follow a dependency order. Foundations (Phase 1: shared code + static data + CSP) unblock primitives (Phase 2: card + pricing helper). Primitives unblock the homepage cleanup (Phase 3: `page.tsx` ordering, skeletons, trust copy, dynamic showcase parallelization). Phase 4 documents and enforces the new conventions in `AGENTS.md` and trims docs that lie about current behavior.

**Resolved Tooling:**
pm: bun | format: bun run f | lint: bun check | typecheck: bun check | test: bun test | build: bun run build

**Debt absorbed from `debt.md`:**
- `src/proxy.ts` 38-42: missing `default-src` directive -> folded into Phase 1 (CSP rewrite).
- `src/proxy.ts` / `docs/product-architecture.md` 411-420: hybrid CSP doc/code mismatch -> folded into Phase 1.
- `src/lib/data/audit.ts` 35-40: redundant `(err as Error)` cast -> trivial; folded into Phase 1 since we are touching `audit.ts` adjacent files. **Decision needed below.**

**Out of scope (stays in `debt.md`):** all admin API audit-await issues, payments, email, signin form, RLS migration tweaks, scripts/hooks, test brittleness, package.json typescript move. None of these touch the homepage foundation.

---

### Decisions locked (2026-05-09)

- **D1:** Option A -- collapse into `src/lib/`. Drop `@helpers/*` and `@utils/*`.
- **D2:** Option A -- static JSON moves to `src/data/`.
- **D3:** Option B for this plan (TS map at `src/data/categoryImages.ts` with neutral fallback). **Followup logged in `debt.md`** for inventory/admin work to migrate this to a `categories.image_url` column.
- **D4:** Option A -- fix the `audit.ts` cast in Phase 1, strike the entry from `debt.md` in Phase 4.
- **D5:** Option A -- introduce `<MotionFadeIn>`. `framer-motion` ^12.38.0 is already a dep, no install needed.
- **D6:** Option A -- drive Hot Deals countdown from `MIN(active promotions.ends_at)`. Hide timer when no promotion expires within 48h.
- **D7 (sub):** Option A -- drop parent fade in `customerFavorites`, keep stagger on children.
- **D8 (sub):** Option A -- cap `customerFavorites` tabs to categories with >=3 families, otherwise show only "All".

### Author notes for review

- Phase 2 will optionally install Playwright as a dev dep for visual smoke tests of `<BaseCard>`/`<PriceDisplay>`. Decision deferred to start of Phase 2 -- if happy-dom + jest-dom covers the assertions, skip Playwright.
- Build failures: if `next build` SIGTERMs on this devcontainer, fall back to `bun dev` in one terminal + `curl -s localhost:3000/ | head -200` from another, per user instruction.

---

### Open decisions for the user

These are the only choices I am not 100% confident I should make alone. Pick one per item before Phase 1 starts. If you take "my pick", say so and I proceed.

#### D1 - Where do shared functions live?

Currently we have `src/helpers/` (auth, pricing, listing-stub, index barrel) and `src/utils/` (currency, format, products, slug, index barrel). Same concerns are split arbitrarily: `formatKes`/`usdToKes` are in helpers, `kesToUsd` is in utils.

- **Option A (my pick): collapse into `src/lib/` with subfolders.**
  - `src/lib/pricing/` (formatKes, calculateDiscount, calculateDeposit, usdToKes, kesToUsd)
  - `src/lib/format/` (formatAdminDate, isSafeUrl)
  - `src/lib/products/` (selectRepresentative, findBetterDeal, LISTING_TYPE_PRIORITY)
  - `src/lib/slug/` (slugify, productSlug)
  - `src/lib/auth/` (getUser, getProfile, isAdmin, requireAuth) -- keep server-only barrel separate
  - Aliases: drop `@helpers/*` and `@utils/*` from `tsconfig.json`. Everything imports from `@lib/*` which already exists for data/security/etc.
  - **Why:** one mental model, mirrors how `src/lib/` is already used; kills the helpers-vs-utils confusion permanently; matches Next.js community convention.
  - **Cost:** ~50 import sites change (mass codemod, single PR).
- **Option B: keep both folders, draw a hard line in AGENTS.md.**
  - Rule: `helpers/` = domain logic (pricing, listing rules, auth). `utils/` = pure stateless transforms (slug, format, currency math).
  - **Why not:** the rule sounds clean but in practice `formatKes` (domain currency formatter) and `kesToUsd` (currency math) are the *same thing* split across both trees. Rules that need a paragraph to enforce drift again.

**My recommendation: A.**

#### D2 - Where does static JSON live?

Currently `src/lib/data/hero.json` sits inside the server-fetcher folder. `DESIGN.md` documents `src/data/hero.json`. Code and docs disagree.

- **Option A (my pick): `src/data/`** for editor-owned static JSON (hero slides, future brands snapshot, future testimonials).
  - **Why:** static data is not a data-fetcher; mixing them confuses the boundary. `src/lib/data/` should be 100% server functions.
- **Option B: keep `src/lib/data/hero.json`, fix the docs.**
  - **Why not:** the doc was right; the code drifted.

**My recommendation: A.** Move `hero.json`, update import in `heroBanner.tsx`.

#### D3 - Category images: hardcoded map vs. database column?

Currently `CATEGORY_IMAGES` is a hardcoded `Record<string, string>` in `popularCategories.tsx`. Slugs not in the map fall back to silent generic images (`gaming` -> `accessories.jpg`).

- **Option A: add `image_url` column to `categories` table** and migrate the existing values from the map.
  - **Why:** admins can change images without a deploy; matches the pattern that brand has `logo_url`.
  - **Cost:** Supabase migration + types regen + admin form field. Bigger than this plan should swallow.
- **Option B (my pick for now): keep as TS map, but move it to `src/data/categoryImages.ts` and fall back to a neutral placeholder instead of guessing.**
  - **Why:** small, ships in this plan; the schema change is a future plan when Phase 1 of an admin redesign lands.
- **Option C: punt, leave as-is.**
  - **Why not:** the silent fallback is a bug; `cameras` showing accessories is misleading.

**My recommendation: B for this plan, schedule A as a separate plan after the homepage rework lands.**

#### D4 - Audit.ts redundant cast: include now or leave in debt?

Trivial one-liner: `err instanceof Error ? (err as Error).message : err` -> `err instanceof Error ? err.message : err`.

- **Option A (my pick): fix in Phase 1** since we are already touching the lib tree. Then strike from `debt.md`.
- **Option B: leave in `debt.md`** as out-of-scope.

**My recommendation: A.** It costs nothing.

#### D5 - Animation strategy for "static" sections going server

`TrustBadges`, `SustainabilitySection`, `CategoryShowcaseWrapper` are client components solely for `motion.div` fade-ins.

- **Option A (my pick): introduce `<MotionFadeIn>` thin client wrapper** (`src/components/ui/motionFadeIn.tsx`) and let parents stay server. The wrapper takes `children` + `delay` props and applies `whileInView` once.
  - **Why:** keeps server/client boundary clean, lets us reuse one fade-in everywhere, removes ~3 unnecessary client components.
- **Option B: drop the fade-ins entirely.**
  - **Why not:** they actually do help the page feel alive on slow networks. Cheap value.

**My recommendation: A.**

#### D6 - Hot Deals countdown timer

Today the countdown counts down to local midnight every day, regardless of any actual promotion.

- **Option A (my pick): drive it from `MIN(promotions.ends_at)` of currently-active promotions.** If no active promotion expires within 48h, hide the timer entirely and rename the section "Hot Deals" without the urgency clock.
  - **Why:** matches the business plan's "transparent communication" value. Fake urgency erodes trust, which is Pedie's whole pitch.
  - **Cost:** small server query + client tick.
- **Option B: hardcode rotating "Today Deals" with no countdown.**
  - **Why not:** loses the visual; not noticeably easier than A.
- **Option C: keep the lying countdown.**
  - **Why not:** business plan explicitly distrusts marketing fluff.

**My recommendation: A.** This is the only choice with non-trivial cost; if you want to defer, say so and I will leave the timer logic untouched in Phase 3 and log it as a follow-up.

---

### Phases

1. **[ x ] Phase 1: Foundations -- shared code, static data, CSP**
   - **Objective:** One shared-code tree, one static-data location, `proxy.ts` matches the documented hybrid CSP, `audit.ts` cast removed.
   - **Files / Functions:**
     - **Create:** `src/lib/pricing/index.ts`, `src/lib/format/index.ts`, `src/lib/products/index.ts`, `src/lib/slug/index.ts`, `src/lib/auth/index.ts`. Each re-exports current contents of the matching file in `helpers/` or `utils/`.
     - **Move (verbatim):** `src/helpers/pricing.ts` -> `src/lib/pricing/index.ts`. `src/utils/currency.ts` content folded in. `src/utils/format.ts` -> `src/lib/format/index.ts`. `src/utils/products.ts` -> `src/lib/products/index.ts`. `src/utils/slug.ts` -> `src/lib/slug/index.ts`. `src/helpers/auth.ts` -> `src/lib/auth/index.ts`. `src/helpers/listing.ts` (stub-only file containing one comment) -> delete.
     - **Move:** `src/lib/data/hero.json` -> `src/data/hero.json`. `CATEGORY_IMAGES` lifted out of `popularCategories.tsx` -> `src/data/categoryImages.ts` (typed `Record<string, string>` with neutral placeholder fallback).
     - **Delete:** `src/helpers/`, `src/utils/` directories (after move + import updates).
     - **`src/lib/data/products.ts`:** drop the `export { LISTING_TYPE_PRIORITY, selectRepresentative, findBetterDeal } from '@utils/products'` re-export -- callers should import from `@lib/products` directly.
     - **`src/lib/data/audit.ts`:** remove redundant `(err as Error)` cast at lines 35-40.
     - **`src/proxy.ts`:** rewrite for hybrid CSP per `docs/product-architecture.md`. Static routes (storefront, products, listings, collections, deals, search, repairs, trade-in, root, about) -> `script-src 'self'`, no nonce header. Dynamic routes (`/checkout`, `/admin`, `/account`, `/auth`, `/api`) -> nonce-based, set `x-csp-nonce`. Both branches: prepend `default-src 'self'`. Keep dev `'unsafe-eval'` only on the dynamic branch.
     - **`tsconfig.json`:** drop `@helpers/*` and `@utils/*` aliases. Verify `@lib/*`, `@data/*`, `@components/*`, `@app-types/*`, `@/*` all resolve.
     - **Update all imports** across `src/` from `@helpers`, `@helpers/*`, `@utils/*`, `@data/hero.json` to the new paths. Mass codemod via search/replace.
     - **Strike from `debt.md`:** the three audit/proxy entries listed under "Debt absorbed from debt.md" above.
   - **Tests:**
     - `tests/lib/pricing.test.ts` exists (currently `tests/helpers/...`); update path/imports. Verify all tests still pass.
     - `tests/app/proxy.test.ts`: extend to assert (a) static routes get CSP without nonce, (b) dynamic routes get nonce + `x-csp-nonce` header, (c) both contain `default-src 'self'`. Replace any source-text-based assertions with behavioural ones where practical.
     - `bun test` global must stay green.
   - **Quality Gates:** bun run f -> bun check -> bun test -> bun run build

  ---

  ## Pre-Phase: Pricing UI consolidation (PREREQ for Phase 2)

  Before Phase 2 begins we will consolidate the project's pricing UI to remove duplication and establish a single canonical PriceDisplay component that Phase 2 primitives can depend on. This step is required because `src/components/ui/priceDisplay.tsx` (a generic card-oriented implementation) is currently unused at runtime while `src/components/listing/priceDisplay.tsx` is the active listing/detail implementation; additionally `src/components/ui/productCard.tsx` contains inline pricing markup that duplicates card UI.

  **Objective:** Make `src/components/listing/priceDisplay.tsx` the canonical component, extend it to support both `card` and `detail` variants, update card consumers to use it, then move it into `src/components/ui/priceDisplay.tsx` and remove the dead file. This ensures Phase 2 can rely on a single, tested UI primitive and avoids duplicated work.

  **Rationale:** Centralizing price rendering reduces duplicated markup and logic, keeps pricing visuals consistent across listing pages and cards, and aligns with the `AGENTS.md` cards convention: "Pricing logic lives in @lib/pricing/getCardPricing(), never duplicated per card." Performing this as a prerequisite prevents Phase 2 from recreating a separate PriceDisplay and makes the BaseCard work simpler.

  **Steps (high level):**

  1. Extend `src/components/listing/priceDisplay.tsx` to support both variants and an optional `className`:
    - Add `variant?: 'card' | 'detail'` and `className?: string` props.
    - `variant='card'` renders the compact footer (effective price + discount pill + optional strikethrough) used on product cards.
    - `variant='detail'` preserves the current listing/detail layout (rounded bordered panel, preorder deposit block).
    - Keep it a server component and continue using `@lib/pricing` helpers (`formatKes`, `calculateDiscount`, `calculateDeposit`).

  2. Replace duplicated inline pricing in callers:
    - Update `src/components/ui/productCard.tsx` and `src/components/ui/productFamilyCard.tsx` to import and render `PriceDisplay` with `variant='card'`.
    - Consumers may pass raw values (`priceKes`, `originalPriceKes`, `isPreorder`) or compute a `CardPricing` via `getCardPricing()` and pass a `pricing` prop (choose one consistent shape across callers).

  3. Tests & validation:
    - Add/adjust tests in `tests/components/listing/price-display.test.tsx` to include `variant='card'` scenarios.
    - Update any `productCard` / `productFamilyCard` snapshots or assertions that relied on the old inline markup.
    - Run formatting, typecheck, and the full test suite to ensure parity.

  4. Move & cleanup (final step):
    - Move the canonical file into `src/components/ui/priceDisplay.tsx` and delete the previous `src/components/ui/priceDisplay.tsx` dead file.
    - Update all import sites to `@components/ui/priceDisplay` where appropriate.

  **Acceptance criteria:**
  - Tests pass (local CI green).
  - `productCard` and `productFamilyCard` render the consolidated PriceDisplay (variant='card').
  - No duplicate pricing markup remains in card components.
  - The old, unused `src/components/ui/priceDisplay.tsx` is removed.

  **Risks & mitigations:**
  - Snapshot/test churn: update snapshots and keep visual diffs minimal; run visual smoke or happy-dom checks if available.
  - Preorder/deposit regressions: keep `variant='detail'` parity and add explicit tests for preorder flows.

  Note: This is a plan update only; implementation must wait for explicit approval.

2. **[ x ] Phase 2: Primitives -- BaseCard, getCardPricing, MotionFadeIn**
   - **Objective:** Single shared card primitive and a single pricing helper; remove duplication between `productCard.tsx` and `productFamilyCard.tsx`. Extract the fade-in animation pattern.
   - **Files / Functions:**
     - **Create `src/lib/pricing/cardPricing.ts`:** `getCardPricing(input: { price_kes, sale_price_kes }) -> { isSale, effectivePrice, originalPrice, discountPct }`. Both card components consume this.
     - **Create `src/components/ui/baseCard.tsx`:** server component. Props: `{ href, target?, rel?, image?: string, fallbackIcon?: ReactNode, title, badges: { topLeft?: ReactNode; topRight?: ReactNode }, footer: ReactNode, ariaLabel }`. Renders the shared shell (image + aspect ratio + title + footer slot + glass styling + `min-h-[60px]` price slot).
     - **Create `src/components/ui/priceDisplay.tsx`:** server component. Props: `{ pricing: ReturnType<typeof getCardPricing>; variant: 'card' | 'detail' }`. Owns the discount pill + strikethrough + accent rendering.
     - **Rewrite `src/components/ui/productCard.tsx`** as a thin wrapper over `<BaseCard>` that builds the badges (Partner / Referral / Flash Sale / ConditionBadge / SKU) and a `<PriceDisplay>` footer. Remove the SKU badge from the card -- only show it on listing detail. Drop the dead `PRODUCT_CARD_ICONS` export.
     - **Rewrite `src/components/ui/productFamilyCard.tsx`** as a thin wrapper over `<BaseCard>` (Flash Sale + ConditionBadge badges, `<PriceDisplay>` footer). Drop the dead `PRODUCT_FAMILY_CARD_ICONS` export.
     - **`src/components/ui/conditionBadge.tsx`:** add a `wrapper?: 'glass' | 'none'` prop so the inline `<span className='glass ...'>` wrappers in both cards move into the badge component itself.
     - **Create `src/components/ui/motionFadeIn.tsx`:** small client component that wraps `children` in `motion.div` with `fadeInUp` + `whileInView`. Accepts `as?: 'div' | 'section'`, `delay?`, `duration?` props.
   - **Tests:**
     - `tests/lib/cardPricing.test.ts`: covers `isSale=true` (sale lower), `isSale=false` (sale equal/higher/null), discount percentage rounding, integer/zero-price guards.
     - `tests/components/baseCard.test.tsx`: renders `Link` by default; renders `<a target=_blank rel=noopener>` when target provided; falls back to icon when no image.
     - `tests/components/productCard.test.tsx`: existing tests updated; no SKU on card; sale state shows discount pill via `PriceDisplay`.
     - `tests/components/productFamilyCard.test.tsx`: same updates.
   - **Quality Gates:** bun run f -> bun check -> bun test -> bun run build

3. **[ ] Phase 3: Homepage cleanup -- page.tsx, skeletons, trust copy, parallelization**
   - **Objective:** `page.tsx` renders an honest, ordered homepage. All section skeletons compile and visually match. `TrustBadges` claims match policy. Hot Deals fetcher parallelized. `CategoryShowcaseDynamic` no longer over-renders.
   - **Files / Functions:**
     - **`src/app/page.tsx`:** new render order:
       1. `<HeroBanner />` (static, no error boundary)
       2. `<TrustBadges />` (static, no error boundary)
       3. `<Suspense fallback={<PopularCategoriesSkeleton />}><PopularCategories /></Suspense>` wrapped in `<ErrorBoundary>`
       4. `<Suspense fallback={<CustomerFavoritesSkeleton />}><CustomerFavoritesServer /></Suspense>` wrapped in `<ErrorBoundary>`
       5. `<PreorderStrip />` (new, see below)
       6. `<Suspense fallback={<HotDealsSkeleton />}><HotDealsServer /></Suspense>` wrapped in `<ErrorBoundary>`
       7. `<CategoryShowcaseDynamic />` wrapped in `<ErrorBoundary>` (its inner Suspense stays)
       8. `<SustainabilitySection />` (static, no error boundary)
       Drop `<TrustBanner />` from the page -- it duplicates `TrustBadges` and `SustainabilitySection`.
     - **Create `src/components/home/preorderStrip.tsx`:** server component. Honest copy reflecting the business plan's preorder flow: "Don't see what you want? We import. 7-10 days, 5%-10% deposit, you choose." CTA: "Request an import" -> link to `/trade-in` for now (or a future `/preorder` route -- if that does not exist, link to `/about` with anchor `#how-it-works` and add a note in `debt.md` to build the dedicated page).
     - **Delete `src/components/home/trustBanner.tsx`** and its references.
     - **`src/components/home/trustBadges.tsx`:** rewrite copy to match `business-plan.md` Section 7. "7-Day Returns" -> "7-Day Returns (2.5% restocking)". "Free Delivery" -> "Free Nairobi Pickup". Convert from client to server; wrap motion in `<MotionFadeIn>`. Drop the standalone "Excellent on Trustpilot" placeholder until we actually have Trustpilot.
     - **`src/components/home/sustainabilitySection.tsx`:** convert outer wrapper to server; keep `AnimatedCounter` as the only client child. Replace the three rotating gradient orbs with a single subtle radial-gradient background (one element). Keep the `1000+ Devices Saved` literal but mark with a `TODO: source from DB` comment **or** read from a `getDevicesSold()` count -- pick one.
     - **`src/components/home/categoryShowcaseWrapper.tsx`:** convert to use `<MotionFadeIn as='section'>` instead of bespoke `motion.section`. Drop the unused `ViewAllArrow` export.
     - **`src/components/home/customerFavorites.tsx`:**
       - Resolve the parent/child motion conflict: parent uses `whileInView`, children use `initial='hidden' animate='visible'`. Switch children to `whileInView` too OR drop the parent fade and only stagger children.
       - **Decision sub-D7 (my pick: drop parent, keep children stagger).** Tabs that show 0-1 items are misleading: cap visible tabs to those with >=3 families; otherwise show only "All". Or fetch per-tab on click. **Sub-D8 (my pick: cap tabs to >=3 items).** -- if you disagree, say so before Phase 3.
     - **`src/components/home/categoryShowcaseDynamic.tsx`:** cap to a top 4 categories by hand-picked priority list (smartphones, laptops, audio, wearables). Currently renders ~7 horizontal-scroll sections; this is fatigue-inducing. Move the priority list to `src/data/homepageCategoryOrder.ts`.
     - **`src/components/home/categoryShowcase.tsx`:** already uses `Promise.all` for the two queries. Verify nothing changed; no edits expected.
     - **`src/lib/data/listings.ts` -> `fetchPromotionListings()`:** parallelize. Currently runs `saleListings` -> `promotions` -> `promoListings` -> `productListings` sequentially. Step 1 and step 2 have no dependency; run them via `Promise.all`. Steps 3 and 4 both depend on step 2's output but not on each other; run them via `Promise.all`. Net: 2 round-trips instead of 4.
     - **Polish all four section skeletons** (verified on disk; previous "broken JSX" claim was a tool rendering artifact, not a real bug -- correction logged):
       - `src/components/home/popularCategoriesSkeleton.tsx`
       - `src/components/home/customerFavoritesSkeleton.tsx`
       - `src/components/home/hotDealsSkeleton.tsx`
       - `src/components/home/categoryShowcaseSkeleton.tsx`
       Add `role='status' aria-label='Loading'` on every root element (currently missing).
       `customerFavoritesSkeleton` MUST render the tab strip placeholder so layout shift is minimal.
       `hotDealsSkeleton` MUST mirror the left-rail layout of the live `HotDeals` (icon + title + countdown placeholder + CTA), not a generic 400px box. Replace `bg-pedie-border/20` placeholders -- they vanish in light mode.
       Match item counts to the live components (PopularCategories: 7 circles; Favorites: 4 cards in horizontal scroll; HotDeals: 5 cards; CategoryShowcase: 4 cards). Per the existing rule: section wrapper does NOT pulse; composed card skeletons do.
     - **`src/components/home/heroBanner.tsx`:**
       - Move the JSON read out: `heroBanner` becomes a server component reading from `src/data/hero.json`, passing slides as props to a new `heroBannerClient` (the current motion logic).
       - Increase desktop height: `h-[220px] md:h-[420px] lg:h-[480px]` (current `220/280` is too short).
       - Drop `priority={safeIndex === 0}` and add `priority` to all slides if total slides <= 5; otherwise keep the index-zero rule but also `preload` the next slide.
       - Drop the `export { heroSlides as SLIDES }` re-export from a client component.
     - **`src/components/home/hotDeals.tsx`:**
       - **D6 dependent.** If the user picks A: drive countdown from `MIN(active promotion ends_at)` passed in as a prop from `hotDealsServer.tsx`. Hide the panel entirely if no active promotion expires within 48h. If user picks B/C, leave countdown alone but fix the colour bug below regardless.
       - **Colour bug:** the left panel uses `text-white` on `bg-pedie-sunken` which is near-white in light mode. Switch to `text-pedie-text` and dark/gradient surface.
       - Drop the duplicate "See all" header link OR drop the giant "Shop all Deals" button. Pick the button (more affordant).
       - Wrap the promotional surrounding section in `<ErrorBoundary>` at `page.tsx` level (already done); section itself does not need its own.
   - **Tests:**
     - `tests/components/home/page.test.tsx`: render order, no `TrustBanner` import, `<PreorderStrip />` present.
     - `tests/components/home/trustBadges.test.tsx`: assert exact copy strings ("7-Day Returns (2.5% restocking)", "Free Nairobi Pickup", etc.).
     - `tests/components/home/preorderStrip.test.tsx`: smoke + accessible link.
     - `tests/components/home/skeletons.test.tsx`: each of the four section skeletons renders with `role='status'`, has the expected card count, and parses as valid JSX (the original "broken" bug).
     - `tests/lib/data/listings.test.ts` if not already covered: assert `fetchPromotionListings` issues a parallel `Promise.all` for steps 3+4 (mock spies on supabase).
     - `tests/components/home/heroBanner.test.tsx`: server wrapper passes slides as prop; client child renders without reading `hero.json`.
     - **D6-A only:** `tests/components/home/hotDeals.test.tsx`: countdown driven by prop, hidden when prop is `null`.
   - **Quality Gates:** bun run f -> bun check -> bun test -> bun run build

4. **[ ] Phase 4: Conventions -- AGENTS.md update, docs cleanup**
   - **Objective:** Project conventions written down so the drift this plan repaired does not recur. Docs describe current behaviour, not historical phases.
   - **Files / Functions:**
     - **`AGENTS.md`:** append the new sections covered in this plan (imports, components, data, copy, preorder, skeletons, docs). See "AGENTS.md additions" block at the end of this plan file for the verbatim text.
     - **`docs/DESIGN.md`:**
       - Update the "Path Aliases" table -- remove `@helpers`, `@utils/*`. Add `@lib/pricing`, `@lib/format`, `@lib/products`, `@lib/slug`, `@lib/auth`.
       - Update the "Static Data (JSON)" section: `src/data/hero.json` (matches reality post-Phase 1).
       - "Component Patterns -> Product Card" section: replace "Phase 6c" wording with current rules; remove phase number references.
     - **`docs/product-architecture.md`:**
       - Strip "Phase 6c" wording the same way.
       - Confirm CSP section matches the rewritten `proxy.ts` from Phase 1.
     - **`debt.md`:** strike the three entries we absorbed (proxy default-src, proxy/docs CSP mismatch, audit.ts cast). No other edits.
     - **Delete `docs/nextjs-setup.md`** if it just duplicates Next.js's own quickstart (verify content first; if it carries unique project-specific bootstrap notes, fold those into `AGENTS.md` and then delete).
   - **Tests:** No code tests. Verify by running `bun check` (must succeed), `grep -r "@helpers\|@utils/" src/` (must return zero results), `grep -r "Phase 6c\|Phase 6c" docs/` (zero results).
   - **Quality Gates:** bun check -> bun test -> bun run build

---

### Followups (NOT in this plan, log to debt.md or a future plan)

- D3 Option A: add `image_url` column to `categories` and migrate `categoryImages.ts` into the DB. Requires migration + admin form.
- Build a dedicated `/preorder` page with the import flow (deposit calculator, timeline, FAQ).
- Source `1000+ Devices Saved` from a real query.
- Newsletter section -- `NewsletterSignup` exists but is unused. Decide: ship on homepage, on footer only, or delete the file.
- Social proof: founder photo + reviews carousel + "Featured in" strip.
- Mass review of `<ErrorBoundary>` placement across other pages.

---

### AGENTS.md additions (verbatim, to be appended in Phase 4)

````md
## project.imports

```yaml
sharedTree: src/lib/ # single tree for shared code
forbidden:
  - re-exporting the same symbol from multiple barrels
  - splitting one concern (currency, formatting, auth) across two folders
  - importing from @helpers/* or @utils/* (deprecated; deleted)
staticData: src/data/ # editor-owned JSON and constants
serverFetchers: src/lib/data/ # Supabase queries only, no JSON
```

## project.components

```yaml
defaultRendering: server
clientWhen:
  - browser-only state (useState/useReducer)
  - effects (useEffect)
  - browser APIs (window, navigator, etc.)
animationPattern: |
  Wrap motion-only animations in <MotionFadeIn> (a thin client child).
  Do NOT mark whole sections client just to fade them in.
errorBoundaries: |
  Only wrap data-fetching/streamed sections in <ErrorBoundary>.
  Static sections (hero, trust strip, sustainability) do NOT need one.
suspense: |
  Only wrap actual async server components or Suspense-aware data sections.
cards: |
  All product/listing cards extend <BaseCard>.
  Pricing logic lives in @lib/pricing/getCardPricing(), never duplicated per card.
```

## project.data

```yaml
contentInDb: |
  Editor-owned content (category images, hero slides, testimonials)
  belongs in the database OR in src/data/, never as a hardcoded TS map
  inside a component file.
parallelize: |
  Multiple independent Supabase calls in a single function MUST run via
  Promise.all. Sequential awaits are a bug unless step N depends on step N-1.
```

## project.copy

```yaml
honesty: |
  Trust badges and homepage claims must match the live policy in
  docs/business/business-plan.md (warranty months, return fees, delivery
  costs). Do not promise what Section 7 contradicts.
preorder: |
  Any homepage that lists products MUST surface the preorder/import
  option somewhere in the page flow (not buried in the footer).
```

## project.skeletons

```yaml
mustCompile: true # broken JSX in skeletons is a real bug
visualParity: |
  Skeletons must match their target component's layout: same grid,
  same aspect ratios, same min-heights, same item count.
pulseRule: |
  Card-level skeletons apply animate-pulse on their root.
  Section-level skeletons (in src/components/home/) do NOT apply
  animate-pulse on their wrapper -- composed cards already pulse.
accessibility: role='status' + aria-label='Loading' on root.
```

## project.docs

```yaml
describeCurrent: |
  Documentation describes current behaviour, not its history.
  Do not reference phase numbers (e.g., "Phase 6c"). When behaviour
  changes, update the doc; do not annotate the change inline.
cspSync: |
  docs/product-architecture.md CSP section and src/proxy.ts must
  stay in sync. Any PR touching either MUST verify the other.
```
````
