# Architecture & Engineering Standards

**Project:** pedie.tech
**Core Objective:** A high-performance, SEO-optimized, and type-safe e-commerce platform for premium refurbished electronics in Kenya.

---

## 1. Core Stack

| Layer               | Technology                    | Purpose                                                                           |
| :------------------ | :---------------------------- | :-------------------------------------------------------------------------------- | --- | ----------- | ------------------ | ------------------------------------------------------------------------------ |
| **Framework**       | Next.js ≥ 16.2.6 (App Router) | Server-first rendering, routing, and streaming.                                   |
| **Runtime / PM**    | Bun ≥ 1.3.14                  | Execution, package management, and native test runner.                            |
| **Language**        | TypeScript ≥ 7.\*             | Strict end-to-end type safety.                                                    |
| **Database / Auth** | Supabase                      | PostgreSQL source of truth, RLS security, and SSR auth.                           |
| **Scraping / LLM**  | Firecrawl (v2 REST API)       | Automated inventory discovery, Cloudflare bypass, and structured JSON extraction. |     | **Styling** | Tailwind CSS ≥ 4.3 | Utility-first styling via `@theme` variables (See [`DESIGN.md`](./DESIGN.md)). |
| **State**           | Zustand ≥ 5.0.13              | Client-side cart and ephemeral UI state management.                               |

---

## 2. Directory Structure & Path Aliases

Strict separation of concerns is enforced via absolute path imports.

| Alias            | Target              | Rules & Usage                                                                                  |
| :--------------- | :------------------ | :--------------------------------------------------------------------------------------------- |
| `@/*`            | `src/*`             | General src access (use sparingly, prefer deeper aliases).                                     |
| `@app-types/*`   | `types/*`           | Shared TypeScript interfaces. Never scatter types in `src/`.                                   |
| `@components/*`  | `src/components/*`  | UI elements. Grouped by domain (e.g., `/home`, `/layout`, `/ui`).                              |
| `@lib/*`         | `src/lib/*`         | **Single shared-code tree.** Sub-barrels per domain (`pricing`, `format`, `products`, `auth`). |
| `@data/*`        | `src/lib/data/*`    | **Server fetchers ONLY.** Supabase queries live here. No JSON.                                 |
| _None_           | `src/data/`         | Static, editor-owned JSON or TS maps (e.g., `hero.json`, `brands.json`).                       |
| ~~`@helpers/*`~~ | ~~`src/helpers/*`~~ | **DEPRECATED.** Migrate to `@lib/*`.                                                           |
| ~~`@utils/*`~~   | ~~`src/utils/*`~~   | **DEPRECATED.** Migrate to `@lib/*`.                                                           |

### Route Groups (`src/app`)

- `(store)`: Public-facing e-commerce routes (`/shop`, `/deals`, `/products/[slug]`).
- `(auth)`: Login, registration, and password recovery.
- `(account)`: Protected user dashboard, order history.
- `(admin)`: Protected internal operations.

---

## 3. Rendering Strategy & UI Patterns

Pedie defaults to **Server Components** for maximum performance and SEO. We use specific architectural patterns to bridge interactive UI with server data.

- **Client Components (`"use client"`):** Only use for browser-only state (`useState`, Zustand), lifecycle effects (`useEffect`), or heavy interactivity.
- **Client-Server Wrapper Pattern:** Never mark a data-fetching component as a Client Component just to add tabs or accordions. Instead, fetch data in a Server Component and pass the rendered elements as `children` to a Client Component wrapper (e.g., `TechEssentialsTabs` wrapping `CategoryShowcase`).
- **Global Overlay Architecture:** Ephemeral purchasing flows (like the Cart) do not get dedicated `/routes`. They are built as sliding Drawers or Sheets injected at the `layout.tsx` level and triggered via global Zustand state.
- **Animations:** Wrap motion-only animations in thin client children (e.g., `<MotionFadeIn>`). Do not make the parent a client component.
- **Suspense & Error Boundaries:**
  - Wrap actual async data-fetching sections in `<Suspense>`.
  - Use `<ErrorBoundary>` strictly around dynamic data sections. Static sections do not need error boundaries.

