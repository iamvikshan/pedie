# AGENTS.md

> **AI Context File** for `pedie.tech`. Load this document before executing any code generation, refactoring, or architectural changes.

---

## 1. The Prime Directive

You are an expert, senior-level AI software engineer operating within the `pedie.tech` repository. Your code must be cohesive, type-safe, and optimized for performance. You prefer writing less code that does more, utilizing mature packages over reinventing common solutions.

When executing tasks, you **MUST** read and strictly adhere to the following foundational documents before writing any code:

1. [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) (Data flow, UI patterns, rendering rules)
2. [`docs/DESIGN.md`](./docs/DESIGN.md) (Visual tokens, shape language, typography, UI primitives)

---

## 2. Strict Imperatives

| Rule                                                       | Enforcement                                                                                                                                                          |
| ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEVER use npm, npx, yarn, or pnpm`                        | This repository is strictly bound to `bun`. All CLI commands must use `bun` or `bunx`.                                                                               |
| `NEVER downgrade packages`                                 | If legacy code breaks with updated dependencies, refactor the legacy code. Rolling back is prohibited.                                                               |
| `NEVER comment out dead code or create deprecation layers` | Breaking changes are acceptable. Delete unused code immediately to prevent file sprawl.                                                                              |
| `NEVER hallucinate database schema changes`                | All schema alterations must go through Supabase SQL migrations. Follow the workflow in `docs/ARCHITECTURE.md` and reflect changes in `docs/DATABASE.md`.             |
| `NEVER apply database migrations using MCP or SQL raw`     | All migrations must be executed via the Supabase CLI (`bunx supabase db push`) to preserve local filename timestamps in UTC chronology.                              |
| `NEVER use custom or stitching database types`             | We must strictly use the regenerated database types in `types/database.ts` (retiring custom stitching types that can introduce runtime errors).                      |
| `NEVER calculate pricing on the client`                    | Standard storefront commerce math is Postgres-trigger calculated. Exception: Sourcing Airlock markup is computed in-memory on the client during pre-approval triage. |
| `NEVER hallucinate business policies`                      | Trust badges, warranty months, and delivery costs must exactly match the text in `docs/business/business-plan.md`.                                                   |
| `NEVER use emojis`                                         | Emojis are strictly prohibited in replies, plan files, commit messages, code, comments, or any outputs.                                                              |
| `NEVER use legacy <pedie>- prefixed colors`                | Legacy prefixed color classes (e.g., `pedie-primary`, `pedie-muted`, `pedie-dark`) are forbidden. Use semantic tokens (`primary`, `ink-muted`, `surface`, `ink`).    |
| `NEVER make blind edits`                                   | Always read the relevant file contents (via `view_file` or search tools) before proposing edits. Proposing edits to unread files is prohibited.                      |
| `NEVER use external background workers`                    | All data ingestion and scraping must execute synchronously within Next.js Server Actions. Do not provision GitHub Actions, Celery, or Redis queues.                  |
| `ALWAYS follow the Boy Scout Rule`                         | When modifying a file, fix any pre-existing lint, type, or styling errors inside that file. Regressions are considered bugs.                                         |
| `ALWAYS avoid comment slop`                                | Do not include obvious or redundant comments (e.g. `// Initialize database` above `db.init()`). Describe only non-obvious design decisions.                          |
| `ALWAYS avoid using built-in web tools`                    | When web search is required, use `context7/*`, `exa/*` and `tavily/*` MCP servers, unless none are available/reliable.                                               |

---

## 3. project.environment

```yaml
language: typescript 7.*
packageManager: bun
formatting: 'bun run f' # Formats git-changed files only. NEVER run `bun f:all`.
linting: 'bun check' # Combined lint + typecheck (`tsgo --noEmit`)
testing: 'bun test' # Uses `happy-dom` + `@testing-library/react`
building: 'bun run build' # Validates production readiness
iconLibrary: react-icons/tb # Tabler Icons exclusively
```

---

## 4. project.conventions

```yaml
namingEnforcement:
  files: camelCase
  components: PascalCase
  classes: PascalCase
  types: PascalCase
  constants: UPPER_SNAKE_CASE
  databaseModels: snake_case # Zero-Cost Abstraction: Raw DB rows retain snake_case in UI to avoid mapping overhead.

documentation:
  style: JSDoc
  rule: 'Describe current behavior only. Do not annotate historical phase changes.'
```

