# Pedie Core — Project Instructions for Agents

This is the codebase for the refurbished electronics e-commerce platform built
on Next.js + Supabase + Zod. All operations, modifications, and developments
must adhere strictly to the protocols defined in this document.

## Read the wiki first

A curated wiki for this codebase lives in `wiki/`. Before answering
architectural questions, creating database tables, or making non-trivial
modifications to data pipelines, read the relevant wiki page or pages. The wiki
is the fast source of truth for how the system handles pricing, condition
grading, inventory, and order fulfillment.

- `wiki/index.md` — Sitemap catalog of all wiki pages with one-line summaries.
  Read this first to locate the right file.
- `wiki/log.md` — Chronological log of ingestion, updates, and lint audits.
- `wiki/<topic>.md` — the content pages.

If a page doesn't exist for the topic you need, that is a signal to ingest.

## Operations

### Query

When answering a question that the wiki can resolve:

1. Open `wiki/index.md` and identify candidate pages.
2. Read those pages.
3. Answer using the wiki content. Cite pages using clickable markdown links
   (e.g. "[Product Group Topology](file:///workspaces/pedie/wiki/catalog.md)")
   so the user can easily review the documentation.
4. If the wiki content is outdated relative to the code, proceed to Ingest.

### Ingest

When the user explains a non-obvious aspect of the codebase, or when you
investigate an unfamiliar subsystem and the answer is worth keeping:

1. Discuss the key takeaways with the user inline.
2. Decide whether the knowledge belongs in an existing wiki page or warrants a
   new one. Update or create the page in `wiki/` following the formatting
   conventions.
3. Update `wiki/index.md` if a new page was added or a description changed.
4. Append a one-line entry to `wiki/log.md` with the prefix:
   `## [YYYY-MM-DD] ingest | <topic>`
5. When updating `wiki/roadmap.md`, enforce a strict 254-line limit. If
   appending new data exceeds 254 lines, you must manually evict the oldest
   entries into `.archive/roadmap-archive.md`.

### Lint

Proactively check that documentation remains aligned with the codebase:

1. Verify that all file paths and line references mentioned in `wiki/` still
   resolve.
2. Check that named functions, constants, or tables referenced in markdown pages
   actually exist in the code.
3. Prune deprecated files, commented-out logic, and resolve contradictions
   between pages immediately.
4. Append a one-line entry to `wiki/log.md` with the prefix:
   `## [YYYY-MM-DD] lint | <scope>`

### Report

Verbose execution progress and post-task validation summaries must NEVER be
written to tracked wiki files. After completing an execution prompt, output your
detailed progress summary strictly into an untracked `.gossip/TASK_REPORT.md`
file. Tracked historical logging is restricted entirely to one-line entries in
`wiki/log.md` and milestone updates in `wiki/roadmap.md`.

## Page conventions

Every markdown file in `wiki/` must adhere to this exact structural format:

- Header Title. The main heading of the page.
- TL;DR. One bold paragraph directly stating the core design decision, API
  signature, or rule.
- Sections. Body of the section. Code snippets must go in fenced code blocks
  with language syntax tags. File path references must use `relative/path:line`
  format to enable easy auditing.
- See also. Bulleted list of linked wiki pages with a one-line description of
  the reference.

## Pedie quick reference

### Stack

- Runtime: Bun version 1.3.14 or greater.
- Framework: Next.js version 16 (App Router) using React 19.
- Database: Supabase (PostgreSQL) with generated TypeScript definitions.
- State: Zustand client-side stores for global overlays.
- Styling: Tailwind CSS version 4 + PostCSS with semantic theme tokens.
- Mail: Resend REST API for transactional emails.
- Icons: Tabler Icons exclusively (`react-icons/tb`).

### Environment and commands

We use Bun as our runtime and package manager. Always invoke `bun` or `bunx`.
Never invoke `npm`, `npx`, `yarn`, or `pnpm` under any circumstances. Code
formatting is executed via `bun run f` which runs `oxfmt --write .`. Combined
linting and type checking is executed via `bun run check` which runs `oxlint`
and `tsgo --noEmit`. Testing is run via `bun test` using happy-dom and React
Testing Library. Production building is validated via `bun run build` which runs
next build. Database types and Zod schemas are synced via `bun db types` which
calls local supabase commands.

### Path aliases

We never use absolute file paths or deeply nested relative imports (e.g.
`../../../../lib/`). Path mappings from `tsconfig.json` must be used
exclusively:

```json
{
  "@/*": ["./src/*"],
  "@app-types/*": ["./types/*"],
  "@lib/*": ["./src/lib/*"],
  "@components/*": ["./src/components/*"],
  "@data/*": ["./src/lib/data/*"]
}
```

### File and folder conventions

- Schema Migrations: UTC-stamped SQL files located in `supabase/migrations/` and
  applied locally via `bun db sync` or `supabase start`. Applying migrations
  directly to remote environments via `supabase db push` is strictly forbidden.
