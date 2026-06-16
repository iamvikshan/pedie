# Pedie.tech Administrative Overhaul Roadmap

Last Updated: 2026-06-16 (UTC)

This document establishes the official architectural blueprint, integration specifications, and phased engineering roadmap to overhaul the pedie.tech administrative area. The goal is to retire the current proof-of-concept interface and deliver a high-density, performance-optimized, keyboard-navigable administrative workspace matching Vercel and Linear design standards.

---

## 1. Core Architectural Pillars

To support heavy daily operations without impacting the buyer storefront or degrading general system performance, the administrative panel must adhere to three foundational pillars:

### High-Density, Non-Glassmorphic Aesthetics

Unlike the storefront's fluid, premium consumer-facing layout (defined by Apple-like liquid glass, massive corner radii, and custom motion sequences), the administrative area must prioritize visual density, information hierarchy, and maximum rendering efficiency.

- **Sharp Contours:** Radii are constrained to 8px across all blocks, borders, and controls.
- **Zero Backdrop Computations:** The CSS engine must not calculate blur, saturation, or specular highlight effects within the admin area.
- **Monochrome Premium Scale:** Strict adherence to ink/surface/border variables. Storefront green is restricted entirely to transactional active/status indicators (e.g., 6px dots or primary action lines).
- **Instantaneous Feedback:** Transition durations are forced to 0ms. UI panels, tabs, dropdowns, and overlays must snap into place instantly.

### Absolute CSS Scope Isolation

To ensure admin layout styles and custom global variables do not leak into the consumer-facing frontend, all administrative routes are sandboxed within an `.admin-workspace` CSS wrapper class injected at the top of the admin route group layout.

### Keyboard-First Command Topography

All operational paths, search operations, and bulk actions must be accessible via keyboard shortcuts. Users can execute standard operations, search records, or navigate routes without ever leaving their home row.

---

## 2. Target Data Flow & Domain Blueprints

Our administrative data flow conforms strictly to the schema rules defined in the database architecture, ensuring transactional integrity, real-time sync, and security.

### 2.1 Product Information Management (PIM)

- **Ingestion:** Products are conceptual definitions. Inventory items are managed as `listings` bound to their parent product.
- **Price Calculation (The "Airlock" Exception):** Standard storefront commerce pricing calculations are performed at the database layer (Fat DB architecture). However, the Sourcing/Scraping Pipeline computes initial markups locally on the client. Unverified AI-scraped raw data is held in browser memory as an "Airlock" buffer and only written to Postgres as a `draft` after explicit human triage.
- **Condition Grades & IMEI Tracking:** Listings are assigned condition grades strictly mapping to the database enum `condition_grade`.

### 2.2 Digital Asset Management (DAM)

- **Storage:** Asset uploads bypass local state buffers and transfer directly to Cloudflare R2 / Supabase Storage buckets.
- **Uniqueness:** File hashes are calculated before write commits to identify and block duplicate diagnostic assets.

### 2.3 CRM & Customer Relations

- **Normalized Profiles:** User profiles are maintained inside the `profiles` table. Role modifications are heavily guarded via the database-level trigger `check_role_immutability`.

### 2.4 Logistics & Order Pipeline

- **Decoupled Ledgers:** M-Pesa Daraja and PayPal callbacks are directed to the `transactions` table, decoupled from `orders`.

---

## 3. Sandboxing & 4-Zone Layout Architecture

### 3.1 CSS Sandbox Rules

The parent selector `.admin-workspace` overrides tailwind-derived variables and core elements, disabling standard client-side motion transitions to preserve frame rates, forcing corner radii to sharp administrative scales (`8px` limit), and overriding glassmorphic panel layers with flat, solid premium surfaces (`bg-surface`).

### 3.2 The 4-Zone Workspace Shell

The administrative workspace abandons complex panel-resizing dependencies in favor of a strictly defined, CSS-based grid shell consisting of four distinct zones:

