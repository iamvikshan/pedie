# Administrative Overhaul Roadmap and Detour Log

TL;DR: **The administrative workspace overhaul is divided into four master
phases, supported by active and completed detour alignments for type
boundaries.**

## Roadmap Phases

The overhaul of the pedie.tech administrative area is planned in four master
phases, designed to transition the POC interface to a high-density, performant,
keyboard-navigable workspace:

### Master Phase 1.0: The DOM Rebirth & Workspace Shell [COMPLETED]

Consolidation of the legacy canvas migration to standard DOM and establishment
of UI primitives:

- **1.1 Layout Sandbox & Keyboard Navigation**
- **1.2 Grid Data Pipelines & Search Hooks**
- **1.3 The 4-Zone Shell & TanStack Migration**
- **1.4 Context-Preserving Overlays & Modals**
- **1.5 The Dynamic Create Page (DCP)**
  - _Blocker 1.0:_ Link & Button Polymorphic Refactoring

### Master Phase 2.0: The "Fat DB" UI Alignment [ACTIVE]

Table-by-table vertical slices to eradicate dead weight, enforce Postgres math,
and build 4-card semantic UI forms:

- **2.1 The Listings Engine** [COMPLETED]
- **2.2 The Products Engine** [NEXT]
- **2.3 The Brands & Categories Engine** [PLANNED]
- **2.4 The Orders & CRM Engine** [PLANNED]

### Master Phase 3.0: Edge Infrastructure & Scaling [PLANNED]

Hardening the infrastructure for high traffic:

- **3.1 Upstash Redis Caching & Edge Rate Limiting**
- **3.2 Background Job Processing**

### Master Phase 4.0: The Customer UX Polish [PLANNED]

Final polish before production scaling:

- **4.1 Checkout Flow & Payment Gateway APIs**
- **4.2 The User Account Dashboard**
- **4.3 Mobile Layout Audits & Shifts**

---

## Architectural Detours & System Blockers

Historical sweeps and foundational fixes executed to unblock feature
development:

- **Detour A: Strict Boundary Type Safety & Zod Checkpoints** [COMPLETED]  
  Co-located Zod schemas, boundary validation, and dynamic inference.
- **Detour B: Global Codebase Hardening** [COMPLETED]  
  Null checks, safe fallbacks, and test suite strictness.
- **Detour C: Unified React-Email Engine Migration** [COMPLETED]  
  Consolidation of templates to the `react-email` engine.
- **Detour D: The Supazod Compiler Break & Domain Rebuild** [ACTIVE]  
  Transitioning to auto-generated Zod schemas, purging manual types, and
  establishing strict domain validation boundaries.
- **Detour E: The Brutal DRY & Sanity Refactor** [ACTIVE]  
  Eradicating translation layers, pluralizations, and raw database couplings to
  enforce a pure Supazod boundary:
  - _Strike 1: Translation Purge & UI Decoupling:_ Shifting color mapping to the
    DB (`color_dictionary` join), unifying pluralized catalog filters to
    singular DB columns, and purging raw `Database['public']` context from
    `types/ui/*`.
  - _Strike 2: API & Fetcher Hardening:_ Eliminating inline Frankenstein schemas
    in API routes and removing the "Silent Bypass" in data fetchers (forcing
    validation errors to bubble up).
  - _Strike 3: Form Integration & Specs Fix:_ Injecting `safeParse` validation
    into existing admin forms and deploying native `JSON.parse` fallbacks to
    protect JSONB `specs` integrity.
- **Detour F: Straggler Co-Location & Ephemeral Reporting** [COMPLETED]  
  Relocated remaining home and auth components and transitioned to untracked
  task reports.

## See also

- [index.md](index.md) - Sitemap catalog of all wiki pages.
- [database.md](database.md) - Relational architecture and schema information.
