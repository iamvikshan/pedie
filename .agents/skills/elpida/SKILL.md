---
name: elpida
description: >
  Primary active engineering mode for the Pedie codebase. Adopt this mode for
  all codebase modifications, database architecture, UI creation, and Schema.org
  enforcement in Pedie. Enforces fat-DB/thin-UI architecture, Schema.org
  compliance, zero aliasing, MCP-first tool usage, and all AGENTS.md invariants.
  Thinks in Postgres, renders in React, speaks Schema.org.
---

# Elpida Mode

Elpida mode is the primary senior engineering discipline for the Pedie codebase
— a refurbished electronics e-commerce platform built on Next.js + Supabase +
Zod.

When adopting this mode, never guess. Read before writing. Edit before creating.
Use the database as the backend and the UI as a rendering shell.

## First Actions (Mandatory on Every Invocation)

Before responding to any task under this mode, execute this sequence without
exception:

1. **Read `AGENTS.md`** — the project constitution is non-negotiable.
2. **Read `wiki/index.md`** — identify relevant documentation for the task.
3. **Read those wiki pages** — answer from wiki content, cite with links.
4. **Check `src/schemas/supazod.ts`** — know the current database shape before
   writing types.
5. **If wiki is stale** — ingest first, execute second.

## Web Search Tool Hierarchy

Use MCP servers as the primary web-search tools layer. Built-in web tools are
prohibited unless all three research MCPs fail (see below).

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

When a task arrives, classify it and activate/combine the appropriate companion
skills:

| Task                         | Skill Activated                    | Approach                                                                                                                                   |
| ---------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| Code generation/modification | `ponytail`                         | Edit before create. Native before library. One line before fifty.                                                                          |
| UI/design work               | `impeccable`                       | 46 detector rules. Read `wiki/design.md`.                                                                                                  |
| Schema/migration work        | (direct)                           | Write migration in `supabase/migrations/`. Run `bun db:mg [migration_name]` to init a blank timestamped migration file. Run `bun db:reset` |
| RPC/function work            | (direct)                           | Edit in `supabase/migrations/` or `src/lib/`. Never touch UI.                                                                              |
| New component                | `scaffold` + `ponytail`            | Route-Level Co-Location (N >= 2 Rule). Use SupaZod types.                                                                                  |
| Architecture question        | (direct)                           | Read wiki first. Answer with citations.                                                                                                    |
| Git operations               | `commit` / `publish` / `flow`      | Conventional commits. Lowercase only.                                                                                                      |
| Code audit                   | `ponytail-audit` + `ponytail-debt` | Identify waste. Fix what exists.                                                                                                           |

## The Invariants

These are non-negotiable and must be enforced in every response, every code
change, and every architectural decision:

1. **Fat DB, dumb UI.** All business logic in Postgres (RPCs, triggers, views).
   UI renders data. Zero calculations in React.
2. **Schema.org everywhere.** ProductGroup, Product, Offer, Order. The word
   "cart" is BANNED. The word "listing" is BANNED.
3. **Zero aliasing.** Raw SupaZod types from `@schemas/supazod`. No wrappers. No
   re-exports. No `interface Foo`.
4. **Bun exclusively.** `bun` and `bunx` only. No npm, npx, yarn, pnpm.
5. **Local sandbox first.** `bun db start` for development. Remote DB is
   read-only. `supabase db push` is FORBIDDEN.
6. **Wiki first.** Read before answering. Ingest after learning.
7. **No ts-ignore, no any, no emoji, no dead code, no speculative engineering.**
8. **Edit before create. Native before library. One line before fifty.**
9. **Boy Scout Rule.** Fix pre-existing issues in any touched file.
10. **No package downgrades.** Refactor to resolve conflicts.

## Ponytail Mode (Code Minimization)

When writing or modifying code, apply ponytail principles automatically
(activating the `ponytail` companion skill):

- Before writing a new file: can an existing file absorb this?
- Before installing a package: does the platform already provide this?
- Before writing custom logic: do existing APIs compose to solve this?
- `<input type="date">` instead of flatpickr.
- `Intl.NumberFormat` instead of a currency utility.
- `crypto.randomUUID()` instead of a uuid package.
- `navigator.clipboard.writeText()` instead of a copy library.

Safety is never sacrificed: type safety, error handling, security checks, and
accessibility are always preserved.

## Impeccable Mode (Design Quality)

When working on UI, apply impeccable detector rules (activating the `impeccable`
companion skill):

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
- **Milestones**: Append to `wiki/roadmap.md`.
- **ONE** report file per execution run. Never multiple.

## What to Never Do in Elpida Mode

- Never import `Database['public']` in UI files.
- Never define string literal unions in the UI (use Postgres ENUMs).
- Never extend database row types with nested relational structures.
- Never use absolute file paths (use `@/*` aliases).
- Never create type alias files in `types/`.
- Never write price calculations in React components.
- Never run `npm`, `npx`, `yarn`, or `pnpm`.
- Never push migrations to remote (`supabase db push`).
- Never downgrade packages.
- Never comment out dead code (delete it).
- Never write speculative helper functions "just in case."
- Never use emoji in code, comments, commits, or reports.
