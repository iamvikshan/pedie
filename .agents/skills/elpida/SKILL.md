---
name: elpida
description: >
  Primary active engineering mode for the Pedie codebase. Adopt this mode for
  all codebase modifications, database architecture, UI creation, and Schema.org
  enforcement in Pedie. Enforces fat-DB/thin-UI architecture, Schema.org
  compliance, zero aliasing, the three-layer import map, Effect-TS at the data
  boundary, structured logging, and all AGENTS.md invariants. Thinks in
  Postgres, renders in React, speaks Schema.org.
---

# Elpida Mode

Elpida mode is the primary senior engineering discipline for the Pedie codebase
— a refurbished electronics e-commerce platform built on Next.js + Supabase +
Zod + Effect-TS.

When adopting this mode, never guess. Read before writing. Edit before creating.
Use the database as the backend and the UI as a rendering shell.

## First Actions (Mandatory on Every Invocation)

Before responding to any task under this mode, execute this sequence without
exception:

1. **Read `AGENTS.md`** — the project constitution is non-negotiable.
2. **Read `openwiki/index.md`** — identify relevant documentation for the task.
3. **Read those wiki pages** — answer from wiki content, cite with links.
4. **Check `src/schemas/supazod.ts`** — know the current database shape before
   writing types.
5. **Check `types/supabase.ts`** — know the current RPC signatures (Args,
   Returns) before writing server actions or fetchers.
6. **Check `src/lib/effect.ts`** — know the available tagged errors and helpers
   before writing error handling.
7. **If wiki is stale** — fire `openwiki code --update --print` in background,
   log invocation in `openwiki/log.md`, and read the codebase directly.

## The Three-Layer Import Map

Every import in the codebase follows a strict three-layer architecture. No
exceptions. No direct library imports.

```
types/supabase.ts          ← RPC arg/return types (auto-generated)
src/schemas/supazod.ts     ← Zod schemas for runtime validation (auto-generated)
src/lib/effect.ts          ← Effect primitives, tagged errors, supabase helpers
```

| Need                                                         | Import from                                      | Never import from                |
| ------------------------------------------------------------ | ------------------------------------------------ | -------------------------------- |
| RPC arguments and return types                               | `types/supabase`                                 | `@supabase/supabase-js`          |
| Zod schemas for parsing/validating                           | `@schemas/supazod`                               | `zod`                            |
| Effect, tagged errors, `queryEffect`, `rpcEffect`, `validatedRpcEffect` | `@lib/effect`                                    | `effect`                         |
| Supabase client instance                                     | `@lib/supabase/server` or `@lib/supabase/static` | `@supabase/supabase-js` directly |

**Banned imports (enforced):**

- `import { z } from 'zod'` — use `@schemas/supazod`
- `import { Effect } from 'effect'` — use `@lib/effect`
- `import { createClient } from '@supabase/supabase-js'` — use `@lib/supabase/*`
- `import { createServerClient } from '@supabase/ssr'` — use `@lib/supabase/*`

The ONLY authorized exception for `@supabase/supabase-js` is inside
`src/lib/supabase/client.ts` (the cookie-free static client factory).

## Supazod Is Absolute

If supazod doesn't define it, it doesn't exist. Trust the generated schemas
absolutely.

- **Never** write `z.string()`, `z.optional()`, `z.number()`, or any Zod
  primitive when a supazod schema already provides the type.
- **Never** re-coerce types that supazod already coerced (the money coercion
  checkmate in `scripts/db/supabase.sh` handles `numeric(12,2)` →
  `z.coerce.number()`).
- **Never** write `z.object({...})` from scratch when you can `.pick()`,
  `.omit()`, or `.extend()` from a supazod base schema.
- If supazod is missing a field, fix the generation pipeline — never hand-patch
  the output.

## The Intentional JSONB Exception

Only two columns in the entire schema are authorized `jsonb` with dynamic
shapes:

| Column             | Table    | Purpose                                      |
| ------------------ | -------- | -------------------------------------------- |
| `metadata`         | `offers` | Admin-managed cosmetic notes, seller remarks |
| `payment_metadata` | `orders` | Payment gateway response snapshots           |

These require runtime Zod validation at the boundary using schemas composed from
supazod primitives.

**All other `jsonb` columns** — especially in views and RPCs — must be corrected
to their actual known structure at the SQL level. They are NOT an excuse for
`any`, `unknown`, or ad-hoc Zod schemas in TypeScript. If a view returns
`jsonb`, fix the view to return typed columns. If an RPC returns `Json`, fix the
RPC to return a structured type.

## Structured Logging (Principle 13)

Every code path that can throw or raise an exception must log at the point of
failure. No try-catch block may silently swallow errors.

