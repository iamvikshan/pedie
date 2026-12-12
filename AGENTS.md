> [!IMPORTANT]
>
> **ACTIVE DEVELOPMENT: admin Layer (elpida).**
>
> - **Sources of Truth:** Database schema (`src/schemas/supazod.ts`), backend
>   utility layer (`src/lib/admin`),
>   [openwiki/architecture/admin.md](./openwiki/architecture/admin.md), and the
>   [ROADMAP.md](./ROADMAP.md).
> - **Ignored Contexts:** Account layer (`src/app/_account`) is entirely out of
>   scope.
> - **Zero Aliasing Rule:** UI components consume raw database row types (e.g.
>   `PublicVwStorefrontPlpRow`) or strict generic subsets. Legacy wrapper types
>   (`Listing`, `Product`) are forbidden.

# Pedie Core — Project Instructions for Agents

Refurbished electronics e-commerce platform built on Next.js + Supabase + Zod +
EffectJS. All operations and development adhere to the protocols below.

## Operations

### Query

1. Read `openwiki/INSTRUCTIONS.md` and `openwiki/index.md`, identify candidate
   pages.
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
     test logs from `bun run gates` and `bun test`, code review self-audits, and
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
  `getOffers`, `createBag`, `deleteOrder`). Verbose names like
  `getFilteredOrdersJson` are forbidden.
- **React components:** `PascalCase`, including ones local to a file. JSX
  resolves a lowercase tag to a DOM element, so `<stackTrack />` renders an
  unknown HTML tag rather than the component — the case IS the call.
- **Constants:** `UPPER_SNAKE_CASE`.
- **Database objects:** `snake_case`.

### Stack

| Layer     | Technology                                                                                 |
| --------- | ------------------------------------------------------------------------------------------ |
| Runtime   | Bun ≥ 1.4.5                                                                                |
| Framework | Next.js 16 (App Router), React 19                                                          |
| Database  | Supabase (PostgreSQL) with generated TypeScript defs                                       |
| Errors    | Effect-TS at the data boundary                                                             |
| State     | Zustand client-side stores for global overlays                                             |
| Styling   | Tailwind CSS v4 + PostCSS with semantic theme tokens                                       |
| Mail      | Resend REST API                                                                            |
| Icons     | Tabler (`@tabler/icons-react`) in our code; `lucide-react` only inside vendored primitives |

#### Vendored primitives

`src/components/ui/**` (plus `src/hooks/use-media-query.ts`) is **not our
code**. It is copied verbatim from the coss registry with
`bunx --bun shadcn@latest add @coss/<name>`, and re-copied when we take a newer
version — so any edit made there is erased by the next `--overwrite`.

- **Do not restyle or refactor a vendored file to match our conventions.** The
  lint overrides for that folder are deliberate: icon source, `type` vs
  `interface`, react-perf and complexity are all switched off there. Enforcing
  them buys nothing and costs a re-fight on every adoption.
- **Icons are not first class.** Icons ship _inside_ primitives (`select`,
  `toast`, `pagination`, `dialog`, `drawer`, `menu`, and `spinner`, which
  `Button` depends on), so a Tabler-only rule would mean rewriting every
  primitive on every adoption. Primitives keep the lucide chrome they ship with;
  our own code stays on Tabler. `components.json`'s `iconLibrary` does NOT
  rewrite third-party registries — verified, it leaves lucide imports alone.
- **The registry under-declares its dependencies.** Primitive JSON lists only
  `@base-ui/react` while the files import `lucide-react`, so that package is one
  WE install.
- **Adoption is a checklist, not one command.** See
  `openwiki/architecture/shadcn-migration.md` → _Adopting a primitive_: check
  the name for a collision first, then port anything the CSS wormhole swallowed,
  then re-apply the `pedie:`-marked patches, then run the gates.
- **Behaviour is gated by colocated tests, not by the linter.** That is what
  caught coss silently dropping `Button`'s `shape` variant. Types still apply:
  `bun types` covers these files.

#### First-party particles

`src/components/particles/**` is OURS, and it is where a composition goes when
the registry has no equivalent. `components/ui` stays reserved for vendored
primitives — a component that is not a coss primitive does not belong there,
even temporarily, because a name collision on the next `shadcn add` silently
overwrites it.

- A particle COMPOSES primitives; it does not reimplement them. Before writing
  one, check the registry (`https://coss.com/ui/r/registry.json`).
- Anything with real behaviour needs a colocated test. Gate the CONTRACT, not
  the class list: assert that content survives, that state lands, and that
  keyboard paths work. A test asserting a utility class breaks on every
  legitimate restyle while proving nothing.
- Current particles: `carousel` and `carousel-indicator` (the two controls every
  carousel needs), `drawer-shell` (the shared side/bottom sheet), `media-frame`
  (fixed-ratio image slot), `animated-tab-slider` (a known Tabs imposter,
  scheduled for replacement).

### Environment and commands

