> [!IMPORTANT]
>
> **ACTIVE DEVELOPMENT: Storefront UI Layer.** `.eslintignore` and
> `tsconfig.dev.json` define paths currently bypassed during migration.
>
> - **Sources of Truth:** Database schema (`src/schemas/supazod.ts`), backend
>   utility layer (`src/lib/`), and the Phase 4 Roadmap.
> - **Ignored Contexts:** Admin layer (`src/app/_admin/`, `src/lib/admin/`,
>   `src/lib/actions/admin/`, `src/lib/data/admin/`) is entirely out of scope.
> - **Zero Aliasing Rule:** UI components consume raw database row types (e.g.
>   `PublicVwStorefrontPlpRow`) or strict generic subsets. Legacy wrapper types
>   (`Listing`, `Product`) are forbidden.
> - **Validation Rules:** CI scope is gated via `tsconfig.dev.json` and
>   `.eslintignore`. Paths are removed incrementally as UI rebuilds complete.

# Pedie Core — Project Instructions for Agents

Refurbished electronics e-commerce platform built on Next.js + Supabase + Zod +
EffectJS. All operations and development adhere to the protocols below.

## Wiki & Rules Architecture

- **`openwiki/*` (Context Layer)**: Provides codebase context, architecture
  overviews, sitemaps, domain concepts, runbooks, and generated documentation.
  - **The docs are alive.** Agents may hand-edit `openwiki/*` and are
    **encouraged to fix drift on contact** — a page that contradicts the code is
    a bug, and the agent that noticed it is the one that fixes it. Read
    `openwiki/INSTRUCTIONS.md` first (it defines what the wiki is for), preserve
    each page's **YAML frontmatter** (`type`, `title`, `description`, `tags` —
    openwiki auto-indexes from it), and keep the edit grounded in the code you
    just read rather than in prose you assumed.
  - **Generated vs hand-authored.** `openwiki/tree.md` and the pipeline-produced
    survey pages are regenerated — do not hand-edit them; fire
    `openwiki code --update --print` (fire-and-forget) and read the codebase
    directly. Hand-authored pages (`openwiki/architecture/admin.md`,
    `openwiki/architecture/shadcn-migration.md`) are living specs: edit them
    **inline**, and record dated entries in their `§Amendments` / `§Deferments`
    sections so the numbered decisions stay readable.
  - **`openwiki/log.md`** is **strictly reverse-chronological — newest entry
    first**: always **prepend** a new `## [YYYY-MM-DD] …` block directly under
    the `**TL;DR**` line; never append to the bottom. It logs:
    - Reads from `openwiki/*`, `ROADMAP.md`, and `DESIGN.md`.
    - Edits to `openwiki/*`, `ROADMAP.md`, `DESIGN.md`, or core decisions.
    - `openwiki code --update --print` fire-and-forget invocations.
  - **`ROADMAP.md` is edited inline as we ship** — tick the boxes and rewrite
    the affected section in place; do **not** append a new milestone block at
    the bottom for work that belongs to an existing section. The requirement is
    that a supporting `openwiki/*` page carries the detail the roadmap
    summarises, so the lean roadmap always has somewhere deeper to point.

## Operations

### Query

1. Open `openwiki/index.md`, identify candidate pages.
2. Read those pages.
3. Answer from wiki content with clickable markdown links (e.g.
   `[Product Group Topology](file:///workspaces/pedie/openwiki/domain/concepts.md)`).
4. Log reads in `openwiki/log.md`.
5. If wiki content is outdated relative to code: fire
   `openwiki code --update --print` as a background task, log the invocation in
   `openwiki/log.md`, and proceed to read the codebase directly.

### Ingest & Log Protocol

1. Key takeaways are discussed inline with the user.
2. Core decisions or edits to `ROADMAP.md` and `DESIGN.md` are **prepended
   (newest-first)** to `openwiki/log.md`: `## [YYYY-MM-DD] ingest | <topic>`

