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
  Read this first.
- `wiki/log.md` — Chronological log of knowledge ingestion, updates, and lint
  audits.
- `wiki/roadmap.md` — High-level chronological log of major feature completions
  and milestones.
- `wiki/<topic>.md` — The content pages.

If a page doesn't exist for the topic you need, that is a signal to ingest.

## Operations

### Query

When answering a question that the wiki can resolve:

1. Open `wiki/index.md` and identify candidate pages.
2. Read those pages.
3. Answer using the wiki content. Cite pages using clickable markdown links
   (e.g., "[Product Group Topology](file:///workspaces/pedie/wiki/catalog.md)")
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

### Lint

Proactively check that documentation remains aligned with the codebase:

1. Verify that all file paths and line references mentioned in `wiki/` still
   resolve.
2. Check that named functions, constants, or tables referenced in markdown pages
   actually exist in the code.
3. Prune deprecated files, commented-out logic, and resolve contradictions
   immediately.
4. Append a one-line entry to `wiki/log.md` with the prefix:
   `## [YYYY-MM-DD] lint | <scope>`

### Page conventions

Every markdown file in `wiki/` must adhere to this exact structural format:

- `# [Header Title]`: The main H1 heading of the page.
- `**TL;DR**`: One bold paragraph directly stating the core design decision, API
  signature, or rule.
- `## [Sections]`: Body of the section. Code snippets must go in fenced code
  blocks with language syntax tags. File path references must use
  `relative/path:line` format to enable easy auditing.
- `## See also`: Bulleted list of linked wiki pages with a one-line description
  of the reference.

## Report

All agent tasks operate under a strict state machine to prevent Git
documentation churn. Verbose logs belong in `.gossip/`; milestones graduate to
the `wiki/`.

1. **Gossip Phase (Read-Only/Blueprint):** Brainstorming, architectural audits,
   and execution plans must be written strictly to
   `.gossip/[TASK_NAME]_[PLAN|AUDIT|BLUEPRINT].md`.
2. **Execution Phase (Write/Validate):** Post-task validation summaries
   detailing modified files and test results must be written strictly to
   `.gossip/[TASK_NAME]_REPORT.md`. The literal filename `TASK_REPORT.md` is
   blacklisted.
3. **Milestone Assessment (Roadmap):** Evaluate the completed
   `.gossip/[TASK_NAME]_REPORT.md`. If the task introduces a new feature,
   completes an architectural shift, or resolves a major pipeline, synthesize
   the report into a detailed milestone entry and append it to
   `wiki/roadmap.md`, which serves as a comprehensive living document. Bug
   fixes, refactors, and minor tweaks do not qualify.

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
Never invoke `npm`, `npx`, `yarn`, or `pnpm` under any circumstances.

- Code formatting is executed via `bun run f` which runs `oxfmt --write .`.
- Combined linting and type checking is executed via `bun run check` which runs
  `oxlint` and `tsgo --noEmit`. A build is never considered clean or a task
  complete unless this check ensures `tsgo` reports 0 TypeScript errors,
  `oxlint` reports 0 errors, and `oxlint` reports 0 warnings in the specific
  files touched.
- Testing is run via `bun test` using happy-dom and React Testing Library.
- Production building is validated via `bun run build` which runs next build,
  and must always pass after a milestone is complete.
- Database types and Zod schemas are synced via `bun db types` which calls local
  supabase commands.

### Path aliases

We never use absolute file paths or deeply nested relative imports (e.g.
`../../../../lib/`). Path mappings from `tsconfig.json` must be used
exclusively:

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

### Database and Schema Architecture

- **Local Sandbox First:** All schema modifications, testing, and development
  must occur strictly against the local Supabase container stack
  (`bun db start`). The `.env.development` file is highly volatile and
  automatically managed by `bun db dev-check`; never edit it manually.
- **Remote Data Replication:** To mirror production data locally for testing,
  run `bun db pull` to securely dump and seed remote data into the local
  sandbox.
- **Remote Lockdown:** Executing raw SQL against the remote production database
  or pushing migrations via `supabase db push` is strictly forbidden. Remote
  migrations are applied exclusively via the Supabase GitHub App integration
  upon merging to the main branch.
- **Schema Migrations:** UTC-stamped SQL files located in `supabase/migrations/`
  and applied locally when booting the stack (`bun db start`) or resetting it
  (`bunx supabase db reset`).
- **Type Generation:** Database TypeScript definitions (`types/supabase.ts`) and
  compiled Zod schemas (`types/supazod.ts`) are automatically generated via
  `bun db types`.
- **Domain Validation Schemas:** Written in domain files (e.g.,
  `types/inventory.ts`, `types/crm.ts`) using `.pick()`, `.omit()`, or
  `.extend()` on top of compiled supazod schemas.
- **Storefront Pricing Trigger:** All standard storefront pricing calculations
  must be executed at the database layer using Postgres triggers, writing
  `effective_price_kes` directly to Offer instances in the `listings` table.

### Application, Routing, and Domain Logic

- **Route-Level Co-Location (N >= 2 Rule):** Domain-specific UI components must
  live in private routing folders exactly where they are used (e.g.,
  `src/app/(auth)/auth/_components/signin-form.tsx`). The root `src/components/`
  directory is strictly reserved for universal design primitives shared by 2 or
  more distinct route domains.
