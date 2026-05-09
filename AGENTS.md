# AGENTS.md

- Prefer little code that does more. Reach for mature packages instead of reinventing common solutions.
- Keep modules cohesive, reusable, and easy to share without creating needless file sprawl.
- Breaking changes are acceptable in this repo. Remove dead code instead of adding rollback/backward-compatibility or deprecation layers.
- `node/npx/npm run` is prohibited (unless explicitly required for a specific task), use `bun` at all times.
- Absolutely no downgrading packages or tools for the sake of compatibility with old code. Update old code to be compatible with up-to-date tools and packages.

---

## project.tools

```yaml
language: typescript
pm: bun
format: bun run f # formats changed files only -- NEVER use bun f:all
lint: bun check # combined lint + typecheck
typecheck: bun check # standalone alternative: bunx tsc --noEmit
test: bun test
build: bun run build
iconLib: react-icons/tb
detected: 2026-03-08
```

## project.conventions

```yaml
fileNaming: camelCase (files/modules/components) | PascalCase (exported classes/types) | UPPER_SNAKE_CASE (.env & config.ts constants)
docs: jsdoc # primary language default; actual style is per-file-extension
planDir: .agents/plans/
testDir: tests/
```

**Naming enforcement:** Inconsistencies exist in the codebase -- fix on encounter.

---

## Stack

- Bun + Next.js 16+ App Router (`src/app`) -- no Pages Router patterns
- TypeScript + Tailwind CSS + Framer Motion
- `react-icons/tb` (Tabler icons)
- Supabase SSR + RLS
- Google Sheets sync

---

## Path Aliases

| Alias                     | Target                          | Notes                                                                                  |
| ------------------------- | ------------------------------- | -------------------------------------------------------------------------------------- |
| `@/*`                     | `src/*`                         |                                                                                        |
| `@components/*`           | `src/components/*`              |                                                                                        |
| `@data/*`                 | `src/lib/data/*`                | Server fetchers ONLY. No JSON or static maps.                                          |
| `@app-types/*`            | `types/*`                       |                                                                                        |
| `@lib/*`                  | `src/lib/*`                     | Single shared-code tree. Sub-barrels: `pricing`, `format`, `products`, `slug`, `auth`. |
| `@helpers` / `@helpers/*` | `src/helpers` / `src/helpers/*` | DEPRECATED. Being removed by `homepage-foundation` plan, Phase 1.                      |
| `@utils/*`                | `src/utils/*`                   | DEPRECATED. Being removed by `homepage-foundation` plan, Phase 1.                      |

When adding new shared code, ALWAYS use `@lib/*`. Do not import from `@helpers` or `@utils` in new code.

---

## Structure

- Route code: `src/app` using App Router conventions including route groups `(store)`, `(auth)`, `(admin)`, `(account)`
- Shared types: `types/` -- import via `@app-types/*` only, never scattered through `src/`
- Shared code: `src/lib/` -- one tree, sub-barrels per concern (`pricing`, `format`, `products`, `slug`, `auth`).
- Static editor-owned data: `src/data/` -- JSON, typed maps (hero slides, category images, etc.). Not `src/lib/data/`.
- Server fetchers: `src/lib/data/` -- Supabase queries only.
- Tests: `tests/`
- Store temporary files in project's `.temp/` folder.

---

## Workflow Rules

- Use canonical commands from `project.tools` above. No substitutes.
- Use `bun run build` for production validation when a task requires a build check.
- Update `docs/DESIGN.md` and `docs/product-architecture.md` when architecture, UI patterns, or major data-flow assumptions change.

---

## Database & Schema

- **Supabase is the source of truth.** All schema changes must go through Supabase MCP and include a tested SQL migration in `supabase/migrations/`. Never change schema through code or the Supabase UI without a migration.
- **After schema changes:**

1. Regenerate types: `bunx supabase gen types typescript --project-id "$SUPABASE_PROJECT_REF" --schema public > types/database.ts`
2. Update `docs/database-architecture.md`
3. Update `db-tables` sheet using script `scripts/syncDbTables.ts`, which must first be updated with any new tables, columns, or relationships.

- **After changes to database fields, seeding, or Sheets sync code:** Run `bun syncsheets` (`scripts/sheets.ts`) before marking the phase complete. Keep `scripts/seed.ts` and `scripts/sheets.ts` up-to-date with the current schema.
- Preserve SSR and RLS assumptions when changing auth, data access, or database-facing code.

---

## Testing Conventions

| Category                 | Approach                                                                      |
| ------------------------ | ----------------------------------------------------------------------------- |
| DOM tests                | Testing Library with happy-dom. Shared mocks/utilities from `tests/utils.tsx` |
| Source-analysis tests    | Config, CSS, imports, and page structure validation                           |
| Logic / mock-heavy tests | `mock.module()` for business logic and API/data code                          |

---

## project.imports

```yaml
sharedTree: src/lib/ # single tree for shared code
forbidden:
  - re-exporting the same symbol from multiple barrels
  - splitting one concern (currency, formatting, auth) across two folders
  - importing from @helpers/* or @utils/* in NEW code (deprecated trees)
staticData: src/data/ # editor-owned JSON and typed constants
serverFetchers: src/lib/data/ # Supabase queries only, no JSON
```

## project.components

```yaml
defaultRendering: server
clientWhen:
  - browser-only state (useState/useReducer)
  - effects (useEffect)
  - browser APIs (window, navigator, etc.)
animationPattern: |
  Wrap motion-only animations in <MotionFadeIn> (a thin client child).
  Do NOT mark whole sections client just to fade them in.
errorBoundaries: |
  Only wrap data-fetching/streamed sections in <ErrorBoundary>.
  Static sections (hero, trust strip, sustainability) do NOT need one.
suspense: |
  Only wrap actual async server components or Suspense-aware data sections.
cards: |
  All product/listing cards extend <BaseCard>.
  Pricing logic lives in @lib/pricing/getCardPricing(), never duplicated per card.
```

## project.data

```yaml
contentInDb: |
  Editor-owned content (category images, hero slides, testimonials)
  belongs in the database OR in src/data/, never as a hardcoded TS map
  inside a component file.
parallelize: |
  Multiple independent Supabase calls in a single function MUST run via
  Promise.all. Sequential awaits are a bug unless step N depends on step N-1.
```

## project.copy

```yaml
honesty: |
  Trust badges and homepage claims must match the live policy in
  docs/business/business-plan.md (warranty months, return fees, delivery
  costs). Do not promise what Section 7 contradicts.
preorder: |
  Any homepage that lists products MUST surface the preorder/import
  option somewhere in the page flow (not buried in the footer).
```

## project.skeletons

```yaml
mustCompile: true # broken JSX in skeletons is a real bug
visualParity: |
  Skeletons must match their target component's layout: same grid,
  same aspect ratios, same min-heights, same item count.
pulseRule: |
  Card-level skeletons apply animate-pulse on their root.
  Section-level skeletons (in src/components/home/) do NOT apply
  animate-pulse on their wrapper -- composed cards already pulse.
accessibility: role='status' + aria-label='Loading' on root.
```

## project.docs

```yaml
describeCurrent: |
  Documentation describes current behaviour, not its history.
  Do not reference phase numbers (e.g., "Phase 6c"). When behaviour
  changes, update the doc; do not annotate the change inline.
cspSync: |
  docs/product-architecture.md CSP section and src/proxy.ts must
  stay in sync. Any PR touching either MUST verify the other.
```