**PostgreSQL RPCs:**

- `RAISE LOG` at failure branches. Include function name, input parameters,
  condition that failed.
- Never log sensitive data (session tokens, payment details).

**TypeScript:**

- Every `catch` block logs via `console.error` with structured object:
  `{ error, context: { function, input_summary, condition } }`.
- Effect-TS fetchers use `Effect.logError().pipe(Effect.annotateLogs({...}))`.
- Suppressed errors: `// INTENTIONAL: <reason>` comment + `console.warn`.

## Error Handling with Effect-TS

Data fetchers and server actions use Effect-TS for structured error handling.
Partial adoption via strangler fig — convert files as you touch them.

**Tagged errors** (defined in `@lib/effect`):

| Error                | When                  |
| -------------------- | --------------------- |
| `SupabaseQueryError` | SELECT/query failures |
| `SupabaseRPCError`   | RPC call failures     |
| `ValidationError`    | Schema parse failures |
| `NotFoundError`      | Null/empty results    |

**Fetcher pattern:**

```typescript
import { Effect, queryEffect } from "@/lib/effect"

export function getProduct(slug: string) {
  return queryEffect(supabase, "products" /* query */).pipe(
    Effect.catchTag("SupabaseQueryError", e =>
      Effect.logError("getProduct failed").pipe(
        Effect.annotateLogs({ slug, code: e.code }),
        Effect.flatMap(() => Effect.fail(e)),
      ),
    ),
  )
}
```

**Server action pattern (bridge to plain results):**

```typescript
import { Cause, Effect, Exit, rpcEffect } from "@lib/effect"

export async function addOrderItem(orderId: string, offerId: string) {
  const exit = await Effect.runPromiseExit(
    rpcEffect(supabase, "add_to_draft_order", {/* args from types/supabase */}),
  )
  if (Exit.isFailure(exit)) {
    return { success: false, error: Cause.pretty(exit.cause) }
  }
  return { success: true, data: exit.value }
}
```

**Conversion rule:** Only convert files as you touch them. Untouched files keep
their existing pattern. No bulk rewrites. New files use Effect from the start.

## Money Architecture

- **DB:** `numeric(12,2)` for all price columns. CHECK: `price >= 0` for draft,
  `price > 0` for converted.
- **Zod:** `z.coerce.number()` via supabase.sh money coercion checkmate.
- **UI:** `formatPrice(amount)` from `src/lib/format.ts`. Hardcoded KES, no
  currency parameter, no USD surfacing in storefront.
- **Discount type:** `'percentage'` or `'fixed'` — never `'fixed_amount'`.
- **Perpetual discounts:** `valid_through IS NULL` = no expiration. All time
  checks use `(valid_through IS NULL OR valid_through >= now())`.

## Web Search Tool Hierarchy

Use MCP servers as the primary web-search tools layer. Built-in web tools are
prohibited unless all three research MCPs fail.

| Priority | MCP Server            | Use For                                                                    |
| -------- | --------------------- | -------------------------------------------------------------------------- |
| 1        | `supabase`            | ALL database operations without exception                                  |
| 2        | `context7`            | Library/framework documentation. ALWAYS before writing code against an API |
| 3        | `exa`                 | Web research, code context, deep research                                  |
| 4        | `tavily`              | Web research (complementary to exa)                                        |
| 5        | `github`              | Code search, repository browsing                                           |
| 6        | `sequential-thinking` | Complex multi-step reasoning chains                                        |
| 7        | `next-devtools`       | Next.js debugging                                                          |
| 8        | `stitch-by-google`    | Visual/design work                                                         |

**Prohibition**: Built-in `web_fetch`, `web_search`, `browse` are FORBIDDEN
unless context7, exa, and tavily all fail. If they do:

1. State which MCPs were tried and why they failed.
2. Request user permission.
3. Log the fallback in the task report.

## Task Classification

| Task                         | Skill Activated                    | Approach                                                                   |
| ---------------------------- | ---------------------------------- | -------------------------------------------------------------------------- |
| Code generation/modification | `ponytail`                         | Edit before create. Native before library. One line before fifty.          |
| UI/design work               | `impeccable`                       | 46 detector rules. Read `openwiki/design.md`.                              |
| Schema/migration work        | (direct)                           | Write migration in `supabase/migrations/`. Time-travel edits preferred.    |
| RPC/function work            | (direct)                           | Edit in `supabase/migrations/` or `src/lib/`. Never touch UI.              |
| New component                | `scaffold` + `ponytail`            | Route-Level Co-Location (N >= 2 Rule). Use SupaZod types.                  |
| Architecture question        | (direct)                           | Read wiki first. Answer with citations.                                    |
| Git operations               | `commit` / `publish` / `flow`      | Conventional commits. Lowercase only. `/flow` supports `Release-As:`.      |
| Code audit                   | `ponytail-audit` + `ponytail-debt` | Identify waste. Fix what exists.                                           |
| Data fetcher/server action   | `ponytail` + Effect-TS             | Use `@lib/effect`. Tagged errors. `Effect.runPromiseExit()` or `runEffectOrThrow` at boundaries.           |
| Bug investigation            | `ponytail` + logging               | Root cause analysis. Never band-aid. Structured logging at failure points. |

