# Application Architecture and Boundaries

TL;DR: **Pedie enforces a Fat DB, Dumb UI boundary where client components are
decoupled from raw queries, utilizing path-aliased imports and parallelized data
fetchers.**

## Directory and Import Boundaries

To maintain a zero-cost clean architectural boundary, a strict separation of
concerns is enforced via absolute path import constraints. We never use absolute
file paths or deeply nested relative imports (e.g. `../../../../lib/`). Path
mappings from `tsconfig.json` must be used exclusively:

| Alias           | Target Directory   | Rules & Usage                                                            |
| :-------------- | :----------------- | :----------------------------------------------------------------------- |
| `@app-types/*`  | `types/*`          | Shared compiled types and domain schemas. Never scatter types in `src/`. |
| `@components/*` | `src/components/*` | UI elements. Organized by feature or scope.                              |
| `@lib/*`        | `src/lib/*`        | Single shared utility and helper tree. Sub-barrels grouped by domain.    |
| `@data/*`       | `src/lib/data/*`   | **Server-side data fetchers only.** Contains raw Supabase queries.       |
| _None_          | `src/data/`        | Static, compiler-owned typed JSON maps (e.g. `brands.json`).             |

---

## Rendering Patterns

We default to React Server Components (RSC) for maximum performance and SEO.
Interactive elements are integrated using three strict paradigms:

### The Client-Server Wrapper Pattern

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

### Global Overlay Architecture

Ephemeral checkout flows, shopping carts, and global navigation docks are never
given standalone `/routes`. They are built as sliding sheets or modals injected
at the root `layout.tsx` level and triggered globally using Zustand client
state. This keeps the consumer shopping funnel unbroken.

### Animation Nesting

Keep parent layouts clean of client-side animation libraries (Framer Motion,
etc.). Wrap individual layout blocks in small client animation components (e.g.,
`<MotionFadeIn>`) rather than making the layout itself a Client Component.

---

## Typing & Interface Coupling Boundaries ("Fat DB, Dumb UI")

Front-end components and client modules must remain completely decoupled from
raw database queries. All UI data must conform to domain interfaces derived from
Zod validation schemas.

1. **No Frankenstein/Inline Types**: Never define custom, transient inline
   object shapes inside UI components or API responses. All UI types must be
   cleanly composed using TypeScript utility types (e.g., `Pick<>`, `Omit<>`,
   `Partial<>`) over compiled domain schemas.
2. **No Aliasing for Translation**: Never use import aliasing (such as
   `import { OrderRow as CRMOrderRow }`) to hide domain translation or resolve
   naming collisions. If a naming collision exists, refactor the types or file
   structure to enforce clear domain isolation.
3. **No Raw Database Couplings**: UI files (`src/components/`, `types/ui/`) and
   consumer-facing API routes must never import or couple directly to
   `Database['public']`. All storefront and admin interfaces must derive from
   centralized domain Zod schemas.
4. **Strict I/O Validation**: All data mutation entry-points, form submissions,
   and API payloads must be fully validated at runtime using
   `<Schema>.safeParse()`.
5. **No Compiler Bypassing**: The use of `any`, `as unknown`, `@ts-ignore`, and
   `@ts-expect-error` is strictly prohibited. Schema misalignments must be
   resolved structurally at the domain type level rather than bypassed using
   compiler directives.

---

## Query Parallelization

Multiple independent Supabase queries executing inside a single function must be
wrapped in `Promise.all`. Sequential `await` statements are considered a bug
unless a strict data dependency exists:

```typescript
// Correct Parallel execution
const [listings, categories] = await Promise.all([
  fetchListings(),
  fetchCategories(),
])
```

## See also

- [database.md](database.md) - Postgres triggers, views, and sandbox
  architecture.
- [design.md](design.md) - Design system tokens, styling specifications, and
  viewport isolation.
