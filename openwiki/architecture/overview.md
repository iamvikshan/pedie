---
type: Reference
title: Application Architecture Overview
description:
  Deep dive into the architectural principles, directory import boundaries,
  three-layer import maps, and data flow patterns of the Pedie system.
resource: /src/app/layout.tsx
tags: [architecture, design-patterns, typescript, effect-ts]
---

# Application Architecture Overview

Pedie is designed around the architectural boundary of **Fat DB, Dumb UI**.
React client/server components represent a presentation layer insulated from
direct queries, using structured data pipelines, automatic coercion, and tagged
error channels.

## Directory Import Boundaries

To maintain separation of concerns, absolute imports are constrained to the
following aliases:

| Alias           | Target Directory   | Rules and Usage                                                                                  |
| :-------------- | :----------------- | :----------------------------------------------------------------------------------------------- |
| `@app-types/*`  | `types/*`          | Shared compiled types and domain schemas. Never scatter custom types in `src/`.                  |
| `@schemas/*`    | `src/schemas/*`    | Domain validation contracts, custom shipping/checkout schemas, and auto-generated Zod layers.    |
| `@components/*` | `src/components/*` | universal reusable UI elements. Route-specific UI components reside co-located inside the route. |
| `@lib/*`        | `src/lib/*`        | Shared application utility, validation, and database helper tree.                                |
| `@data/*`       | `src/lib/data/*`   | **Server-side data fetchers only.** Directly handles Supabase requests.                          |
| `@tests/*`      | `tests/*`          | E2E and visual testing configurations.                                                           |

## The Three-Layer Import Map

To prevent library dependency drift, imports are restricted to a centralized
wrapping structure:

1. **RPC Layer**: Dynamic RPC arguments and return signatures are imported from
   `types/supabase` (auto-generated Postgres schema bindings). Importing from
   `@supabase/supabase-js` is forbidden.
2. **Validation Layer**: All runtime objects, request validation schemas, and
   database entity parsers are imported from `@schemas/supazod` (auto-generated
   Zod contracts). Importing from `zod` directly is prohibited.
3. **Effects Layer**: Structured workflows (concurrency, logging, and error
   wrappers) are imported from `@lib/effect`. Importing from `effect` directly
   is prohibited.

```
types/supabase.ts        <- RPC signatures (auto-generated)
src/schemas/supazod.ts   <- Zod schemas (auto-generated)
src/lib/effect.ts        <- Effect primitives, errors, and supabase helpers
```

---

## Data Flow Boundary

Data flows unidirectionally down the architectural stack:

```mermaid
graph TD
    Client[React Client Component] -->|Triggers Action| Action[Server Action / Route Handler]
    Server[React Server Component] -->|Invokes Fetcher| Fetcher[Data Fetcher in @data/*]
    Action -->|Invokes Fetcher| Fetcher
    Fetcher -->|Calls RPC / Views| Supabase[Supabase Database Client]
    Supabase -->|Returns Data| Fetcher
    Fetcher -->|Zod Parsing Output Boundary| Server
    Server -->|Renders| Client
```

---

## Product Image Resolution Waterfall

To ensure storefront components always display a valid image without loading
anomalies, assets are resolved by the database/data layer in the following
strict priority:

1. **Offer specific images** (`offers.images` gallery).
2. **Variant config images** (`product_variants.images` gallery if offer images
   are null or empty).
3. **Parent product image** (`products.image` parent template default).
4. **General fallback** (`products/generic/default.webp` if no other assets are
   present).

---

## Variant Selection and Presentation

Variant selection (switching color, storage, condition on the Product Detail
Page) follows these guidelines:

- Updates are handled via local React client component state.
- Interaction does **not** trigger page reloads, layout redraws, or navigation
  browser-history changes.
- Pricing, checkout CTAs, and active inventory status recalculate immediately
  inside client storage memory.

---

## Type Coercion in the Zod Generator

PostgreSQL returns numeric types as strings (to prevent precision loss). To
avoid manual type casting:

- The standalone generator `scripts/db/supazod.ts` (ported out of
  `scripts/db/supabase.sh`, which delegates to it) runs a regular expression
  (`moneyRe`) against the database type file.
- Fields containing `price` or `amount` are rewritten in the Zod parser to use:
  `z.coerce.number().nonnegative()`.
- This cast ensures all currency operations are treated as numeric
  floating-point values inside the TypeScript layer.

---

## Error Handling with Effect-TS

Touch-modified controller actions and data fetchers utilize Effect-TS for
type-safe error boundaries. Effect-TS encapsulates execution failures into
tagged unions:

- `SupabaseQueryError`: Database SELECT anomalies.
- `SupabaseRPCError`: Issues calling security definer functions.
- `ValidationError`: Incorrect payload formats.
- `NotFoundError`: Records not found in database buckets.

### Fetcher Pattern Example

```typescript
import { Effect, queryEffect } from "@/lib/effect"

export function getProduct(slug: string) {
  return queryEffect(supabase, "products").pipe(
    Effect.catchTag("SupabaseQueryError", e =>
      Effect.logError("getProduct failed").pipe(
        Effect.annotateLogs({ slug, code: e.code }),
        Effect.flatMap(() => Effect.fail(e)),
      ),
    ),
  )
}
```

## Structured Logging Rules

Silent failure swallowing is prohibited. If a caught exception is intentionally
ignored, it must carry a `// INTENTIONAL: <reason>` annotation and trigger a
`console.warn` log.

- **SQL Functions**: Must call `RAISE LOG` on failed validation branches,
  recording function name and parameters.
- **TypeScript Servers**: Logs must output structured JSON payloads containing:
  `{ error, context: { function, input_summary, condition } }`.