- **Directory Separations:** Shared compiled types live in `types/`, UI
  components in `src/components/`, utilities in `src/lib/`, and server-side data
  fetchers in `src/lib/data/`.
- **Fat DB, Dumb UI:** Front-end components and client modules must remain
  completely decoupled from raw database queries. All UI data must conform to
  domain interfaces derived from Zod validation schemas. Raw database rows
  retain snake_case in the UI. UI files and storefront routes must never import
  or couple directly to `Database['public']`.
- **Sourcing Airlock:** Scraped Offer data from external sources are held
  transiently in-memory during Server Actions. They are inserted as `draft`
  Offers for human triage, preventing unverified scraper inputs from polluting
  active catalog tables.
- **Synchronous Actions:** Ingestion and scraping actions run synchronously
  inside Next.js Server Actions using Firecrawl REST calls. External background
  queues, cron jobs, or tasks (like Celery or BullMQ) are strictly forbidden.
- **Strict DRY Compliance:** Never duplicate logic, copy-paste utility routines,
  or write similar-looking code across two files. Shared helper utilities and
  fetch functions must reside strictly inside `@lib/*` or `@data/*`. If similar
  logic is needed in a second location, refactor it into a reusable function in
  `@lib/*`.
- **The Schema.org Standard:** We strictly use globally recognized Schema.org
  e-commerce vocabulary at the database and application levels. We use
  ProductGroup for parent templates, Product for sellable variants, and Offer
  for pricing/availability. Legacy custom terms like 'listing' are strictly
  forbidden to ensure seamless SEO JSON-LD generation and universal PIM naming.

### Testing Conventions

- **Domain-Driven Testing:** Centralized tests are deprecated. Every `.test.ts`
  or `.test.tsx` file must be physically co-located adjacent to the exact source
  file it tests (e.g., `src/app/api/sync/route.test.ts` sitting next to
  `route.ts`).
- **Test Utilities:** `tests/setup.ts` and `tests/utils.tsx` remain at the root
  of the project and should be imported using the `@tests/*` alias.

### Automation Skills

The workspace utilizes custom automation skills defined in `.agents/skills/`.
The agent must execute these slash commands using the rules inside their
respective configurations:

- `/migrate <backup|restore>`: Ephemerally packages configuration, credentials,
  and logs, syncs state to Cloudflare R2, or restores it.
- `/commit`: Automates atomic Git status auditing, conventional staging,
  lowercase commits, linter/test checking, and GitHub PR creation.
- `/scaffold <name>`: Generates Next.js/React UI components enforcing
  Route-Level Co-Location (N >= 2 Rule) and Zod schema composition.
- `/sitemap <pedie|evershop>`: Generates or updates the structural topology JSON
  index for the targeted codebase.

### Strict Anti-Patterns

- **Linter Appeasement Panic:** Bypassing TypeScript checks or lint warnings via
  inline interfaces or compiler bypasses (`any`, `as unknown`, `@ts-ignore`,
  `@ts-expect-error`) is strictly forbidden. Resolve complaints natively by
  composing utility types from `types/supazod.ts` and performing validation via
  `<Schema>.safeParse()`.
- **Type Duplication:** Never duplicate, translate, alias, or redefine
  TypeScript interfaces. Before introducing a new type, audit the `types/`
  folder. Reuse existing types or compose them from `types/supazod.ts`.
- **Floating Promises:** Leaving promises unhandled is prohibited. Prefixing
  async operations with `void` is only permitted for passive UI interaction
  handlers. Critical actions (database writes, Server Actions, Resend dispatch)
  must be awaited or explicitly caught to prevent memory leaks.
- **Emoji Pollution:** Emojis are strictly prohibited in code, comments, plan
  files, commit messages, reports, or agent responses.
- **Package Downgrades:** Never downgrade dependencies. Refactor the code to
  resolve version conflicts rather than rolling back packages.
- **Dead Code:** Delete unused files and deprecated logic layers immediately. Do
  not comment out dead code.
- **Blind Edits:** Never perform edits without auditing. Read files via
  `view_file` or perform directory swept searches before proposing code changes.
- **The Boy Scout Rule:** You must fix pre-existing lint, type, or styling
  errors inside any file you touch.
- **Comment Slop:** Write JSDoc describing current behaviors only. Never write
  redundant comments or historical annotations.
- **Uppercase Git Metadata:** Commit messages and pull request titles must be
  written in strict lowercase (e.g., `fix: resolve rate limiter mock ordering`).

### YAGNI and Speculative Coding

- **No Speculative Engineering:** Never write helper functions, API parameters,
  component states, hooks, or database columns "in case we need them later."
  Build only the minimum code required for the current task.
- **Primitive Reuse Rule:** You must reuse or extend existing UI primitives
  located in `src/components/ui/` and shared layout blocks in
  `src/app/(store)/_components/`. Writing custom elements with duplicate styling
  instead of utilizing the design system is forbidden.
- **Fetcher Extension Rule:** When data requirements change, extend existing
  fetchers in `src/lib/data/` (`@data/*`) with optional parameters rather than
  creating new query functions or duplicate fetch files.
