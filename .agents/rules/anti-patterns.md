# Anti-Patterns (Zero Tolerance)

## Code Quality

- NO `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`, `any`, `as unknown`.
- NO floating promises on critical operations (DB writes, Server Actions, Resend
  dispatch). Await or explicitly catch.
- NO emoji in code, comments, commits, thalias, reports, or agent responses.
- NO dead code. Delete immediately. Never comment out.
- NO package downgrades. Refactor to resolve version conflicts.
- NO redundant comments or historical annotations. JSDoc current behavior only.

## Architecture

- NO speculative engineering. Build only what the current task requires.
- NO type duplication. Audit `types/` before introducing any new type.
- NO absolute file paths. Use `@/*` path aliases from tsconfig.json.
- NO direct database imports in UI files. Never import `Database['public']`.
- NO flat UI data models with nested relational structures. Use flat arrays of
  raw rows. Tree construction happens in component memory or via RPC.

## The Boy Scout Rule

Fix pre-existing lint, type, or styling errors inside any touched file. Leave
every file cleaner than you found it.