- Database TypeScript Types: Automatically compiled into `types/supabase.ts`.
- Compiled Zod Schemas: Automatically compiled into `types/supazod.ts` from
  database schemas.
- Domain Validation Schemas: Written in domain files (e.g. `types/inventory.ts`,
  `types/crm.ts`) using `.pick()`, `.omit()`, or `.extend()` on top of compiled
  supazod schemas.
- Directory separations: Shared compiled types live in `types/`, UI components
  in `src/components/`, utilities in `src/lib/`, and server-side data fetchers
  in `src/lib/data/`.

### Core architectural invariants

- Local Sandbox First: All database schema modifications, seed tasks, and
  migration tests must occur strictly against the local Supabase container
  stack. Never run raw SQL updates or modifications against the live production
  database ref. Always boot the container stack (`bun db`), reset the sandbox
  (`supabase db reset` or `bun db sync`), compile types locally
  (`bun db types`). Pushing migrations to remote staging/production environments
  using `supabase db push` is strictly forbidden. Remote staging and production
  database migrations are applied exclusively via the Supabase GitHub App
  integration when code is merged to the main branch.
- Fat DB, Dumb UI: Front-end components and client modules must remain
  completely decoupled from raw database queries. All UI data must conform to
  domain interfaces derived from Zod validation schemas. Raw database rows
  retain snake_case in the UI. UI files and storefront routes must never import
  or couple directly to `Database['public']`.
- Storefront Pricing Trigger: All standard storefront pricing calculations must
  be executed at the database layer using Postgres triggers, writing
  `effective_price_kes` directly to Offer instances in the `listings` table.
- Sourcing Airlock: Scraped Offer data from external sources are held
  transiently in-memory (the Airlock) during Server Actions. They are inserted
  as `draft` Offers for human triage, preventing unverified scraper inputs from
  polluting active catalog tables.
- Synchronous Actions: Ingestion and scraping actions run synchronously inside
  Next.js Server Actions using Firecrawl REST calls. External background queues,
  cron jobs, or tasks (like Celery or BullMQ) are strictly forbidden.
- Strict DRY compliance: Never duplicate logic, copy-paste utility routines, or
  write similar looking code across two files. Shared helper utilities and fetch
  functions must reside strictly inside `@lib/*` or `@data/*`. If similar logic
  is needed in a second location, refactor it into a reusable function in
  `@lib/*`.
- The Schema.org Standard: We strictly use globally recognized Schema.org
  e-commerce vocabulary at the database and application levels. We use
  ProductGroup for parent templates, Product for sellable variants, and Offer
  for pricing/availability. Legacy custom terms like 'listing' are strictly
  forbidden to ensure seamless SEO JSON-LD generation and universal PIM naming.

### Common pitfalls

- Emojis in files: Emojis are strictly prohibited in code, comments, plan files,
  commit messages, reports, or agent responses.
- Package downgrades: Never downgrade dependencies. Refactor code to resolve
  version conflicts rather than rolling back packages.
- Dead code: Delete unused files and deprecated logic layers immediately. Do not
  comment out dead code.
- Blind edits: Never perform edits without auditing. Read files via `view_file`
  or perform directory swept searches before proposing code changes.
- Boy Scout refactoring: Always fix pre-existing lint, type, or styling errors
  inside files you touch.
- Obvious comments: Avoid comment slop. Write JSDoc describing current behaviors
  only. Never write redundant comments or historical annotations.

### Common mistakes

- API schema bypassing (Linter Appeasement Panic): Bypassing typescript checks
  or lint warnings by defining transient inline interfaces or using compiler
  bypasses (`any`, `as unknown`, `as any`, `@ts-ignore`, `@ts-expect-error`).
  Resolve complaints by composing utility types from compiled schemas in
  `types/supazod.ts` and performing validation checks using
  `<Schema>.safeParse()`.
- Type Redefinition and Duplication: Never duplicate, translate, alias, or
  redefine TypeScript interfaces or types. Before introducing a new interface or
  type, you must audit the `types/*` folder to ensure it does not already exist.
  Reuse existing types or compose them from `types/supazod.ts`.
- Floating Promises: Leaving promises unhandled. Prefixing async operations with
  `void` is only permitted for passive UI interaction handlers (such as panel
  toggles). Critical actions (database writes, Server Actions, Resend email
  dispatches) must be awaited or explicitly caught to avoid memory leaks and
  connection pool exhaustion.
- Database leaking to components: Leakage of raw database rows past the data
  fetching layer. UI components must strictly consume domain interfaces derived
  from Zod schemas, keeping database specifics isolated within server data
  fetchers inside `src/lib/data/`.

## Doing work in this repo

To run developer actions, execute these Bun commands:

- Start development server: `bun dev`
- Run linting and type checks: `bun run check`
- Format the entire codebase: `bun run f`
- Execute test suites: `bun test`
- Build for production: `bun run build`
- Synced Supabase types: `bun db types`