1. **Zone 1: Sidebar:** A CSS-based collapsible navigation panel (snapping from 240px expanded to a 56px icon-only state) housing the Logo matrix and the User Profile anchor at the bottom.
2. **Zone 2: Global Top Header:** A brutally clean, fixed-height (h-14) horizontal bar. It contains the `Cmd+K` global search trigger in the center, and a strictly limited action cluster on the right (the "New" global importer button and the Notification Bell).
3. **Zone 3: Main Workspace Stage:** The primary `overflow-y-auto` viewport. It houses contextual `<Breadcrumbs>` at the absolute top, followed by the main `<AdminTableCard>` (with flush `<DataTable>`) and inline contextual toolbars.
4. **Zone 4: Right-Side Contextual Drawer:** A slide-out panel covering ~35% of the right viewport, triggered exclusively via double-clicking a table row for rapid inline editing and detail review.

---

## 4. Implementation Phased Roadmap

### Phase 1: Architectural Foundation & Layout Sandbox (Phase 6.1)

- **Status:** Completed (Partially Refactored in 6.8)
- **Objective:** Create the Isolated CSS Workspace and establish the administrative shell boundaries.

### Phase 2: Keyboard Navigation & CMDK Palette (Phase 6.2)

- **Status:** Completed
- **Objective:** Deploy a command palette to provide keyboard-driven admin-wide navigation using `cmdk`.

### Phase 3: Database & Data Layer Overhaul (Phase 6.3)

- **Status:** Completed
- **Objective:** Establish highly optimized database views (`vw_admin_products_grid` and `vw_admin_listings_grid`) and clean TypeScript definitions as a high-performance foundation for UI grids.

### Phase 4 & 5: High-Density Canvas Grid Integration [RETIRED]

- **Status:** Retired (Superseded by Phase 6.8)
- **Objective:** Initially integrated `@glideapps/glide-data-grid` for performance. Abandoned due to massive Developer Experience (DX) tax, styling limitations, and inability to easily match the premium Tesla/Linear DOM aesthetic.

### Phase 6.5 - 6.7: Core Grid Refactoring & Sourcing Alignment [PARTIALLY RETIRED]

- **Status:** Completed / Repurposed
- **Objective:** Built the data pipelines, multi-column search fetchers, decoupled hooks (`useGridSearch.ts`), and stateless utilities (`exportToCsv.ts`). The canvas-specific drawing elements from these phases are slated for deletion.

### Phase 6.8: Canvas-to-DOM Rebirth & 4-Zone Shell [COMPLETED]