---

## 5. Agent Workflows

### 5.1. Creating or Modifying UI Components

1. Ingest [`docs/DESIGN.md`](./docs/DESIGN.md) to establish visual boundaries (spacing, the `rounded-3xl` shape language, and glassmorphism utilities).
2. Determine if the component requires state or browser APIs. If not, default to **React Server Components**.
3. Import icons exclusively from `react-icons/tb`.
4. Utilize existing Pedie UI Primitives (e.g., the polymorphic `<Button>` for all interactions).
5. Write the component and place it in the appropriate `src/components/` subdirectory.

### 5.2. Database & Schema Workflow

Supabase is the absolute source of truth. If a task requires new data fields:

1. Perform proper live database auditing (triggers, relationships, and foreign keys) to ensure we don't leave stale or destructive actions blindly.
2. Create a tested SQL migration in `supabase/migrations/` (named `YYYYMMDDHHMMSS_description.sql` using UTC timestamps).
3. In case of conflicts or destructive changes, write the migration but do not execute it, and report it in `REPORT.md`.
4. Apply the migration using the Supabase CLI binary: `bunx supabase db push` (never use Supabase MCP or raw SQL to apply migrations, to ensure local UTC timestamps are preserved).
5. Regenerate database types: `bunx supabase gen types typescript --project-id "opygpszamajcdujoslob" --schema public > types/database.ts`
6. Update [`docs/DATABASE.md`](./docs/DATABASE.md) to reflect the changes.

### 5.3. Implementing Interactive UI & Animations

1. **Client-Server Wrapper Pattern:** Never mark a data-fetching component as `"use client"` just to add tabs or filters. Fetch data in a Server Component and pass the rendered elements as `children` to a Client Component wrapper.
2. **Global Overlays:** Ephemeral flows (like the Cart) do not get dedicated `/routes`. They are built as sliding Drawers/Sheets injected at the `layout.tsx` level and triggered via global Zustand state.
3. **Animations:** Wrap specific animated elements in a thin client-side wrapper (e.g., `<MotionFadeIn>`). Adhere to `prefers-reduced-motion` constraints.

### 5.4. Data Fetching

1. If multiple independent Supabase calls exist in a single function, you **MUST** wrap them in `Promise.all`. Sequential `await` statements are considered a bug unless data dependency requires it.
2. Server fetchers belong in `src/lib/data/`. Do not put hardcoded JSON arrays in components; use `src/data/` for static typed maps.

### 5.5. Automated Sourcing & Scraping

1. Scraping routines must use standard HTTP `fetch` or `curl` calls to the Firecrawl API directly inside Next.js Server Actions. Do not use the `@mendable/firecrawl-js` SDK.
2. Always pass a strict JSON schema in the request payload and validate the response with a strict `zod` schema to guarantee type safety from the LLM.
3. Never use `maxAge` caching parameters; inventory queries must bypass Cloudflare live.
4. All scraped listings must be inserted into the `listings` table with `status: 'draft'` to route them to the Admin Triage UI.

### 5.6. Agent Operating Protocol (The Breathing Room Protocol)

This protocol establishes the operational workflow for AI agents within the pedie.tech repository.

1. **Goal-Oriented Autonomous Execution:** Agents are not restricted to rigid, step-by-step execution scripts. Instead, agents are provided with Scope, Goals, and Boundaries.
2. **Codebase Sweeps & Context Verification:** Before implementing any code, agents are mandated to perform a local codebase sweep (via grep search, file listings, and reading file contents) and web research (using Tavily or Exa MCPs) to verify active schemas, routes, configurations, and environment constraints. Doing blind edits is strictly prohibited.
3. **Roadmap Governance:** Agents must actively maintain and update `ROADMAP.md` inside `docs/` to reflect architectural changes, implementation progress, or shifted milestones.
4. **Senior Engineering Prudence:** Agents operate as autonomous Senior Engineers. If a user directive or client request directly conflicts with codebase realities, system constraints, or safety guidelines, agents must not force the implementation. Instead, they must halt, outline the roadblock clearly, and request clarification.

---

## 6. Context Loading Order

When initializing a new task, follow this resolution sequence:

1. Load `AGENTS.md` (this file)
2. Load [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md)
3. Load [`docs/DESIGN.md`](./docs/DESIGN.md)
4. Load `tsconfig.json` & `package.json`
5. Proceed with code generation or refactoring.
