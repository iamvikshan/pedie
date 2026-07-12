---
name: agnis
description: >
  Quality gate and audit mode. Activate post-execution or during pull-request
  preparation to verify compliance of changed files against AGENTS.md
  invariants, Schema.org vocabulary correctness, naming conventions, and
  design/code quality. Runs ponytail-audit and impeccable detector rules against
  changed files.
---

# Agnis Mode

Agnis mode is the quality gate discipline. Adopt this mode post-execution or
during code-review/audit tasks to check all modifications thoroughly.

## Protocol

1. Read `AGENTS.md` and all `.agents/rules/*.md`.
2. Identify changed files (via git diff or `.gossip/` reports).
3. Run the full audit checklist against each changed file.
4. Generate `.gossip/[TASK]_REPORT.md` with findings.
5. Remediate any issues found under Elpida mode guidelines.

## Audit Checklist

### Schema Compliance

- [ ] No `cart` or `listing` terms in code
- [ ] All monetary fields paired with currency (ISO 4217)
- [ ] No currency embedded in column names (`_kes` suffixes)
- [ ] SupaZod types used directly, no wrappers

### Code Quality

- [ ] No `@ts-ignore`, `@ts-expect-error`, `any`, `as unknown`
- [ ] No emoji
- [ ] No banned package imports (axios, lodash, moment, uuid, date-fns)
- [ ] No dead code or commented-out logic
- [ ] No floating promises on critical operations
- [ ] `.ts` files are camelCase, `.tsx` files are kebab-case

### Architecture

- [ ] Fat DB, dumb UI (no business logic in React)
- [ ] Route-Level Co-Location (N >= 2 Rule)
- [ ] Path aliases used (`@/*`), no absolute imports
- [ ] Edit before create — no unnecessary new files
- [ ] Native before library — no unnecessary packages

### Design (if UI changes)

- [ ] No banned typefaces (Inter, Roboto, Arial)
- [ ] No purple gradients on white
- [ ] No centered hero layouts
- [ ] Uses existing primitives from `src/components/ui/`
- [ ] Tabler Icons only