- **Status:** Completed (2026-06-14)
- **Objective:** Purge Glide dependencies, migrate inventory grids to TanStack Table to enable premium native DOM styling (micro-borders, monochrome active states), and build the strict 4-Zone layout shell.
- **Step-by-Step Tasks:**
  - **Phase 6.8a: The Great Purge**
    1. Delete all 7 canvas-specific layout and formatting files.
    2. Purge canvas-specific type interfaces from `types/ui/admin.ts`.
    3. Remove `@glideapps/glide-data-grid` and `react-resizable-panels` dependencies.
  - **Phase 6.8b (Part 1): The 4-Zone Shell Architecture** 4. Lift user profile fetching to the server layout to eliminate client-side hydration layouts. 5. Rewrite `AdminWorkspaceShell` utilizing the strict 4-Zone compositional architecture (`AdminSidebarLayout`, `AdminHeaderLayout`, `AdminSlideOutDrawer`).
  - **Phase 6.8b (Part 2): Migrating TanStack Table Components** 6. Migrate `columns.tsx` files for Products, Listings, and Customers to `@tanstack/react-table` `ColumnDef` structures, mapping rich DOM cells (Thumbnails, Badges). 7. Refactor Grid Clients (`productsGridClient`, `listingsGridClient`) to compose `DataTable` and standard overlays.
  - **Phase 6.8c: The Brand Reset & Unified Table Layout** 8. **Group 1: The Global Sandbox Reset:** Restore standard CSS transitions (150ms-200ms) for interactive elements (checkboxes, hovers, dropdowns) and reset container corner profiles so brand primitives can inherit native roundness (`rounded-full`, `rounded-2xl`). 9. **Group 2: The Unified Table Card (Products view):** Consolidate title rows, actions rows, and local searches inside an 8px card wrapper (`rounded-lg`) with generous controls padding (`px-6 py-4`). 10. **Group 3: The GlassDock Integration:** Adapt and wire the solid `variant="inverse"` floating bulk action dock to the TanStack row selection state. 11. **Group 4: The Layout Rollout:** Replicate the validated unified layout structure across Listings and Customers clients.
  - **Phase 6.8d: DRY Primitive Refactor** 12. **Strike 1: The Primitive Forges:** Implement the custom row selection hook, the WCAG-compliant default bulk action dock component, and select column helper. 13. **Strike 2: The Core Injection:** Refactor the Products, Listings, and Customers views to consume the new primitives. 14. **Strike 3: Standardizing Remaining Grids:** Roll out the primitives to remaining administrative views and delete legacy wrappers.
  - **Phase 6.8e: Context-Preserving Overlay Architecture**
    - [x] **Strike 1: The Dismissal Unification (DRY):** Eradicate fragmented click-outside and Escape key logic across the app. Create `useClickOutside` and `useDismiss` hooks. Deprecate `usePopupLogic` and update all storefront/admin consumers to use the single unified dismissal path.
    - [x] **Strike 2: URL State & Admin Primitives:** Build the `useAdminOverlay` shallow routing hook. Construct `<AdminFormModal>` (for data mutation) and `<AdminFilterDrawer>` (for complex queries) adhering strictly to the solid "Premium Dark" Admin Workspace aesthetic.
    - [x] **Strike 3: Contextual Injection (Products PoC):** Refactor `ProductForm` to be context-agnostic. Wire `<AdminFormModal>` into `ProductsGridClient` using URL state (`?modal=product-new`, `?modal=product-edit`). Delete the redundant `/products/new` and `/products/[id]` page directories.
  - **Phase 6.8f: Standard-CSS and Sandbox Decommissioning**
    - [x] **Strike 1: Aesthetic Reversion:** Revert the brutalist constraints and restore liquid glass blurs/curves to the overlay primitives.
    - [x] **Strike 2: Sandbox Decommissioning:** Decommission the `.admin-workspace` sandbox and standardize back-office visual styling (curves, transitions) globally.
  - **Phase 6.8g: Inventory Overlays (Listings, Categories, Brands)**
    - [x] **Strike 1: Inventory Overlays:** Migrate Listings, Categories, and Brands CRUD layouts from hard-routed pages to context-preserving overlay layers driven by URL parameters (`newType`, `editId`) and standard `<GlassModal>`.

### Phase 6.9: Sourcing, DAM, CRM DOM Overhaul [COMPLETED]

- **Status:** Completed (2026-06-15)
- **Objective:** Standardize the DAM media uploader and CRM tables against the new DOM-based `DataTable` foundation with bulk action overlays.

### Phase 6.10: The TypeScript Crucible & Schema Strictness [COMPLETED]

- **Status:** Completed
- **Objective:** Resolve strict TypeScript type errors and eliminate DRY violations across the app database client and configuration boundaries. End-to-end Supabase schema types and ESLint strictness were enforced across the codebase.

### Phase 7.0: The Dynamic Create Page (DCP) & Hybrid Admin UX [COMPLETED]