### Lint

Documentation alignment with the codebase is checked proactively:

1. All file paths and line references resolve.
2. Named functions, constants, and tables referenced in markdown exist in code.
3. Unused files, commented-out logic, and contradictions are pruned immediately.
4. A one-line entry is **prepended (newest-first)** to `openwiki/log.md`:
   `## [YYYY-MM-DD] lint | <scope>`

## Report & Gossip Protocols

All task-level planning, auditing, and execution reporting take place inside
`.gossip/*`:

1. **Gossip Phase (Read-Only)**:
   - Implementation plans: `.gossip/[TASK_NAME]_PLAN.md` (featuring TDD steps,
     bite-sized tasks, exact file paths, and interfaces).
   - Architecture blueprints: `.gossip/[TASK_NAME]_BLUEPRINT.md` (for major
     refactors or structural additions).
   - Audits: `.gossip/[TASK_NAME]_AUDIT.md` (for over-engineering and complexity
     scans).
2. **Execution Phase (Write/Validate)**:
   - Post-task validation: `.gossip/[TASK_NAME]_REPORT.md` (containing empirical
     test logs from `bun run check` and `bun test`, code review self-audits, and
     milestone assessment entries for `ROADMAP.md`).
3. **Trivial Bypass**: PLAN, AUDIT, and BLUEPRINT generation is skipped for
   trivial fixes unless explicitly instructed.
4. **Milestone Assessment (living roadmap)**: Completed REPORTS introducing new
   features, architectural shifts, or major pipeline resolutions are serialized
   as detailed milestone entries appended to `ROADMAP.md`. Bug fixes, refactors,
   and minor tweaks are excluded.

## Pedie quick reference

### Naming Conventions & Semantics

- **Files:** `.ts` → `camelCase.ts`. `.tsx` → `kebab-case.tsx`.
- **Functions:** `camelCase`, `verbNoun` pattern, short and declarative (e.g.
  `getOffers`, `createCart`, `deleteOrder`). Verbose names like
  `getFilteredListingsJson` are forbidden.
- **Constants:** `UPPER_SNAKE_CASE`.
- **Database objects:** `snake_case`.

### Stack

| Layer     | Technology                                           |
| --------- | ---------------------------------------------------- |
| Runtime   | Bun ≥ 1.3.14                                         |
| Framework | Next.js 16 (App Router), React 19                    |
| Database  | Supabase (PostgreSQL) with generated TypeScript defs |
| Errors    | Effect-TS at the data boundary                       |
| State     | Zustand client-side stores for global overlays       |
| Styling   | Tailwind CSS v4 + PostCSS with semantic theme tokens |
| Mail      | Resend REST API                                      |
| Icons     | Tabler Icons exclusively (`react-icons/tb`)          |

### Environment and commands

Bun is the required runtime and package manager. `npm`, `npx`, `yarn`, and
`pnpm` are banned. `node` api (e.g `node:fs`) is forbidden.

| Command         | Purpose                                                              |
| --------------- | -------------------------------------------------------------------- |
| `bun run f`     | Code formatting via `oxfmt --write .`                                |
| `bun run check` | Lint + type check                                                    |
| `bun test`      | Testing via happy-dom + React Testing Library + Playwright           |
| `bun run build` | Production build validation (`next build`), must pass post-milestone |
| `bun db types`  | Sync database types and Zod schemas via local supabase commands      |

#### Sandbox agents: making oxlint run (allocator preload)

In memory-capped sandboxes `oxlint` can abort with exit **134**, panicking at
`crates/oxc_allocator/src/pool/fixed_size.rs`. The cause is narrow and worth
knowing precisely, because the obvious diagnosis is wrong:

- It is **not** all linting, and **not** seccomp blocking `mmap`. Plain `oxlint`
  runs fine. The panic fires **only when `jsPlugins` is configured** (this repo
  configures them), because JS plugins use oxc's raw-transfer arena.
