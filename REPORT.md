# Pedie Marketplace System Upgrade Report

This report documents the architectural, data-layer, and frontend modifications applied to the pedie.tech workspace.

---

## 17. Phase 4.1: Card Primitive Evolution

We have successfully executed the "Card Track" refactor, decomposing the monolithic `BaseCard` into a clean two-layer primitive system and eliminating `primary`-color hover leaks from card components.

### Summary of Actions Taken

1. **Extracted Neutral Shell (`src/components/ui/cardShell.tsx`)**:
   - Extracted `CardShell` from `baseCard.tsx` into its own dedicated file at [cardShell.tsx](file:///workspaces/pedie/src/components/ui/cardShell.tsx).
   - Made the shell layout-agnostic by removing the hardcoded `flex flex-col` from `baseClassName`, allowing consumers to control layout via `className`.
   - Purged the primary-color hover leak: replaced `hover:border-primary/30 hover:shadow-primary/5` with neutral tokens `hover:border-border hover:shadow-2xl`.

2. **Created Opinionated `ProductCard` (`src/components/ui/productCard.tsx`)**:
   - Created [productCard.tsx](file:///workspaces/pedie/src/components/ui/productCard.tsx) which composes `CardShell` with `className="flex flex-col h-full"` to preserve the portrait product-card behavior.
   - Renamed `BaseCard` to `ProductCard` and `BaseCardProps` to `ProductCardProps`.
   - Purged the second primary-color hover leak: changed the title `<h3>` class from `group-hover:text-primary` to `group-hover:text-ink-muted`.

3. **Deleted `src/components/ui/baseCard.tsx`**:
   - The legacy monolithic file was fully deleted. All imports now resolve to the correct new modules.

4. **Updated Portrait Consumer (`src/components/catalog/catalogCard.tsx`)**:
   - Updated import and JSX tag from `BaseCard` to `ProductCard`. Zero behavior change — the component continues to render correctly as before.

5. **Rebuilt Bento Utility Cards (`src/app/(account)/account/page.tsx`)**:
   - Recent Orders cards: migrated from `BaseCard` to `ProductCard` (correct portrait product card shape).
   - Sustainability Impact card: rebuilt as a `CardShell` composition with direct children — the large stat number and description text render without the forced `aspect-square` image well.
   - Shipping Address card: rebuilt as `CardShell` with an inline icon header row and a bottom-anchored action button zone.
   - Trade-In and Book a Repair cards: rebuilt as `CardShell` compositions, eliminating the wasted square image zone and rendering icon + title + description + CTA in a compact `p-6` layout.

6. **Rebuilt Cart Widget (`src/components/account/dashboardClient.tsx`)**:
   - `DashboardCartCard` rebuilt as a `CardShell` composition. The cart icon now sits in a compact inline header row at `h-10 w-10` rather than inside an `aspect-square` image well.

7. **Updated Indirect `CardShell` Consumers**:
   - Updated imports in [assetCard.tsx](file:///workspaces/pedie/src/components/admin/media/assetCard.tsx) and [promiseCard.tsx](file:///workspaces/pedie/src/components/catalog/promiseCard.tsx) from `@components/ui/baseCard` to their respective new module paths.

### Verification Results

- `bun check` passed with zero lint or type errors after deletion of `baseCard.tsx`.
- `bun run build` completed successfully: all 54 pages generated, Turbopack compiled in 44s.

---

## 18. Phase 4.1.1: ListTile & DRY Fixes

We have successfully executed Mini-Plan 4.1.1, introducing the `<ListTile>` and `<DashboardActionCard>` primitives, cleaning up repetitive flexbox layouts on the user dashboard, and purging secondary color leaks.

### Summary of Actions Taken

1. **Created `<ListTile>` Primitive (`src/components/ui/listTile.tsx`)**:
   - Built and exported `ListTile` using the exact typescript interface props: `href`, `leading`, `title`, `subtitle`, `trailing`, `className`, `alignItems`, and `interactive`.
   - Utilized `<Link>` when `href` is supplied, and added hover backgrounds (`hover:bg-surface-variant/50`) when marked `interactive`.

2. **Created `<DashboardActionCard>` Primitive (`src/components/account/dashboardActionCard.tsx`)**:
   - Built and exported `DashboardActionCard` using the exact props: `icon`, `iconContainerClass`, `title`, `children`, `action`, and `className`.
   - Composed `CardShell` with a flexible vertical layout (`flex flex-col p-6 justify-between h-full min-h-[160px]`).

3. **Refactored Account Dashboard (`src/app/(account)/account/page.tsx`)**:
   - Wrapped the recent orders mapping in a single master `<CardShell className="p-6 flex flex-col gap-4">`.
   - Rendered each order as a `<ListTile>` component, passing the optimized order product thumbnail as `leading` (using Next.js `<Image />`), order ID as `title`, KES total price as `subtitle`, and the order status badge as `trailing`.
   - Refactored Shipping Address, Trade-In, and Book a Repair cards to consume the new `<DashboardActionCard>` component.

4. **Refactored Cart Widget (`src/components/account/dashboardClient.tsx`)**:
   - Refactored `DashboardCartCard` to consume `<DashboardActionCard>`, passing items count to `children` and the Checkout/Shop buttons to the `action` prop.

5. **Aesthetic Purge (`src/components/home/pediePromise.tsx`)**:
   - Refactored the guarantees list (Save 40%, Warranty, Inspection) to use `<ListTile>`.
   - Removed all `bg-primary/10 text-primary` and `hover:border-primary/30` color leaks, replacing them with monochromes (`bg-surface-variant text-ink` and neutral borders).

### Verification Results

- Verified type safety and compilation via `bun check`.
- Verified successful production build using `bun run build`.

---

## 19. Phase 4.1.2: Dashboard DOM Restructure

We have successfully executed Mini-Plan 4.1.2, restyling the user dashboard layout in accordance with the Stitch mockups.

### Summary of Actions Taken

1. **Title Fatigue Purge**:
   - Completely removed floating/external `<h2>` tags sits above Recent Orders, Bag, Impact, Shipping, and Actions on the user dashboard.

2. **Recent Orders Layout Restructuring**:
   - Injected a new internal header row at the top of the Recent Orders card shell featuring a clean title and a persistent "View All &rarr;" button.
   - Removed the redundant floating "View All Orders" button from the bottom of the column.
   - Implemented dynamic grid logic: constrained the mapped list to 4 orders maximum, displaying single orders inside a `max-w-md` container to prevent wide stretching, and displaying multiple orders inside a responsive 2-column grid.

3. **Impact and Shipping Card Adjustments**:
   - Ensured the Impact card remains header-free, focusing exclusively on the large centered stat.
   - Confirmed the Shipping card's internal header is properly aligned at the top of the `CardShell`.

4. **Minor Fix: Constrained Recent Orders Grid**:
   - Constrained the Recent Orders grid to a maximum of 2 items to preserve UI whitespace and premium aesthetics.

### Verification Results

- Verified type safety and compilation via `bun check`.
- Verified successful production build using `bun run build`.

---

## 20. Phase 4.1.4a: Fat DB Checkout & Type Alignment

We have successfully executed Phase 4.1.4a, migrating the checkout transaction execution path, pricing calculations, snapshots, and rollback logic entirely to PostgreSQL database functions (RPCs).

### Summary of Actions Taken

1. **Pre-Migration Audit**:
   - Audited the database schemas for `orders` and `order_items` tables, as well as RLS policies. No blockers were identified.
   - Enforced strict user authorization within the RPC by verifying that `auth.uid()` matches the `user_id` inside the payload.

2. **Database Migration (`supabase/migrations/20260605132910_fat_db_checkout_and_snapshots.sql`)**:
   - Added `listing_snapshot JSONB` and `savings_kes NUMERIC NOT NULL DEFAULT 0` columns to `public.order_items`.
   - Created `public.calculate_deposit_kes(price_kes numeric)` to handle preorder deposit calculations directly in SQL (5% for items < KES 70k, 10% for items >= KES 70k).
   - Created `public.process_checkout_transaction(payload jsonb)` to process order creation atomically. The function checks active listings, computes subtotal/totals/deposit/balance due, inserts the `orders` row, snapshots each listing in-memory (including its product name) to `listing_snapshot`, and inserts the records into `order_items` with computed savings. Postgres handles rollback automatically if any step fails.
   - Created `public.get_user_lifetime_impact(user_uid uuid)` to compute `devices_refurbished` (quantity sum) and `total_saved_kes` (savings_kes sum) for non-cancelled and non-refunded orders.

3. **Type Regeneration**:
   - Regenerated database types using the Supabase CLI to update `types/database.ts`, introducing the new RPC signatures and columns.

4. **Next.js Refactor & Type Alignment (`src/lib/data/orders.ts`)**:
   - Replaced client-side listing mapping, calculations, and manual rollbacks in `createOrder` with a single Supabase RPC call to `process_checkout_transaction`.
   - Utilized `createClient` from `@lib/supabase/server` to propagate the user session token so that `auth.uid()` resolves correctly inside Postgres.
   - Kept the signature and return types of `createOrder` fully aligned with the rest of the application.

### Verification Results

- Running `bun check` completed successfully with zero lint or typecheck errors.

---

## 21. Phase 4.1.4b: Zero-State & Dual-Impact UI

We have successfully executed Phase 4.1.4b, patching the lifetime impact database calculations, implementing the Zero-State Architecture for new users, refactoring the veteran Dashboard UI, and optimizing viewport ergonomics.

### Summary of Actions Taken

1. **RPC Patch (`supabase/migrations/20260605135617_patch_lifetime_impact_condition.sql`)**:
   - Patched `public.get_user_lifetime_impact(user_uid uuid)` to only sum `devices_refurbished` for items whose snapshot condition is NOT 'new' (using `COALESCE(listing_snapshot->>'condition', '') <> 'new'`), while continuing to sum all valid savings under `total_saved_kes`.
   - Pushed the migration to the Supabase database instance and regenerated TypeScript types in [database.ts](file:///workspaces/pedie/types/database.ts).

2. **Frontend RPC Consumption (`src/app/(account)/account/page.tsx`)**:
   - Completely removed the client-side `orders.reduce()` mapping from [page.tsx](<file:///workspaces/pedie/src/app/(account)/account/page.tsx>).
   - Integrated the `get_user_lifetime_impact` RPC call in parallel within `Promise.all` alongside profile and order fetches, adhering to performance guidelines.
   - Safely extracted `devices_refurbished` and `total_saved_kes` from the RPC response.

3. **Zero-State Architecture**:
   - Implemented a strict conditional layout based on `orders.length === 0` in [page.tsx](<file:///workspaces/pedie/src/app/(account)/account/page.tsx>).
   - For new users (0 orders), the layout renders a single row containing only the `DashboardCartCard` (Shopping Bag), Trade-In `DashboardActionCard`, and Repairs `DashboardActionCard`. Empty lists, saves cards, and shipping modules are omitted entirely.

4. **Saves Card Desktop UI Refactor (Veteran Layout)**:
   - Hid the card from mobile viewports using `hidden md:flex`.
   - Redesigned the veteran `<CardShell>`:
     - **Header**: Added a circular squircle (`bg-primary/10 text-primary h-16 w-16 rounded-full flex items-center justify-center`) containing a `TbLeaf` icon, and the title `<h3>Sustainability Impact</h3>`.
     - **Body**: Added a 2-column grid (`grid grid-cols-2 gap-3 w-full`).
       - **Left Pill**: Renders `REFURBISHED` label in `text-xs text-ink-muted uppercase` and the `devices_refurbished` count in `text-3xl font-black text-ink`.
       - **Right Pill**: Renders `SAVED` label in `text-xs text-ink-muted uppercase` and the `total_saved_kes` currency in `text-3xl font-black text-primary` to satisfy the "Green Rule".

5. **Ergonomic Action Grid**:
   - Restructured the Trade-In and Repairs cards wrapper classes to `grid grid-cols-2 md:grid-cols-1 gap-4 h-full` to place them side-by-side on mobile viewports.
   - Renamed all comments and instances of "Cart" (excluding pathnames/imports) to "Bag" for consistent rebranding.

### Verification Results

- Running `bun check` completed successfully with no compilation or styling errors.
- Running `bun run build` completed successfully, compiling all 54 pages.

---

## 22. Phase 4.1.4c: Polymorphic ProfileStatCard Primitive

We have successfully executed Phase 4.1.4c, implementing a highly decoupled, reusable `ProfileStatCard` primitive and integrating it into both desktop and mobile layouts.

### Summary of Actions Taken

1. **Created `ProfileStatCard` Primitive (`src/components/ui/profileStatCard.tsx`)**:
   - Created [profileStatCard.tsx](file:///workspaces/pedie/src/components/ui/profileStatCard.tsx) with a strict TypeScript interface `ProfileStatCardProps`.
   - Enforced "Dumb UI" styling constraints (relying purely on component arguments and styling override classes).
   - Implemented a flexible layout utilizing `<CardShell className="flex flex-col p-6 gap-6 items-center justify-between h-full">`, a centered header column, and a 2-column stats grid for left and right stat pills.
   - Allowed custom value classes (e.g. `valueClass` string parameter) to fulfill styling requirements.

2. **Refactored Desktop Saves Card (`src/app/(account)/account/page.tsx` - Veteran Layout)**:
   - Replaced the inline card markup with `<ProfileStatCard>` inside the desktop-only wrapper (`hidden md:flex md:col-span-1 flex-col gap-4`).
   - Configured the leaf icon as `anchor`, `leftStat` for refurbished count, and `rightStat` with value class `text-primary` (satisfying the "Green Rule").

3. **Implemented Mobile Profile Card (`src/app/(account)/account/page.tsx` - Grid Container)**:
   - Placed a new wrapper strictly for mobile viewports (`flex flex-col md:hidden w-full mb-4`) directly below the Hero Banner.
   - Rendered `<ProfileStatCard>` inside it, using the user's `<Identicon>` inside a circular border container as the `anchor`, user's name as `title`, member since string as `subtitle`, role badge as `badge`, and exact same stats payload as the desktop card.

4. **Minor Fixes**:
   - Centralized name formatting to `src/lib/utils/user.ts`, resolving inline stitching logic.
   - Resolved invisible badge rendering on light surfaces by introducing context-based theme styles to `getRoleBadge()`.
   - Clustered `ProfileStatCard` vertical spacing by changing the layout class from `justify-between` to `justify-center`.

### Verification Results

- Running `bun check` completed successfully with no compilation or styling errors.
- Running `bun run build` completed successfully, compiling all 54 pages.

---

## 23. Phase 4.1.4c Extension: Unified Name Sourcing & Utility Refactoring

We have successfully executed the name formatting clean-up, refactoring all codebase locations that performed inline user name stitching to consume the unified `formatUserName` utility.

### Summary of Actions Taken

1. **Refactored Admin Customers Columns**:
   - Modified [columns.tsx](<file:///workspaces/pedie/src/app/(admin)/admin/customers/columns.tsx>) to replace manual concatenation with `formatUserName`.

2. **Refactored Admin Orders Columns**:
   - Modified [columns.tsx](<file:///workspaces/pedie/src/app/(admin)/admin/orders/columns.tsx>) to replace inline array filtering and stitching with `formatUserName` using a dash fallback.

3. **Refactored Admin Reviews Columns**:
   - Modified [columns.tsx](<file:///workspaces/pedie/src/app/(admin)/admin/reviews/columns.tsx>) to replace manual name stitching with `formatUserName`.

4. **Refactored Recent Orders Component**:
   - Modified [recentOrders.tsx](file:///workspaces/pedie/src/components/admin/recentOrders.tsx) to replace array mapping with `formatUserName` using 'Unknown' fallback.

5. **Refactored AuthProvider Profile Synthesizer**:
   - Refactored [authProvider.tsx](file:///workspaces/pedie/src/components/auth/authProvider.tsx) to use `formatUserName` when synthesizing profile names, falling back to null if no name is resolved.

6. **Refactored Admin Detail Pages**:
   - Updated [page.tsx](<file:///workspaces/pedie/src/app/(admin)/admin/orders/%5Bid%5D/page.tsx>) and [page.tsx](<file:///workspaces/pedie/src/app/(admin)/admin/customers/%5Bid%5D/page.tsx>) to consume `formatUserName`. Enforced type safety by explicitly casting dynamic customer fields to `string | null`.

7. **Refactored API Route Operations**:
   - Updated order creation API route [route.ts](file:///workspaces/pedie/src/app/api/orders/route.ts) to extract and format user metadata names.
   - Updated callback/capture payment routes [route.ts](file:///workspaces/pedie/src/app/api/payments/mpesa/callback/route.ts) and [route.ts](file:///workspaces/pedie/src/app/api/payments/paypal/capture/route.ts) to format notifications.

### Verification Results

- Verified type safety and clean syntax using `bun check` (which runs ESLint and `tsgo --noEmit`).
- Verified build readiness using `bun run build` to output all pages correctly.

---

## 24. Phase 4.1.4d: Inventory Locking & Concurrent Oversell Prevention

We have successfully resolved concurrent oversell vulnerabilities during checkout by introducing database-level inventory locks, validations, and auto-decrements directly within the `process_checkout_transaction` RPC.

### Summary of Actions Taken

1. **Applied Row-Level Locking (FOR UPDATE)**:
   - Modified [20260605132910_fat_db_checkout_and_snapshots.sql](file:///workspaces/pedie/supabase/migrations/20260605132910_fat_db_checkout_and_snapshots.sql) and created [20260605164220_update_process_checkout_inventory.sql](file:///workspaces/pedie/supabase/migrations/20260605164220_update_process_checkout_inventory.sql) to add a `FOR UPDATE` clause when selecting from `public.listings` in the checkout verification loop, locking the matched row until transaction commit/rollback.

2. **Added Inventory Validation**:
   - Added validation check to ensure the available listing quantity meets or exceeds the requested order quantity, raising an exception if stock is insufficient.

3. **Implemented Automatic Stock Decrement**:
   - Added logic to decrement the listing's stock quantity by the ordered amount after inserting order items.
   - Automatically transition the listing's status to 'sold' when its quantity drops to 0 or below.

4. **Regenerated Types & Verified**:
   - Pushed the migration to the database using `bunx supabase db push` and regenerated the schema types in [database.ts](file:///workspaces/pedie/types/database.ts).
   - Validated compilation via `bun check` and verified the build using `bun run build`.

---

## 25. Phase 4.1.4e: CDN URL Configuration Validation & Optimization

We have successfully resolved potential runtime TypeError crashes in asset utility operations by introducing static hostname initialization and format validation for the `CDN_URL` configuration.

### Summary of Actions Taken

1. **CDN URL Configuration Validation**:
   - Modified [asset.ts](file:///workspaces/pedie/src/lib/utils/asset.ts) to validate that `CDN_URL` is defined and starts with a valid protocol scheme at module load time.

2. **Hostname Extraction Optimization**:
   - Extracted and initialized `CDN_HOSTNAME` statically once at module initialization using `new URL(CDN_URL).hostname`.
   - Refactored `isExternalAssetUrl` and `resolveItemImages` to use the static `CDN_HOSTNAME` constant instead of executing expensive `new URL(CDN_URL)` constructors repeatedly on every asset resolution call.

3. **Validation & Verification**:
   - Confirmed type safety via `bun check`.
   - Confirmed production compilation via `bun run build`.

---

## 26. Phase 4.1.4f: Single-Transaction Checkout Optimization & RPC Error Handling

We have successfully resolved CodeRabbit's feedback on potential checkout race conditions and silent RPC error handling.

### Summary of Actions Taken

1. **Captured and Logged RPC Errors**:
   - Modified [page.tsx](<file:///workspaces/pedie/src/app/(account)/account/page.tsx>) to capture `impactError` during the user profile/order/impact parallel fetch, ensuring any failed execution gets cleanly logged to console error instead of failing silently.

2. **Refactored Checkout Transaction to Use Temporary Tables**:
   - Created migration file [20260605171516_refactor_checkout_temp_table.sql](file:///workspaces/pedie/supabase/migrations/20260605171516_refactor_checkout_temp_table.sql) and updated the historical files to refactor the `process_checkout_transaction` RPC.
   - Replaced the vulnerable double-read loop pattern with a private temporary table `temp_checkout_items ON COMMIT DROP`.
   - The validation phase now locks the listing row via `FOR UPDATE`, checks active status and stock quantity, calculates totals, and persists the computed snapshot/saving metadata into the temp table inside a single secure pass.
   - The insertion phase loops over the temp table records, inserting into `order_items` and updating the inventory quantity/status without releasing or duplicating listing row locks.

3. **Validation & Verification**:
   - Pushed the migration using `bunx supabase db push` and updated database types.
   - Confirmed type safety via `bun check`.
   - Confirmed production compilation via `bun run build`.

---

## 27. Phase 4.1.5: Modular Decoupling & Mobile Zero-State Layout

We have successfully executed Phase 4.1.5, decoupling the monolithic `page.tsx` on the user account route into dedicated Server Components and preserving the exact Zero-State layout column logic.

### Summary of Actions Taken

1. **Created Extracted Account Components**:
   - Renders the Hero Banner background, user avatar, username, and role badge: [dashboardHero.tsx](file:///workspaces/pedie/src/components/account/dashboardHero.tsx).
   - Handles the mobile-only ProfileStatCard layout: [dashboardMobileProfile.tsx](file:///workspaces/pedie/src/components/account/dashboardMobileProfile.tsx).
   - Displays the recent orders history card using thumbnail logic and list tiles: [dashboardRecentOrders.tsx](file:///workspaces/pedie/src/components/account/dashboardRecentOrders.tsx).
   - Renders the desktop Leaf icon and sustainability stats card: [dashboardImpactCard.tsx](file:///workspaces/pedie/src/components/account/dashboardImpactCard.tsx).
   - Evaluates, formats, and displays defaults for address profiles: [dashboardShippingAddress.tsx](file:///workspaces/pedie/src/components/account/dashboardShippingAddress.tsx).
   - Contains Trade-In and Repairs cards with layout configurations: [dashboardActionsGrid.tsx](file:///workspaces/pedie/src/components/account/dashboardActionsGrid.tsx).

2. **Refactored `page.tsx` as a Pure Orchestrator**:
   - Stripped all UI rendering, date formatting, and address parsing logic from [page.tsx](<file:///workspaces/pedie/src/app/(account)/account/page.tsx>).
   - Maintained parallelized async calls (`Promise.all`) to load profile, orders, and sustainability data.
   - Refactored the return statement to delegate layout structure to the 6 new components.
   - Preserved Zero-State layout purity (`orders.length === 0`) by passing `col-span-2 md:col-span-2` to `DashboardActionsGrid` so that the cards remain side-by-side on mobile viewports.

3. **Validation & Verification**:
   - Confirmed type safety via `bun check`.
   - Confirmed production compilation via `bun run build`.

---

## 28. Phase 4.1.5a: Checkout RPC Concurrency Hardening & Security Defences

We have successfully executed the database checkout security and concurrency hardening phase, addressing all CodeRabbit findings on row locks, duplicate SKU validation bypasses, and security paths.

### Summary of Actions Taken

1. **Hardened SECURITY DEFINER search_path**:
   - Updated the `process_checkout_transaction` RPC inside [20260605204523_harden_checkout_transaction_locking_and_security.sql](file:///workspaces/pedie/supabase/migrations/20260605204523_harden_checkout_transaction_locking_and_security.sql) to explicitly set the schema path using `SET search_path = public`, preventing potential schema search path hijacking.

2. **Aggregated Duplicate Cart SKUs**:
   - Modified the validation loop in the RPC function to aggregate input items by SKU using `SUM(quantity) GROUP BY listing_sku` before validating stock levels, resolving the duplicate SKU validation bypass vulnerability that previously could result in overselling.

3. **Optimized Row-Lock Targeting (FOR UPDATE OF l)**:
   - Constrained the query row lock to target only the `public.listings` table (`FOR UPDATE OF l`). This prevents PostgreSQL from locking matching rows in the master catalog `public.products` table, maximizing read concurrency and preventing deadlocks.

4. **Validation & Verification**:
   - Pushed the migration to the remote database using `bunx supabase db push` and regenerated database types in [database.ts](file:///workspaces/pedie/types/database.ts).
   - Confirmed type safety via `bun check`.
   - Confirmed production compilation via `bun run build`.

---

## 29. DRY Refactoring of Dashboard Components

We have successfully eliminated code duplication between `dashboardHero.tsx` and `dashboardMobileProfile.tsx` by extracting seed derivation, member-since date formatting, and role badge logic into reusable helper utilities and a standalone component.

### Summary of Actions Taken

1. **Reused Shared Utilities (`src/lib/utils/user.ts`)**:
   - Reused the `getUserSeed(profile)` helper function to extract user identifier seeds for identicons.
   - Reused the `formatMemberSince(createdAt)` helper function to uniformize date formatting for Kenyan locale ("en-KE").

2. **Created `<RoleBadge />` Component (`src/components/account/roleBadge.tsx`)**:
   - Created [roleBadge.tsx](file:///workspaces/pedie/src/components/account/roleBadge.tsx) to encapsulate role badge markup and theme variations ('dark' vs 'light').
   - Handles the proper semantic colors matching the design system (`premium` variant for admins, `default` for standard users).

3. **Refactored `DashboardHero` (`src/components/account/dashboardHero.tsx`)**:
   - Replaced duplicate inline member-since parsing and role badge rendering logic with calls to `getUserSeed`, `formatMemberSince`, and the new `<RoleBadge />` component.
   - Removed unused `Badge` import from the file.

4. **Refactored `DashboardMobileProfile` (`src/components/account/dashboardMobileProfile.tsx`)**:
   - Replaced duplicate inline member-since parsing, identicon seed construction, and role badge rendering logic with calls to `getUserSeed`, `formatMemberSince`, and the new `<RoleBadge />` component.
   - Removed unused `Badge` import from the file.

### Verification Results

- Verified formatting across all changed files using `bun run f`.
- Confirmed type safety and lint rules via `bun check`.
- Confirmed production compilation via `bun run build`.

---

## 30. Code Quality Audit and Integration Bug Fixes

We have successfully completed a comprehensive audit and resolved four critical code quality, syntax, and path-routing bugs identified across the documentation, configuration, and frontend page layouts.

### Summary of Actions Taken

1. **Fixed Architecture Documentation Project ID syntax (`docs/ARCHITECTURE.md`)**:
   - Corrected the `bunx supabase gen types` command syntax in [docs/ARCHITECTURE.md](file:///workspaces/pedie/docs/ARCHITECTURE.md#L84) by removing the `$` shell prefix from the project ID string `"opygpszamajcdujoslob"`. This prevents empty shell variable expansion failures.

2. **Fixed CLI script runner prefix (`.devcontainer/devcontainer.json`)**:
   - Prefixed the `bs` initialization command with `bun` in the `postCreateCommand` hook inside [.devcontainer/devcontainer.json](file:///workspaces/pedie/.devcontainer/devcontainer.json#L49), transitioning it to `bun bs --default` to ensure correct runtime script resolution.

3. **Reverted structured JSON-LD data to native server-rendered tags (`src/app/(store)/shop/[slug]/page.tsx`)**:
   - Replaced `<Script>` from `next/script` with native `<script type="application/ld+json">` elements in [page.tsx](<file:///workspaces/pedie/src/app/(store)/shop/[slug]/page.tsx#L70>).
   - This ensures structured metadata is delivered inline within the raw server-rendered HTML for search engine crawlers instead of being deferred client-side. Removed the unused `next/script` import.

4. **Resolved dead redirection path (`src/components/account/dashboardClient.tsx`)**:
   - Updated the checkout redirection button in [dashboardClient.tsx](file:///workspaces/pedie/src/components/account/dashboardClient.tsx#L24) from the non-existent `/account/cart` route to the active e-commerce path `/checkout`.

### Verification Results

- Confirmed formatting across changed files using `bun run f`.
- Verified type safety and linting with `bun check`.
- Verified successful production builds via `bun run build`.

---

## 31. Phase 4.2.1: UI Primitives & Hero Banner Polish

- Extracted HeroShell and HeroPattern primitives. Implemented complex CSS grids/glows on the Dashboard Hero. Slimmed the SpatialUserAnchor into a highly performant glass menu. Resolved mobile double-render bug on the dashboard.
- Fixed ThemeToggle clickable hitbox by extracting a polymorphic menuRow variant. Resolved Hero banner dark-mode semantic washout using dark-base token.

### Summary of Actions Taken

1. **Dead Code Assassination (`src/lib/utils/identicon.ts`)**:
   - Removed the obsolete file `src/lib/utils/identicon.ts` containing the deprecated `getLordBannerGradient` helper.

2. **Scaffolded Shared Hero Primitives (`src/components/ui/`)**:
   - Created [heroShell.tsx](file:///workspaces/pedie/src/components/ui/heroShell.tsx) to provide a reusable container wrapper.
   - Created [heroPattern.tsx](file:///workspaces/pedie/src/components/ui/heroPattern.tsx) to render static background grid layout patterns and radial glow effects.

3. **Upgraded Role Badges (`src/components/account/roleBadge.tsx`)**:
   - Integrated crowns, edit pens, and headset icons (`TbCrown`, `TbEdit`, `TbHeadset` from `react-icons/tb`) into [roleBadge.tsx](file:///workspaces/pedie/src/components/account/roleBadge.tsx) to show distinct iconography per user role.

4. **Refactored Spatial User Anchor (`src/components/account/spatialUserAnchor.tsx`)**:
   - Replaced complex dynamic canvas gradient logic, role overlays, and absolute displacement styling with a clean, performant `w-64` glass list popout menu utilizing `backdrop-blur-xl`.

5. **Polished Dashboard Hero (`src/components/account/dashboardHero.tsx`)**:
   - Refactored [dashboardHero.tsx](file:///workspaces/pedie/src/components/account/dashboardHero.tsx) to compose the new `<HeroShell>` and `<HeroPattern>` primitives.

6. **Resolved Mobile Double-Rendering Bug (`src/app/(account)/account/page.tsx`)**:
   - Wrapped the `<DashboardHero />` element inside [page.tsx](<file:///workspaces/pedie/src/app/(account)/account/page.tsx>) with a responsive `hidden md:block` grid cell class, preventing duplication of avatar details on mobile viewports.

### Verification Results

- Verified formatting across all changed files using `bun run f`.
- Confirmed type safety and lint rules via `bun check`.
- Confirmed production compilation via `bun run build`.

---

## 32. Phase 4.2.2: Cart to Bag

- Executed global nomenclature migration, renaming all Cart files, Zustand stores, icons, and typography to Bag. Patched dead route on mobile dock to trigger Bag Drawer.