- **Objective:** Establish the Dynamic Create Page under the unified premium storefront-admin design language at the `/admin/new` routing hub, while maintaining context-preserving modal overlays for editing operations.
- **Tasks & Constraints:**
  - [x] **Strike 1: The DCP Foundation & Loaders:** Build `src/app/(admin)/admin/new/page.tsx` and the corresponding parallel-fetching Server Component Loaders under `src/app/(admin)/admin/new/loaders/` mapping schema relations to mapped UI components. (Completed 2026-06-16)
  - [x] **Strike 2: Grid Migrations & Boy Scout Sweep:** Refactor Products, Brands, Categories, and Listings grid clients to utilize standard Next.js routing `<Link>` tags with custom `<Button>` primitives, strip the create modals from layout overlays, and apply 66 ESLint warning resolutions to Grid Clients. (Completed 2026-06-16)
  - [x] **Strike 3: The Sourcing Drafts Migration:** Relocate the Firecrawl web scraping triage workspace from `/admin/drafts/stage` to `src/app/(admin)/admin/new/drafts` utilizing the complete staging client dashboard and applying `DESIGN.md` Section 7.2 opaque panels. (Completed 2026-06-16)
    - [x] **Thumbnail Resolution Alignment:** Migrated `vw_admin_listings_grid` view to expose listing-specific images, refactored listings grid columns using `resolveItemImages` to prioritize listing-specific assets, and wrapped product grid columns with `getCdnUrl` to resolve relative image paths. (Completed 2026-06-16)
    - [x] **Next.js Image Component & ESLint Clean Sweep:** Replaced administrative grid column HTML `<img>` elements with standard Next.js `<Image>` components inside relative-position wrappers to prevent layout shifts. Resolved all 11 pre-existing ESLint warnings inside `sourcingImporter.tsx` under the strict Boy Scout Protocol. (Completed 2026-06-16)
    - [x] **CSP & Environment Config Refactoring:** Whitelisted the public Cloudflare R2 bucket host (`pub-bd1bef38dfaf49c7933fb48fa7e556c1.r2.dev`) in the `img-src` directive of `src/proxy.ts`. Refactored `src/proxy.ts` and `src/config.ts` to export and use type-safe `SUPABASE_URL` and `SUPABASE_ANON_KEY` values, eliminating redundant template literal string type checks and non-null assertions `!` to satisfy the Boy Scout Rule. (Completed 2026-06-16)
    - [x] **Devcontainer Trigger & Form Sort Order Type Alignment:** Corrected the `.github/workflows/devcontainer.yml` path filter from the incorrect `release-devcontainer.yml` to the correct `devcontainer.yml`. Fixed potential API type mismatches by explicitly typing the state variables in `brandForm.tsx` and `categoryForm.tsx`, ensuring numeric `sort_order` values are converted to numbers (`Number(sort_order)`) at form submission time rather than passed as raw text. (Completed 2026-06-16)

### Phase 8.0: Link & Button Refactoring & Quality Gates [COMPLETED]

- **Objective:** Refactor Next.js next/link components to the polymorphic `<Button>` component, extend `<Button>` for custom action layouts, and execute validation checks.
- **Tasks & Constraints:**
  - [x] **Strike 1: Button Component Extensions:** Extended `<Button>` props to support flex-direction (`direction`), text alignment (`justify`), border-radius shapes (`shape`), and active toggle states (`isActive`).
  - [x] **Strike 2: Storefront & Layout Refactoring:** Replaced next/link tags with `<Button>` in `popularCategories.tsx`, `section.tsx`, `mobileDrawer.tsx`, and `headerActions.tsx` to unify press states and physics.
  - [x] **Strike 3: Boy Scout Sweep & Verification:** Resolved pre-existing ESLint warnings in modified files and ran targeted lints and test suites.

---

## 5. Summary Checklist for Execution

- [x] Phase 1: Sandbox layout CSS via the `.admin-workspace` wrapper. Set radii to 8px, transitions to 0ms.
- [x] Phase 2: Build and integrate the global command palette overlay (`cmdk`) triggered by `Cmd+K`.
- [x] Phase 3: Implement optimized flat database views (`vw_admin_products_grid` and `vw_admin_listings_grid`) via migration `20260608173651_admin_grid_views.sql`.
- [x] Phase 3: Synchronize type signatures and update data fetchers inside `src/lib/data/` to consume views.
- [x] Phase 6.5: Refactor server fetchers to enable multi-column live searches across SKU, product name, and brand name.
- [x] Phase 6.6: Execute DRY refactoring, abstracting search, CSV, and inputs into modular hooks (`useGridSearch`).
- [x] **Phase 6.8a: The Great Purge (Delete Canvas engine files and clean package dependencies).**
- [x] **Phase 6.8b (Part 1): Implement the 4-Zone compositional shell layout and server-side profile fetch.**
- [x] **Phase 6.8b (Part 2): Migrate listings and products to TanStack `DataTable` with rich DOM column definitions.**
- [x] **Phase 6.8c: The Brand Reset & Unified Table Layout**
  - [x] Group 1: The Global Sandbox Reset (Restoring transitions and primitive corner profiles in CSS).
  - [x] Group 2: The Unified Table Card (Products view) (Consolidating header and search elements within an 8px card wrapper).
  - [x] Group 3: The GlassDock Integration (Wiring solid floating bulk action dock to selections).
  - [x] Group 4: The Layout Rollout (Replicating layout across Listings and Customers clients):
    - [x] Strike 1: The Foundation & Shell Strip (DRY components, shell strip, and dataTable flat borders).
    - [x] Strike 2: Products Page Polish & Columns checkbox primitive wiring.
    - [x] Strike 3: Listings Grid & Customers Grid layout rollout.
