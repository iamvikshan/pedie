---
name: check
description:
  Run and drive `bun check` (oxlint + tsgo type-check) to green in the Pedie
  codebase. Covers the active-migration scoping (.eslintignore /
  tsconfig.dev.json), the recurring lint/type error classes, the sanctioned
  exactOptionalPropertyTypes cast pattern, and the useCallback + early-return
  Rules-of-Hooks pitfall. Use whenever the user says "bun check", "fix the
  lint/type errors", "make the build green", or asks to lint/type-check Pedie.
---

# Pedie Quality Checks (`bun check`)

`bun check` is the combined gate: `bun lint && bun types`. It fails fast — if
`oxlint` (stage 1) errors, `bun types` (stage 2,
`tsgo --project tsconfig.dev.json --noEmit`) never runs. So the realistic loop
is: **fix lint first, THEN the type errors that were previously hidden
surface.**

## The loop

1. Run `bun check` from repo root (`/workspaces/pedie`).
2. Read errors top to bottom. Lint errors reference file:line with a rule id
   (e.g. `react-perf(jsx-no-new-function-as-prop)`, `eslint(complexity)`,
   `typescript(prefer-nullish-coalescing)`).
3. Fix ALL lint errors. `oxlint` exits non-zero with any error → `bun types` is
   still skipped.
4. Re-run. Now `tsgo` runs and may surface `TS23xx` errors that lint was
   masking. Fix those.
5. Repeat until `bun check` exits 0 with "Found 0 warnings and 0 errors" and no
   `tsgo` output.

Do NOT stop after lint passes. A green lint means nothing until `tsgo` also
passes.

## Active-migration scoping (READ THIS)

During the active UI migration, CI is intentionally scoped. The paths actually
checked are narrower than the whole repo:

- `tsconfig.dev.json` extends `tsconfig.json` and `exclude`s admin, auth, and
  several store pages (orders, account, privacy, quality, repairs, trade-in,
  layout.tsx, page.tsx, globals, the UI primitives dir under
  `src/components/ui`).
- `.eslintignore` mirrors this: it ignores `src/components`, whole
  `src/lib/admin` tree, and a long list of API/routes — UNLESS re-included by
  negated `!` lines (e.g. `!src/app/(store)/**`,
  `!src/components/ui/glass-drawer.tsx`).

Consequence: fixes you make only need to satisfy the **active** (non-ignored)
paths. Do not "clean up" tombstoned/ignored files as part of a `bun check` task
unless the user asks — AGENTS.md explicitly says those are temporary during
migration. If a file isn't in the checked set, `bun check` will never report it,
so don't chase phantom coverage.

## Recurring error classes and the canonical fix

See `references/bun-check-error-cookbook.md` for a copy-paste mapping of every
error observed in this codebase to its exact fix. Highlights:

### 1. `react-perf(jsx-no-new-function-as-prop)` — inline handler in JSX

Wrap the handler in `useCallback` (the codebase-wide convention — `useCallback`
is used in 40+ components). Import `{ useCallback }` from `"react"`.

**PITFALL — Rules of Hooks:** if the component has an early conditional `return`
(e.g. a "Sold Out" guard) BEFORE the handler is defined, you MUST hoist the
`useCallback` ABOVE that early return. Defining it after a conditional return
calls the hook conditionally → breaks the Rules of Hooks at runtime. Also drop
module imports from the dep array (e.g. `addOrderItem` from `@lib/actions/...`
is a stable binding; `react-hooks/exhaustive-deps` will flag it as an
unnecessary dependency).

### 2. `eslint(complexity)` — function exceeds max complexity (15)

Reduce cyclomatic complexity to ≤15. Prefer extracting a small helper that
removes duplicated branches (this also satisfies DRY / AGENTS.md). In
`src/lib/data/filters.ts`, `parseCatalogParams` dropped from 16→15 by extracting
an `addMultiValues(param, key)` helper that collapsed four identical
`if (param) filters[key] = splitUniqueValues(param)` branches.

### 3. `typescript(prefer-nullish-coalescing)` — `x || undefined`

Replace `||` with `??` when the left side is `T | undefined` (e.g.
`query || undefined` → `query ?? undefined` where `query: string | undefined`).
`??` only short-circuits on `null`/`undefined`, not `""`/`0`/`false`, so it's
safe for args that may legitimately be empty string. Note the trailing comma:
`replace_all` on `query || undefined,` will miss the one-liner
`query || undefined }` form — fix both shapes.

### 4. `TS2379` under `exactOptionalPropertyTypes` — `cleanArgs` Partial vs native Args

`cleanArgs(...)` returns `Partial<{ p_search_query: string | undefined }>`. When
passed to an RPC helper typed with the native `Database["public"]["Functions"]`
Args, TS rejects `string | undefined` (the native field is `string` with
`exactOptionalPropertyTypes`). The **sanctioned** fix (already used by sibling
call sites in `src/lib/data/search.ts`) is to cast through the native Args type:

```ts
const args = cleanArgs({
  p_search_query: query ?? undefined,
}) as Database["public"]["Functions"]["get_facet_counts"]["Args"]
```

Per AGENTS.md: for RPC _inputs_ use the native client `Args` type, not
handwritten wrappers. Reuse this EXACT cast shape — do not invent a new bypass
(`any`, `as unknown`). The cast is the established pattern in this file, so it
is not a violation of the "no linter-appeasement bypass" rule; it is the
approved Input/Output boundary idiom.

## Hard rules from AGENTS.md that apply here

- No `any`, `as unknown`, `@ts-ignore`, `@ts-expect-error` to silence checks.
  Resolve natively (composition from `src/schemas/supazod.ts` or the Args cast).
- Strict DRY: extract helpers instead of copy-pasting branches.
- Don't touch ignored/tombstoned files as part of a `bun check` pass.
- Commit/PR messages lowercase; this skill is about fixing, not committing.

## Verification

After fixes, the command is simply:

```
cd /workspaces/pedie && bun check
```

Expect exit 0, lint "0 warnings and 0 errors", and no `tsgo` error lines. If you
want extra confidence, `bun run build` (next build) is the milestone gate, but
`bun check` is the fast inner loop.
