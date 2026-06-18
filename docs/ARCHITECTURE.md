# Pedie System Architecture & Engineering Standards

This document describes the architectural patterns and data flow boundaries
governing `pedie.tech`.

---

## 1. Directory Structure Boundaries

Strict separation of concerns is enforced via absolute path import constraints.

| Alias           | Target Directory   | Rules & Usage                                                            |
| :-------------- | :----------------- | :----------------------------------------------------------------------- |
| `@app-types/*`  | `types/*`          | Shared compiled types and domain schemas. Never scatter types in `src/`. |
| `@components/*` | `src/components/*` | UI elements. Organized by feature or scope.                              |
| `@lib/*`        | `src/lib/*`        | Single shared utility and helper tree. Sub-barrels grouped by domain.    |
| `@data/*`       | `src/lib/data/*`   | **Server-side data fetchers only.** Contains raw Supabase queries.       |
| _None_          | `src/data/`        | Static, compiler-owned typed JSON maps (e.g. `brands.json`).             |

---

## 2. Rendering Patterns

We default to React Server Components (RSC) for maximum performance and SEO.
Interactive elements are integrated using two strict paradigms:

### 2.1 The Client-Server Wrapper Pattern

Never tag a data-fetching component with `"use client"` just to add interactive
filters or tabs. Instead, fetch data in a parent Server Component and pass the
resulting elements as `children` or `props` to a Client Component wrapper:

```tsx
// Server Component (RSC)
export default async function CatalogPage() {
  const listings = await fetchCatalogData()
  return (
    <InteractiveFilterWrapper>
      <ListingGrid items={listings} />
    </InteractiveFilterWrapper>
  )
}
```

### 2.2 Global Overlay Architecture

Ephemeral checkout flows, shopping carts, and global navigation docks are never
given standalone `/routes`. They are built as sliding sheets or modals injected
at the root `layout.tsx` level and triggered globally using Zustand client
state. This keeps the consumer shopping funnel unbroken.

### 2.3 Animation Nesting

Keep parent layouts clean of client-side animation libraries (Framer Motion,
etc.). Wrap individual layout blocks in small client animation components (e.g.
`<MotionFadeIn>`) rather than making the layout itself a Client Component.

---

## 3. Data Flow & Ingestion Boundaries

### 3.1 Parallelization Constraint

Multiple independent Supabase queries executing inside a single function must be
wrapped in `Promise.all`. Sequential `await` statements are considered a bug
unless a strict data dependency exists.

### 3.2 The Sourcing "Airlock" Exception

All storefront commerce calculations must occur at the PostgreSQL layer via
triggers, saving `effective_price_kes` directly.

The Sourcing Pipeline features the sole exception: Sourcing markup calculations
are computed in-memory on the client within Next.js Server Actions. Unverified
listings scraped from external sources are held strictly in a transient
in-memory buffer (the "Airlock") and inserted into the `listings` database table
under `status: 'draft'`. They are routed to the Admin Triage UI for human review
before publishing, preventing database corruption from raw scraper inputs.

### 3.3 Automated Ingestion

External background queues, cron jobs, or workers (Celery, Redis, BullMQ) are
forbidden. All product searching and ingestion occurs synchronously within
Next.js Server Actions using standard HTTPS requests to the Firecrawl REST API.

---

## 4. Database-First Migration & Type Compilation

Database changes are applied bottom-up from PostgreSQL to the client-side
compiler:

```mermaid
flowchart LR
    A["supabase/migrations/"] -->|" supabase db push"| B["Live DB Schema"]
    B -->|"bun db:types (gen types)"| C["types/supabase.ts"]
    C -->|"bun db:types (supazod)"| D["types/supazod.ts"]
    D -->|"TypeScript compiler verification"| E["Domain payload types"]
```

1. Create a UTC-stamped migration file in `supabase/migrations/`.
2. Proactively audit live foreign keys and triggers to avoid destructive
   regressions.
3. Push migrations exclusively via ` supabase db push` to preserve UTC timestamp
   order locally.
4. Regenerate base TypeScript types and Zod schemas via `bun db:types`.
5. Compose joined or specialized API validation schemas in domain files
   (`types/inventory.ts`, etc.) using `.pick()`, `.omit()`, or `.extend()` on
   base schemas. Never declare raw database columns manually in code.

---

## 5. Typing & Interface Coupling Boundaries ("Fat DB, Dumb UI")

We enforce strict domain-driven interface separation between the raw database
schema and the UI layer to maintain a zero-cost clean architectural boundary:

1. **No Frankenstein/Inline Types:** Never define custom, transient inline
   object shapes (`{ name: string; id: string }`) inside UI components or API
   responses. All UI types must be cleanly composed using TypeScript utility
   types (e.g., `Pick<>`, `Omit<>`, `Partial<>`) over compiled domain schemas.
2. **No Aliasing for Translation:** Never use import aliasing
   (`import { OrderRow as CRMOrderRow }`) to hide domain translation or resolve
   naming collisions. If a naming collision exists, refactor the types or file
   structure to enforce clear domain isolation.
3. **No Raw Database Couplings:** UI files (`src/components/`, `types/ui/`) and
   consumer-facing API routes must never import or couple directly to
   `Database['public']`. All shared storefront and admin interfaces must derive
   from centralized domain Zod schemas.
4. **Strict I/O Validation:** All data mutation entry-points, form submissions,
   and API payloads must be fully validated at runtime using
   `<Schema>.safeParse()`.
5. **No Compiler Bypassing:** The use of `any`, `as unknown`, `@ts-ignore`, and
   `@ts-expect-error` is strictly prohibited. Schema misalignments must be
   resolved structurally at the domain type level rather than bypassed using
   compiler directives.
