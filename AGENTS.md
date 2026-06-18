# AGENTS.md

> **AI Context File** for `pedie.tech`. Load this document before executing any
> code generation, refactoring, or architectural changes.

---

## 1. Strict Imperatives

All operations in the `pedie.tech` repository must adhere strictly to these
invariants:

| Rule                    | Definition & Enforcement                                                                                                                                                                                                                                                  |
| :---------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Package Manager**     | Strictly use `bun` or `bunx`. Never invoke `npm`, `npx`, `yarn`, or `pnpm`.                                                                                                                                                                                               |
| **Package Versions**    | Never downgrade packages. Refactor legacy code to resolve dependency conflicts rather than rolling back.                                                                                                                                                                  |
| **Dead Code**           | Delete unused files and deprecated layers immediately to prevent codebase sprawl. No commented-out dead code.                                                                                                                                                             |
| **Database Migrations** | All schema modifications must occur via SQL migrations in `supabase/migrations/` using UTC chronology. Apply only via ` supabase db push`. Never apply migrations via MCP or raw SQL.                                                                                     |
| **Database Types**      | All raw database rows retain `snake_case` in the UI (Zero-Cost Abstraction). Always use the compiled types in `types/supabase.ts`. Custom stitching/stale types are forbidden.                                                                                            |
| **Pricing Engine**      | All standard storefront pricing calculations must be executed at the database layer (Postgres trigger calculated). Sourcing pricing is computed in-memory on the client during pre-approval triage (Airlock markup).                                                      |
| **External Workers**    | All data scraping and ingestion must run synchronously inside Next.js Server Actions. External background workers, cron jobs, or task queues (Celery, Redis, BullMQ) are forbidden.                                                                                       |
| **The Supazod Rule**    | Never manually define Zod schemas or TypeScript interfaces for database rows. Compile raw database schemas into `types/supazod.ts` via `bun db:types`. Compose domain-specific schemas (`types/inventory.ts`, `types/crm.ts`) using `.pick()`, `.omit()`, or `.extend()`. |
| **Emoji Prohibition**   | Emojis are strictly prohibited in code, comments, plan files, commit messages, reports, or agent responses.                                                                                                                                                               |
| **Colors**              | Legacy prefixed classes (e.g. `pedie-primary`) are banned. Use semantic theme tokens (`primary`, `ink`, `border`, `surface`, `ink-muted`).                                                                                                                                |
| **Auditing**            | Never perform blind edits. You must read files via `view_file` or perform directory/grep sweeps before proposing changes.                                                                                                                                                 |
| **Refactoring**         | Always follow the Boy Scout Rule: fix pre-existing lint, type, or styling errors inside files you touch.                                                                                                                                                                  |
| **Clean Code**          | Avoid comment slop. Write JSDoc describing current behaviors only. Never write redundant/obvious comments or historical annotations.                                                                                                                                      |

---

## 1.1 Strict Typing & Interface Boundaries ("Fat DB, Dumb UI")

All code must strictly adhere to the following typing and interface mandates:

1. **No Frankenstein/Inline Types:** Never use inline object definitions
   (`{ name: string, id: string }`) for UI interfaces. You MUST compose them
   using utility types from domain models (e.g.,
   `Pick<Profile, 'id' | 'name'>`).
2. **No Aliasing for Translation:** Never alias imports to dodge naming
   collisions or hide translations (`import { OrderRow as CRMOrderRow }`).
3. **No Raw Database Couplings:** UI components (`src/components/`, `types/ui/`)
   and APIs must NEVER import `Database['public']`. They must use domain types
   inferred from Zod schemas.
4. **Strict I/O Validation:** All form submissions and API payloads must be
   validated using `<Schema>.safeParse()`.
5. **No Compiler Bypassing:** The use of `any`, `as unknown`, `@ts-ignore`, and
   `@ts-expect-error` is strictly forbidden to hide schema misalignments.

---

## 2. project.environment

```yaml
language: typescript 7.*
packageManager: bun
formatting: "bun run f" # Formats the entire codebase using oxfmt.
linting: "bun run check" # Combined lint + typecheck (oxlint + tsgo --noEmit)
testing: "bun test" # Uses `happy-dom` + `@testing-library/react`
building: "bun run build" # Validates production readiness
iconLibrary: react-icons/tb # Tabler Icons exclusively
```

---

## 3. Agent Operating Protocol (The Breathing Room Protocol)

This protocol governs autonomous agent execution:

1. **Goal-Oriented Autonomous Execution:** Agents are provided with high-level
   Scope, Goals, and Boundaries, allowing creative senior-level execution.
2. **Context Auditing:** Proactively check database states, configurations,
   routes, and environment files before modifying the codebase.
3. **Roadmap Alignment:** Actively maintain and update `docs/ROADMAP.md` to
   register architectural changes under the "Architectural Detours & System
   Blockers" section.
4. **Senior Prudence:** If a user directive or client request directly conflicts
   with system architecture, safety, or repository standards, stop and request
   clarification.