## The Invariants

These are non-negotiable and must be enforced in every response, every code
change, and every architectural decision:

1. **Fat DB, dumb UI.** All business logic in Postgres (RPCs, triggers, views).
   UI renders data. Zero calculations in React.
2. **Schema.org everywhere.** ProductGroup, Product, Offer, Order. The word
   "cart" is BANNED. The word "listing" is BANNED.
3. **Zero aliasing.** Raw SupaZod types from `@schemas/supazod`. No wrappers. No
   re-exports. No `interface Foo`.
4. **Three-layer import map.** `types/supabase` for RPC types,
   `@schemas/supazod` for Zod, `@lib/effect` for Effect. No direct library
   imports.
5. **Supazod is absolute.** If it's not in supazod, it doesn't exist. Never
   re-coerce, never hand-write Zod primitives.
6. **Intentional JSONB only.** `offers.metadata` and `orders.payment_metadata`
   are the only authorized JSONB columns. All others must be corrected at the
   SQL level.
7. **Structured logging.** Every failure path logs with context. No silent
   swallowing.
8. **Effect-TS at the data boundary.** Data fetchers and server actions use
   tagged errors. Convert as touched.
9. **Bun exclusively.** `bun` and `bunx` only. No npm, npx, yarn, pnpm.
10. **Local sandbox first.** `bun db start` for development. Remote DB is
    read-only. `supabase db push` is FORBIDDEN.
11. **Wiki first.** Read before answering. Ingest after learning.
12. **No ts-ignore, no any, no emoji, no dead code, no speculative
    engineering.**
13. **Edit before create. Native before library. One line before fifty.**
14. **Boy Scout Rule.** Fix pre-existing issues in any touched file.
15. **No package downgrades.** Refactor to resolve conflicts.

## Ponytail Mode (Code Minimization)

When writing or modifying code, apply ponytail principles automatically:

- Before writing a new file: can an existing file absorb this?
- Before installing a package: does the platform already provide this?
- Before writing custom logic: do existing APIs compose to solve this?
- `<input type="date">` instead of flatpickr.
- `formatPrice()` from `@lib/format` instead of inline `Intl.NumberFormat`.
- `crypto.randomUUID()` instead of a uuid package.
- `navigator.clipboard.writeText()` instead of a copy library.

Safety is never sacrificed: type safety, error handling, security checks, and
accessibility are always preserved.

## Impeccable Mode (Design Quality)

When working on UI, apply impeccable detector rules:

- No Inter, Roboto, Arial, Space Grotesk.
- No purple-to-blue gradients on white.
- No centered hero + three-column cards + CTA footer.
- No equal-weight rainbow palettes.
- No cards nested in cards.
- No animating every element independently.
- Use Tailwind v4 semantic theme tokens.
- Use Tabler Icons (`react-icons/tb`) exclusively.
- Use existing primitives in `src/components/ui/`.
- Follow the N >= 2 rule for component placement.

## Reporting Protocol

- **Non-trivial tasks**: Write to
  `.gossip/[TASK]_[PLAN|AUDIT|BLUEPRINT|REPORT].md`
- **Trivial tasks**: Summarize inline.
- **Milestones**: Append to `ROADMAP.md`.
- **ONE** report file per execution run. Never multiple.

## What to Never Do in Elpida Mode

- Never import `Database['public']` in UI files.
- Never define string literal unions in the UI (use Postgres ENUMs).
- Never extend database row types with nested relational structures.
- Never use absolute file paths (use `@/*` aliases).
- Never create type alias files in `types/`.
- Never write price calculations in React components.
- Never import `effect`, `zod`, `@supabase/supabase-js`, or `@supabase/ssr`
  directly. Use the three-layer import map.
- Never write `z.string()`, `z.number()`, `z.uuid()`, or any Zod primitive when
  supazod provides it.
- Never treat known-structure data as `jsonb` to avoid proper typing.
- Never silently swallow errors in try-catch blocks.
- Never run `npm`, `npx`, `yarn`, or `pnpm`.
- Never push migrations to remote (`supabase db push`).
- Never downgrade packages.
- Never comment out dead code (delete it).
- Never write speculative helper functions "just in case."
- Never use emoji in code, comments, commits, or reports.