Bun is the required runtime and package manager. `npm`, `npx`, `yarn`, and
`pnpm` are banned. `node` api (e.g `node:fs`) is forbidden.

| Command         | Purpose                                                              |
| --------------- | -------------------------------------------------------------------- |
| `bun run f`     | Code formatting via `oxfmt --write .`                                |
| `bun run gates` | Lint + type check                                                    |
| `bun test`      | Testing via happy-dom + React Testing Library + Playwright           |
| `bun run build` | Production build validation (`next build`), must pass post-milestone |
| `bun db types`  | Sync database types and Zod schemas via local supabase commands      |

**Never `--no-verify`.** A failing hook is a finding, not an obstacle. If a gate
misbehaves for environmental reasons rather than because the code is wrong, fix
the environment — sandbox-specific toolchain setup is in
`.agents/skills/pedie/SKILL.md`.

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

| Need                                                                    | Import from                                      | Forbidden source        |
| ----------------------------------------------------------------------- | ------------------------------------------------ | ----------------------- |
| RPC arguments and return types                                          | `types/supabase`                                 | `@supabase/supabase-js` |
| Zod schemas for parsing/validating                                      | `@schemas/supazod`                               | `zod`                   |
| Effect, tagged errors, `queryEffect`, `rpcEffect`, `validatedRpcEffect` | `@lib/effect`                                    | `effect`                |
| Supabase client instance                                                | `@lib/supabase/server` or `@lib/supabase/client` | `@supabase/supabase-js` |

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
  applied via `bun db start` or `bunx supabase db reset`. **Generate the stamp,
  never invent one:** `date -u +%Y%m%d%H%M%S`, which is exactly what
  `supabase migration new` does. A hand-picked stamp is a guess at an ordering
  the whole history depends on, and a round one (`...090000`) collides with the
  next person who guesses the same slot.
- **Applying a migration through the Supabase MCP diverges the history.**
  `apply_migration` stamps the version from the server clock and the name from
  its own argument, so it records neither the filename nor the version in
  `supabase/migrations/`, and re-applying an edited file adds another row rather
  than replacing one. The schema ends up right and the ledger ends up wrong. Use
  it for eph iteration if you like, but the run is not done until you hand over
  the `supabase migration repair` list: every MCP-recorded version marked
  `reverted`, and the real filename versions marked `applied`.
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
  - **The Intentional JSONB Exception:** Four columns are authorized `jsonb`
    with dynamic shapes: `offers.metadata`, `payment_attempts.raw_payload`,
    `payment_outbox.payload`, and `unmatched_mpesa_callbacks.raw_payload` (plus
    `collections.promo` as an interim declared exception until migrated to typed
    SQL columns). These require runtime Zod validation. All other `jsonb`
    columns are corrected to known structure at the SQL level — `any`,
    `unknown`, and ad-hoc Zod schemas in TypeScript are forbidden.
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

**HTTP / Server boundary pattern (bridge Effect to plain results):**

```typescript
import { Effect, Exit, Cause, rpcEffect } from "@lib/effect"

export async function addOrderItem(orderId: string, offerId: string) {
  const exit = await Effect.runPromiseExit(
    rpcEffect(supabase, "add_to_draft_order", {/* args */}),
  )
  if (Exit.isFailure(exit)) {
    return { success: false, error: Cause.pretty(exit.cause) }
  }
  return { success: true, data: exit.value }
}
```

(In Hono API routes, use `runEffectOrThrow` from `@server/effectHttp`.)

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
- **Synchronous Actions:** Ingestion and scraping run synchronously inside
  Next.js Server Actions via Firecrawl REST calls. External background queues,
  cron jobs, and tasks (Celery, BullMQ) are forbidden.
- **Strict DRY Compliance:** Duplicated logic, copy-pasted routines, and
  similar-looking code across files are forbidden. Shared helpers and fetch
  functions reside in `@lib/*` or `@data/*`. Similar logic in a second location
  is refactored into a reusable function.
- **The Schema.org Standard:** Globally recognized Schema.org e-commerce
  vocabulary is used at database and application levels. ProductGroup for parent
  templates, Product for sellable variants, Offer for pricing and availability,
  Order for purchase lifecycle.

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
  `any`, `as unknown`, or `@ts-ignore` is forbidden. Complaints are resolved by
  composing utility types from `src/schemas/supazod.ts` and validating via
  `<Schema>.safeParse()`.