- [x] **Phase 6.8d: DRY Primitive Refactor**
  - [x] Strike 1: The Primitive Forges (Hook, bulk action component, and select column utility).
  - [x] Strike 2: The Core Injection (Refactoring Products, Listings, and Customers to use new primitives).
  - [x] Strike 3: Standardizing Remaining Grids (Refactored categories table to support search, selection checkboxes, and bulk action docks; added full Brands page matching database registry; created stubs for all remaining database tables like promotions, delivery zones, color dictionary, transactions, and import metadata; wired them to sidebar navigation and command palette; purged legacy wrappers).
- [x] **Phase 6.8e: Context-Preserving Overlay Architecture**
  - [x] **Strike 1: The Dismissal Unification (DRY):** Eradicate fragmented click-outside and Escape key logic across the app. Create `useClickOutside` and `useDismiss` hooks. Deprecate `usePopupLogic` and update all storefront/admin consumers to use the single unified dismissal path.
  - [x] **Strike 2: URL State & Admin Primitives:** Build the `useAdminOverlay` shallow routing hook. Construct `<AdminFormModal>` (for data mutation) and `<AdminFilterDrawer>` (for complex queries) adhering strictly to the solid "Premium Dark" Admin Workspace aesthetic.
  - [x] **Strike 3: Contextual Injection (Products PoC):** Refactor `ProductForm` to be context-agnostic. Wire `<AdminFormModal>` into `ProductsGridClient` using URL state (`?modal=product-new`, `?modal=product-edit`). Delete the redundant `/products/new` and `/products/[id]` page directories.
- [x] **Phase 6.8f: Standard-CSS and Sandbox Decommissioning**
  - [x] **Strike 1: Aesthetic Reversion (Revert brutalist overrides, restore liquid glass overlays and curves).**
  - [x] **Strike 2: Sandbox Decommissioning (Abolish .admin-workspace selector, upgrade corner radii to premium squircle standards, unify Framer Motion and springTransition).**
- [x] **Phase 6.8g: Global Overlay Rollout (Listings, Categories, Brands, Customers, Orders)**
  - [x] **Strike 1: Inventory Overlays (Migrate Listings, Categories, and Brands CRUD layouts to use useAdminOverlay and GlassModal overlays, upgrading their forms and deleting legacy directories).**
  - [x] **Strike 2: CRM & Ledgers Overlays (Migrate Customers and Orders detail views to use useAdminOverlay and right-hand GlassDrawer overlays, refactoring child switchers and updater forms to use state-reactive callbacks, and deleting legacy directories).**
- [x] **Phase 6.9: Standardize the DAM and CRM tables with bulk action overlays and direct R2 image hashes.**
- [x] **Phase 6.10: The TypeScript Crucible & Schema Strictness (Strike 1: Type Safety & DRY Eradication and Strike 2: Schema Hardening completed; end-to-end Supabase schema types and ESLint strictness enforced).**
- [x] Phase 7.0: Deploy the Dynamic Create Page (`/admin/new`) registry, Server Component Loaders, Sourcing staging inbox relocation (`/admin/new/drafts`), and 66 ESLint grid client warning resolutions. (Completed 2026-06-16)
- [x] Phase 8.0: Link & Button Refactoring & Quality Gates (Extended `<Button>` component; refactored link elements in `popularCategories.tsx`, `section.tsx`, `mobileDrawer.tsx`, and `headerActions.tsx`; resolved pre-existing ESLint warnings in modified files).