- That arena needs a 2 GiB block **aligned to 4 GiB**. Rust routes an allocation
  of that alignment to glibc `aligned_alloc` / `posix_memalign`, which demand
  _committed_ memory and return `ENOMEM` on a small box. `mmap` with
  `MAP_NORESERVE` for the same geometry succeeds — so it is commit accounting,
  not a blocked syscall.

**The fix is to satisfy the allocation, not to hide the crash.** Build a tiny
`LD_PRELOAD` shim that routes huge-alignment requests to `mmap(MAP_NORESERVE)`
and tracks those pointers so `free`/`realloc` `munmap` them instead of handing a
non-heap pointer to glibc (skip the tracking and you get
`double free or corruption`). Then run the real linter through it:

```bash
LD_PRELOAD=/tmp/shimalloc.so bun lint
```

Verify both directions: a file with a known violation reports `file:line:col`
and exits **1**; a clean file exits **0**. Real exit codes are preserved, so the
local gate stays honest and CI stays the true gate. Full shim source and the
derivation live in `.agents/skills/pedie/SKILL.md`.

**Never `--no-verify`.** If a commit suddenly dies with the `fixed_size.rs`
panic, the preload is missing from the hook's environment — restore it rather
than bypassing the gate.

### Path aliases

Absolute paths and deeply nested relative imports are not used. Mappings from
`tsconfig.json` are used exclusively:

```json
"paths": {
  "@/*": ["./src/*"],
  "@app-types/*": ["./types/*"],
  "@lib/*": ["./src/lib/*"],
  "@components/*": ["./src/components/*"],
  "@data/*": ["./src/lib/data/*"],
  "@tests/*": ["./tests/*"]
}
```

### The Three-Layer Import Map

Every import follows a strict three-layer architecture. No direct library
imports.

```
types/supabase.ts          ← RPC arg/return types (auto-generated)
src/schemas/supazod.ts     ← Zod schemas for runtime validation (auto-generated)
src/lib/effect.ts          ← Effect primitives, tagged errors, supabase helpers
```

| Need                                                         | Import from                                      | Forbidden source        |
| ------------------------------------------------------------ | ------------------------------------------------ | ----------------------- |
| RPC arguments and return types                               | `types/supabase`                                 | `@supabase/supabase-js` |
| Zod schemas for parsing/validating                           | `@schemas/supazod`                               | `zod`                   |
| Effect, tagged errors, `queryEffect`, `rpcEffect`, `runSafe` | `@lib/effect`                                    | `effect`                |
| Supabase client instance                                     | `@lib/supabase/server` or `@lib/supabase/client` | `@supabase/supabase-js` |

`import type { Database } from 'types/supabase'` is the canonical source for RPC
types. The single authorized static client factory is `@lib/supabase/client.ts`.

**Rationale:** Centralization prevents drift. Upgrading Effect, Zod, or Supabase
touches exactly one file. Dependency violations are visible at review —
`from 'effect'` outside `@lib/effect` is always wrong.

### Database and Schema Architecture

- **Local Sandbox First:** All schema modifications and development occur
  against the local Supabase container stack (`bun db start`). The
  `.env.development` file is auto-managed by `bun db dev-check` and is not
  edited manually.
- **Remote Data Replication:** `bun db pull` dumps and seeds production data
  into the local sandbox for testing.
- **Remote Lockdown:** Raw SQL against production or `supabase db push` is
  forbidden. Remote migrations are applied exclusively via the Supabase GitHub
  App integration on merge to main.
- **Schema Migrations:** UTC-stamped SQL files in `supabase/migrations/`,
  applied via `bun db start` or `bunx supabase db reset`.
- **Type Generation:** `types/supabase.ts` and `src/schemas/supazod.ts` are
  generated via `bun db types`. The `supabase.sh` script includes a money
  coercion checkmate converting `numeric(12,2)` columns to `z.coerce.number()`
  for fields matching `*price*` or `*amount*`.