- **Comments describe the code that is here.** Never what it replaced, never
  what was tried first, never what the old version did. Enforced by
  `pedie/no-archaeology`. Such a note cannot be checked against anything, so it
  rots silently and outlives every reader able to correct it — and naming a
  discarded approach plants it, leaving the next person to hold two designs and
  an agent to read the rejected one as live context. State the behaviour and the
  constraint that produced it ("`last:snap-end` is required with peek: a
  narrowed item cannot reach `snap-start` at maximum scroll"), not the history
  ("this used to be `snap-start` and broke"). `openwiki/log.md` is the audit
  trail for the change itself. This is the same instinct as taking no backward
  compat, no aliases and no shims: if something should not exist, do not mention
  it — say what should exist, and why.
- **Suppressions name what they suppress.** A suppression is occasionally the
  honest answer, for a third-party type we do not control or a primitive we are
  scheduled to replace. It is never a way to make a complaint go away. Enforced
  by `pedie/require-scoped-suppression`:
  1. **Name the exact error.** `@ts-expect-error TS2379 <what it says>`, and
     `oxlint-disable-next-line <rule>`. A bare directive suppresses whatever the
     next line happens to produce, so when the compiler's answer changes it
     silently keeps hiding the new one. Not hypothetical: the code reported on
     the Refine data provider drifted from `TS2445` to `TS2379`, the directive
     then looked unused, it was deleted, and the build went red.
  2. **Scope it to one line.** File-wide `eslint-disable` / `oxlint-disable` and
     `@ts-nocheck` are banned. A whole-file escape hatch stops being read as a
     suppression and starts being read as permission, which is how hand-written
     schemas ended up inside `@schemas` to get out from under `no-ad-hoc-zod`. A
     genuinely file-shaped exemption is an `overrides` entry in
     `.oxlintrc.jsonc`, named and scoped to exact paths, where review can see
     it.
  3. **Say why, adjacently.** Every suppression carries
     `// INTENTIONAL: <reason>` in the same unbroken run of comment lines. The
     reason is the point: without it nobody can tell a deliberate escape from an
     abandoned one, so the next reader either deletes it or copies it.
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
- **JSON `any`/ `unknown` Abuse:** Treating known-structure data as `jsonb` to
  avoid proper typing is forbidden. Only `offers.metadata`,
  `payment_attempts.raw_payload`, `payment_outbox.payload`, and
  `unmatched_mpesa_callbacks.raw_payload` (plus `collections.promo` as an
  interim declared exception until migrated to typed SQL columns) are authorized
  JSONB columns. All other JSONB is corrected at the SQL level.
- **`src/components/ui/` is reserved for primitives.** It is the **only** place
  allowed to build chrome from scratch — raw elements, tinted status surfaces,
  pills, pulse placeholders. That reservation is what makes the rule below
  enforceable, so nothing else may live there (colocated tests beside a
  primitive are fine).
- **Inline Primitives:** Hand-rolled buttons, links, and inputs are forbidden.
  Every `<button>`, `<a>`/`Link`, and `<input>` comes from the primitive store —
  `Button` in `src/components/ui/` and the field primitives in
  `src/components/ui/inputs/` (`Input`, `Dropdown`, `Checkbox`, `Textarea`,
  ...). A component that needs something a primitive lacks extends the primitive
  with a new variant/prop; it never re-styles a raw element inline. Route-level
  components are shells that compose primitives, not places to re-implement
  chrome.
- **Inline Imposters:** an imposter is a hand-rolled element duplicating a
  primitive the store already owns — a `div` dressed as an alert, a `span`
  dressed as a badge, an `animate-pulse` block dressed as a skeleton, a native
  `<details>` dressed as an accordion. They are how a design system rots: each
  looks harmless, and none inherit the primitive's tokens, a11y wiring or
  variants. Enforced by `pedie/no-inline-alert`, `no-inline-badge`,
  `no-inline-skeleton`, `no-stretched-button`, `no-button-as-container`, plus
  `react/forbid-elements` for native `details`/`summary`/`dialog`.
- **Never dismantle a primitive to reshape it.** `w-full`/`flex-1` on a Button
  is forbidden — buttons size to their content and alignment is the parent's
  job. `h-auto`/`p-0`/`block`/`text-left` stacked on a Button means you wanted
  `variant="link"`, or you wanted a `Card`/`Accordion` and reached for the wrong
  component. Fighting a primitive with utilities is always a composition bug:
  the Button base keeps `whitespace-nowrap` and centring, which silently breaks
  text wrapping inside anything you wrap with it.
- **Motion:** ad-hoc animation is forbidden, with one boundary that matters.
  **CSS transitions own primitive state** — Base UI drives enter/exit through
  `data-state`/`data-open` attributes, and framer cannot drive those, so those
  transitions live in the primitive's own classes. **`src/lib/motion.ts` owns
  content choreography** — every `Variants` and `Transition` for page and
  content motion is a named export there (`fadeInUp`, `popoverVariants`,
  `springTransition`, `drawerSlideVariants`, ...). Components never define
  animation objects inline; if one is missing, extend `motion.ts` and consume
  it.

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

<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may
all differ from your training data. Read the relevant guide in
`node_modules/next/dist/docs/` (resolved from this file's directory; in
monorepos the `next` package may not be visible from the repo root) before
writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at
`node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a
diff only re-creates the uncommitted change; committing it with your work keeps
the tree clean.

<!-- END:nextjs-agent-rules -->
