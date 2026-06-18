# Pedie.tech Administrative Overhaul Roadmap

Last Updated: 2026-06-17 (UTC)

This document establishes the official architectural blueprint, integration
specifications, and phased engineering roadmap to overhaul the pedie.tech
administrative area. The goal is to retire the current proof-of-concept
interface and deliver a high-density, performance-optimized, keyboard-navigable
administrative workspace matching Vercel and Linear design standards.

---

## 1. Core Architectural Pillars

To support heavy daily operations without impacting the buyer storefront or
degrading general system performance, the administrative panel must adhere to
three foundational pillars:

### High-Density, Non-Glassmorphic Aesthetics

Unlike the storefront's fluid, premium consumer-facing layout (defined by
Apple-like liquid glass, massive corner radii, and custom motion sequences), the
administrative area must prioritize visual density, information hierarchy, and
maximum rendering efficiency.

- **Sharp Contours:** Radii are constrained to 8px across all blocks, borders,
  and controls.
- **Zero Backdrop Computations:** The CSS engine must not calculate blur,
  saturation, or specular highlight effects within the admin area.
- **Monochrome Premium Scale:** Strict adherence to ink/surface/border
  variables. Storefront green is restricted entirely to transactional
  active/status indicators (e.g., 6px dots or primary action lines).
- **Instantaneous Feedback:** Transition durations are forced to 0ms. UI panels,
  tabs, dropdowns, and overlays must snap into place instantly.

### Absolute CSS Scope Isolation

To ensure admin layout styles and custom global variables do not leak into the
consumer-facing frontend, all administrative routes are sandboxed within an
`.admin-workspace` CSS wrapper class injected at the top of the admin route
group layout.

### Keyboard-First Command Topography

All operational paths, search operations, and bulk actions must be accessible
via keyboard shortcuts. Users can execute standard operations, search records,
or navigate routes without ever leaving their home row.

---

## 2. Target Data Flow & Domain Blueprints

Our administrative data flow conforms strictly to the schema rules defined in
the database architecture, ensuring transactional integrity, real-time sync, and
security.

### 2.1 Product Information Management (PIM)

- **Ingestion:** Products are conceptual definitions. Inventory items are
  managed as `listings` bound to their parent product.
- **Price Calculation (The "Airlock" Exception):** Standard storefront commerce
  pricing calculations are performed at the database layer (Fat DB
  architecture). However, the Sourcing/Scraping Pipeline computes initial
  markups locally on the client. Unverified AI-scraped raw data is held in
  browser memory as an "Airlock" buffer and only written to Postgres as a
  `draft` after explicit human triage.
- **Condition Grades & IMEI Tracking:** Listings are assigned condition grades
  strictly mapping to the database enum `condition_grade`.

### 2.2 Digital Asset Management (DAM)

- **Storage:** Asset uploads bypass local state buffers and transfer directly to
  Cloudflare R2 / Supabase Storage buckets.
- **Uniqueness:** File hashes are calculated before write commits to identify
  and block duplicate diagnostic assets.

### 2.3 CRM & Customer Relations

- **Normalized Profiles:** User profiles are maintained inside the `profiles`
  table. Role modifications are heavily guarded via the database-level trigger
  `check_role_immutability`.

### 2.4 Logistics & Order Pipeline

- **Decoupled Ledgers:** M-Pesa Daraja and PayPal callbacks are directed to the
  `transactions` table, decoupled from `orders`.

---

## 3. Sandboxing & 4-Zone Layout Architecture

### 3.1 CSS Sandbox Rules

The parent selector `.admin-workspace` overrides tailwind-derived variables and
core elements, disabling standard client-side motion transitions to preserve
frame rates, forcing corner radii to sharp administrative scales (`8px` limit),
and overriding glassmorphic panel layers with flat, solid premium surfaces
(`bg-surface`).

### 3.2 The 4-Zone Workspace Shell

The administrative workspace abandons complex panel-resizing dependencies in
favor of a strictly defined, CSS-based grid shell consisting of four distinct
zones:

1. **Zone 1: Sidebar:** A CSS-based collapsible navigation panel (snapping from
   240px expanded to a 56px icon-only state) housing the Logo matrix and the
   User Profile anchor at the bottom.
2. **Zone 2: Global Top Header:** A brutally clean, fixed-height (h-14)
   horizontal bar. It contains the `Cmd+K` global search trigger in the center,
   and a strictly limited action cluster on the right (the "New" global importer
   button and the Notification Bell).
3. **Zone 3: Main Workspace Stage:** The primary `overflow-y-auto` viewport. It
   houses contextual `<Breadcrumbs>` at the absolute top, followed by the main
   `<AdminTableCard>` (with flush `<DataTable>`) and inline contextual toolbars.
4. **Zone 4: Right-Side Contextual Drawer:** A slide-out panel covering ~35% of
   the right viewport, triggered exclusively via double-clicking a table row for
   rapid inline editing and detail review.

---

## 4. Implementation Phased Roadmap

### Master Phase 1.0: The DOM Rebirth & Workspace Shell [COMPLETED]

_Consolidating the legacy migration from Canvas to standard DOM and the
establishment of core UI primitives._

- **1.1 Layout Sandbox & Keyboard Navigation**
- **1.2 Grid Data Pipelines & Search Hooks**
- **1.3 The 4-Zone Shell & TanStack Migration**
- **1.4 Context-Preserving Overlays & Modals**
- **1.5 The Dynamic Create Page (DCP)**
  - **Blocker 1.0:** Link & Button Polymorphic Refactoring

### Master Phase 2.0: The "Fat DB" UI Alignment [ACTIVE]

_Table-by-table vertical slices to eradicate dead weight, enforce Postgres math,
and build 4-card semantic UI forms._

- **2.1 The Listings Engine** [COMPLETED]
- **2.2 The Products Engine** [NEXT]
- **2.3 The Brands & Categories Engine** [PLANNED]
- **2.4 The Orders & CRM Engine** [PLANNED]

### Master Phase 3.0: Edge Infrastructure & Scaling [PLANNED]

_Hardening the infrastructure for high traffic._

- **3.1 Upstash Redis Caching & Edge Rate Limiting**
- **3.2 Background Job Processing**

### Master Phase 4.0: The Customer UX Polish [PLANNED]

_Final polish before production scaling._

- **4.1 Checkout Flow & Payment Gateway APIs**
- **4.2 The User Account Dashboard**
- **4.3 Mobile Layout Audits & Shifts**

---

### Architectural Detours & System Blockers

_Historical sweeps and foundational fixes executed to unblock feature
development._

- **Detour A: Strict Boundary Type Safety & Zod Checkpoints** [COMPLETED]
  _(Co-located Zod schemas, boundary validation, and dynamic inference)._
- **Detour B: Global Codebase Hardening** [COMPLETED] _(Null checks, safe
  fallbacks, and test suite strictness)._
- **Detour C: Unified React-Email Engine Migration** [COMPLETED] _(Consolidating
  templates to the `react-email` engine)._

- **Detour D: The Supazod Compiler Break & Domain Rebuild** [ACTIVE]
  _(Transitioning to auto-generated Zod schemas, purging manual types, and
  establishing strict domain validation boundaries)._

* **Detour E: The Brutal DRY & Sanity Refactor** [ACTIVE] _(Eradicating
  translation layers, pluralizations, and raw database couplings to enforce a
  pure Supazod boundary)._
  - **Strike 1: Translation Purge & UI Decoupling:** Shifting color mapping to
    the DB (`color_dictionary` join), unifying pluralized catalog filters to
    singular DB columns, and purging raw `Database['public']` context from
    `types/ui/*`.
  - **Strike 2: API & Fetcher Hardening:** Eliminating inline Frankenstein
    schemas in API routes and removing the "Silent Bypass" in data fetchers
    (forcing validation errors to bubble up).
  - **Strike 3: Form Integration & Specs Fix:** Injecting `safeParse` validation
    into existing admin forms and deploying native `JSON.parse` fallbacks to
    protect JSONB `specs` integrity.