- **Zero Aliasing:** Wrapper files or type aliases for database schemas (e.g.
  `types/catalog.ts`) are forbidden. The UI imports raw auto-generated SupaZod
  types directly from `@schemas/supazod`.
- **The Input/Output Type Boundary:**
  - **Inputs:** Database inputs (RPC arguments, Inserts, Updates) use native
    client types from `types/supabase.ts` (e.g.
    `Database["public"]["Functions"]["..."]["Args"]`).
  - **Outputs:** Database outputs (Selects, RPC returns) are parsed via
    `z.infer` with auto-generated schemas from `src/schemas/supazod.ts`.
  - Manual mapping, filtering, or frankensteining of custom types halts
    execution immediately.
  - **Supazod Is Absolute:** `z.string()`, `z.uuid()`, `z.number()`, and all Zod
    primitives are forbidden when a supazod schema provides the type. If supazod
    is missing a field, the generation pipeline is fixed — hand-patching is not
    done.
  - **The Intentional JSONB Exception:** Two columns are authorized `jsonb` with
    dynamic shapes: `offers.metadata` and `orders.payment_metadata`. These
    require runtime Zod validation. All other `jsonb` columns are corrected to
    known structure at the SQL level — `any`, `unknown`, and ad-hoc Zod schemas
    in TypeScript are forbidden.
- **Money Architecture:** Prices stored as `numeric(12,2)`. SupaZod coerces to
  `z.coerce.number()`. Storefront surfaces KES via `formatPrice()` in
  `src/lib/format.ts`. No currency parameter. No USD surfacing. Draft orders
  allow `price >= 0`; converted orders require `price > 0`.
- **Storefront Pricing Trigger:** Standard pricing calculations are executed at
  the database layer.

### Structured Logging (Principle 13)

Every code path that can throw logs at the point of failure with enough context
to diagnose from server logs alone.

**PostgreSQL RPCs (inside SECURITY DEFINER functions):**

- `RAISE LOG` at failure branches with function name, relevant input parameters,
  and the failed condition.
- Sensitive data (session tokens, payment details, raw card numbers) is never
  logged.
- Example:
  `RAISE LOG 'add_to_draft_order failed: order=%, offer=%, reason=order not found', p_order_id, p_offer_id;`

**TypeScript server code (data fetchers and server actions):**

- Every `catch` block logs via `console.error` with a structured object:
  `{ error, context: { function, input_summary, condition } }`.
- String concatenation for error messages is not used.
- Effect-TS fetchers use `Effect.logError().pipe(Effect.annotateLogs({...}))`.

**Suppressing errors:**

- Silent swallowing is forbidden.
- Intentionally caught-and-ignored errors carry a `// INTENTIONAL: <reason>`
  comment and log at `console.warn` level.

### Error Handling with Effect-TS

Data fetchers (`src/lib/data/*.ts`) and server actions (`src/lib/actions/*.ts`)
use Effect-TS for structured error handling. Adoption is incremental via
strangler fig — only touched files are converted.

**Central module:** All Effect imports come from `@lib/effect`.

**Tagged errors** (defined in `@lib/effect`):

- `SupabaseQueryError` — SELECT/query failures
- `SupabaseRPCError` — RPC call failures
- `ValidationError` — schema parse failures
- `NotFoundError` — null/empty results

**Data fetcher pattern:**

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
import { rpcEffect, runSafe } from "@/lib/effect"