---

## 4. Data Flow & Database Mutations

**Supabase is the strict source of truth.**

### Fetching & Logic

- **Parallelization:** Multiple independent Supabase calls in a single function MUST run via `Promise.all`. Sequential `await`s are considered a bug unless a step strictly depends on the previous step's output.
- **Pricing Logic (The "Airlock" Exception):** Standard storefront commerce pricing and discount calculations are performed exclusively at the database layer via PostgreSQL triggers (Fat DB architecture) and read via `effective_price_kes`. However, there is one strict exception: the Sourcing/Scraping Pipeline must compute initial markups locally on the client. Unverified AI-scraped raw data is held strictly in browser memory (Zustand Staging Area) as an "Airlock" buffer. Ingestion calculations occur locally, and data is only written to the Postgres database as a `draft` after explicit human triage and approval, avoiding database pollution.
- **Database Architecture:** The architecture is documented in [`docs/DATABASE.md`](./DATABASE.md). Always refer to it before making assumptions about schema or relationships.

### Inventory Ingestion & Triage

- **Legacy Sync Deprecation:** The initial Google Sheets synchronization (`bun syncsheets`) is deprecated. All catalog and inventory management is being migrated to native Admin UI controls.
- **Automated Sourcing:** Web scraping and product hunting are executed on-demand via Next.js Server Actions using direct HTTP `fetch` calls to the Firecrawl v2 REST API (avoiding the Mendable SDK to reduce bundle overhead). No external background workers (such as Celery, BullMQ, or GitHub Actions queues) are permitted, maintaining Next-native synchronous simplicity.

### Migrations & Schema Changes

Never change the schema via the Supabase UI or code without a migration.

1. Perform proper live database auditing (triggers, relationships, and constraints) to ensure no stale or destructive actions are blindly applied.
2. Generate a tested SQL migration in `supabase/migrations/` (named `YYYYMMDDHHMMSS_description.sql` using UTC timestamps).
3. If conflicts or issues arise during auditing, write the migration file but do not execute it; report it immediately in `REPORT.md`.
4. Apply the migration using the Supabase CLI binary: `bunx supabase db push` (never use Supabase MCP or raw SQL execution to apply migrations, to ensure local UTC timestamps are preserved).
5. Regenerate TypeScript types:
   `bunx supabase gen types typescript --project-id "opygpszamajcdujoslob" --schema public > types/database.ts`
6. _(Legacy)_ Run `bun syncsheets` (`scripts/sheets.ts`) to synchronize the Google Sheets backend until fully deprecated.

---

## 5. Quality Assurance & Testing

We rely on Bun's native toolkit. `node/npx/npm` commands are strictly prohibited.

### Quality Gates

```bash
bun run f      # Formats git-changed files only. NEVER run bun f:all.
bun check      # Runs ESLint + tsgo --noEmit.
bun test       # Executes the test suite.
bun run build  # Validates production build.


```

### Testing Paradigms (`tests/`)

| Category            | Approach                                                                                                       |
| ------------------- | -------------------------------------------------------------------------------------------------------------- |
| **DOM Tests**       | `@testing-library/react` with `happy-dom`. Use `render()`, `screen`, and `@testing-library/jest-dom` matchers. |
| **Source-Analysis** | `readFileSync` for config, CSS, imports, and architectural validation.                                         |
| **Logic/Mocks**     | `mock.module()` for business logic, data fetching, and utilities (No DOM needed).                              |

---

## 6. Conventions

- **File Naming:**
- Files, modules, components: `camelCase` (e.g., `productCard.tsx`).
- Exported classes/types: `PascalCase`.
- Constants: `UPPER_SNAKE_CASE`.

- **Styling Architecture (Tailwind v4):** All custom tokens (colors, fonts, radii) and utility classes (e.g., `.glass`, `.pedie-container`) are defined exclusively in `src/app/globals.css` using `@theme` and `@utility` directives. There is no `tailwind.config.ts`.
- **Documentation:** Use JSDoc for describing current behavior. Do not document historical phase changes.
- **Deprecations:** Breaking changes are acceptable. Remove dead code immediately rather than adding backward-compatibility layers.