export async function addOrderItem(orderId: string, offerId: string) {
  const result = await runSafe(
    rpcEffect(supabase, "add_to_draft_order", {/* args */}),
  )
  if (!result.ok) {
    return { success: false, error: result.error.message }
  }
  return { success: true, data: result.data }
}
```

**Conversion rule:** Files are converted as touched. Untouched files retain
existing patterns. No bulk rewrites.

### Application, Routing, and Domain Logic

- **Route-Level Co-Location (N >= 2 Rule):** Domain-specific UI components live
  in private routing folders where used (e.g.
  `src/app/(auth)/auth/_components/signin-form.tsx`). Root `src/components/` is
  reserved for universal primitives shared by 2+ route domains.
- **Directory Separations:** Shared compiled types → `types/`. UI components →
  `src/components/`. Utilities → `src/lib/`. Server-side data fetchers →
  `src/lib/data/`.
- **Fat DB, Dumb UI:** Components and client modules are fully decoupled from
  raw database queries. All UI data conforms to raw auto-generated SupaZod row
  types. Database rows retain `snake_case` in the UI. Storefront routes never
  import `Database['public']` directly.
- **Flat UI Data Models:** Database row types are not extended with nested
  relational structures in UI type definitions. Components accept flat arrays of
  raw rows. Tree construction happens in component memory or via a database RPC
  returning JSON.
- **No UI-Side Enums:** String literal unions and enums in the UI are forbidden.
  Restricted values are defined as Postgres ENUMs, generated into SupaZod, and
  inferred by the frontend.
- **Sourcing Airlock:** Scraped Offer data is held transiently in-memory during
  Server Actions, inserted as `draft` Offers for human triage — unverified
  scraper inputs are kept out of active catalog tables.
- **Synchronous Actions:** Ingestion and scraping run synchronously inside
  Next.js Server Actions via Firecrawl REST calls. External background queues,
  cron jobs, and tasks (Celery, BullMQ) are forbidden.
- **Strict DRY Compliance:** Duplicated logic, copy-pasted routines, and
  similar-looking code across files are forbidden. Shared helpers and fetch
  functions reside in `@lib/*` or `@data/*`. Similar logic in a second location
  is refactored into a reusable function.
- **The Schema.org Standard:** Globally recognized Schema.org e-commerce
  vocabulary is used at database and application levels. ProductGroup for parent
  templates, Product for sellable variants, Offer for pricing/availability.
  Legacy custom terms like 'listing' are forbidden.

### Testing Conventions

- **Mandatory Coverage:** Tests are mandatory for all new components, actions,
  and logic.
- **Domain-Driven Testing:** Centralized tests are prohibited. Every
  `.test.ts`/`.test.tsx` file is co-located adjacent to the source file it
  tests.
- **Test Stack:** `bun test` with `happy-dom`, `@testing-library/react`,
  `@testing-library/user-event` + `playwright`.
- **Server Components (RSC):** Async React Server Components are tested via
  `render(await Component())`.
- **Server Actions:** Frontend UI tests are isolated from database logic by
  mocking Server Actions via Bun's native `mock.module`.
- **Test Utilities:** `tests/setup.ts` and `tests/utils.tsx` at project root,
  imported via `@tests/*` alias.
- **Mock leakage:** Bun's `mock.module` is **process-global and leaks across
  files** — a relative (`./x`) mock registered in one test file overrides the
  real module in another. Keep a feature's component tests in ONE file with a
  shared mock setup rather than splitting them per component.
- **Stubs are permitted in tests, and inside `/elpida` while a module is under
  construction** — a deliberate carve-out from the no-stubs law, so an admin
  surface can land incrementally behind its gate. Everywhere else (storefront,
  data layer, DB) the law holds: long-term-correct or deleted. An `/elpida` stub
  must be obvious (named/commented as such) and tracked in
  `openwiki/architecture/admin.md` §Deferments; it never ships to a
  customer-facing path.

### Strict Anti-Patterns

- **Linter Appeasement Panic:** Bypassing TypeScript/lint via inline interfaces,
  `any`, `as unknown`, `@ts-ignore`, or `@ts-expect-error` is forbidden.
  Complaints are resolved by composing utility types from
  `src/schemas/supazod.ts` and validating via `<Schema>.safeParse()`.
- **Type Duplication:** TypeScript interfaces are never duplicated, translated,
  aliased, or redefined. New types are preceded by auditing the `types/` and
  `src/schemas/` folders. Existing types are reused or composed from
  `src/schemas/supazod.ts`.
- **Emoji Pollution:** Emojis are forbidden in code, comments, plan files,
  commit messages, reports, and agent responses.
- **Package Downgrades:** Dependencies are never downgraded. Version conflicts
  are resolved via code refactoring.
- **Dead Code:** Unused files and inactive logic layers are deleted immediately.
  Dead code is not commented out. backwards compat is dead code.
- **The Boy Scout Rule:** Pre-existing lint, type, or styling errors in any
  touched file are fixed.
- **Comment Slop:** JSDoc describes current behavior only. Redundant comments
  and historical annotations are not written.
- **Silent Error Swallowing:** Try-catch blocks returning null/undefined/empty
  without logging are forbidden. Every catch logs with structured context. See
  Structured Logging section.
- **Direct Library Imports:** Importing `effect`, `zod`,
  `@supabase/supabase-js`, or `@supabase/ssr` directly is forbidden. The
  centralized import map is used. See The Three-Layer Import Map section.
- **Re-Coercing Supazod:** Writing `z.string()`, `z.number()`, `z.optional()`,
  or any Zod primitive when a supazod schema provides the type is forbidden. The
  generated schemas are trusted absolutely. If supazod is wrong, the generation
  pipeline is fixed — hand-patching is banned.
- **JSON Airlock Abuse:** Treating known-structure data as `jsonb` to avoid
  proper typing is forbidden. Only `offers.metadata` and
  `orders.payment_metadata` are authorized JSONB columns. All other JSONB is
  corrected at the SQL level.
- **Inline Primitives:** Hand-rolled buttons, links, and inputs are forbidden.
  Every `<button>`, `<a>`/`Link`, and `<input>` comes from the primitive store —
  `Button` in `src/components/ui/` and the field primitives in
  `src/components/ui/inputs/` (`Input`, `Dropdown`, `Checkbox`, `Textarea`,
  ...). A component that needs something a primitive lacks extends the primitive
  with a new variant/prop; it never re-styles a raw element inline. Route-level
  components are shells that compose primitives, not places to re-implement
  chrome. The search bar is the canonical shell: its glass pill owns the chrome,
  the nested `Input` is `variant="bare"`.
- **Inline Motion:** Ad-hoc animation is forbidden. Every `Variants` and
  `Transition` is imported from `src/lib/motion.ts` (`fadeInUp`,
  `popoverVariants`, `springTransition`, `drawerSlideVariants`, ...). Components
  never define animation objects inline. If an animation does not exist, extend
  `motion.ts` with a named export and consume it, so motion stays consistent and
  tunable in one place.

### YAGNI and Speculative Coding

- **No Speculative Engineering:** Helper functions, API parameters, component
  states, hooks, and database columns are not written under the assumption of
  future need. Only the minimum code for the current task is built.
- **Primitive Reuse Rule:** Existing UI primitives in `src/components/ui/` and
  shared layout blocks in `src/app/(store)/_components/` are reused or extended.
  Custom elements with duplicate styling are forbidden.
- **Fetcher Extension Rule:** Data requirement changes extend existing fetchers
  in `src/lib/data/` (`@data/*`) via optional parameters. New query functions or
  duplicate fetch files are not created.

<!-- OPENWIKI:START -->

## OpenWiki

This repository uses OpenWiki for recurring code documentation. Start with
`openwiki/quickstart.md`, then follow its links to architecture, workflows,
domain concepts, operations, integrations, testing guidance, and source maps.

The scheduled OpenWiki GitHub Actions workflow refreshes the repository wiki. Do
not hand-edit generated OpenWiki pages unless explicitly asked; prefer updating
source code/docs and letting OpenWiki regenerate.

<!-- OPENWIKI:END -->
