# CI & Contract Gates Blueprint

> **Base branch:** `feat/payment-hardening` (PR #455, stacked on
> `feat/hono-effect-api` PR #454)  
> **Target branch:** `chore/ci-contract-gates`  
> **Goal:** Enforce database, schema, OpenAPI, and client contract invariants
> automatically in local dev and CI—renaming `package.json`'s `"check"` script
> to `"gates"` to preserve native `bun check`—and generate Kotlin DTOs and Ktor
> clients directly from `/api/openapi.json`.

## Branch Topology & Stacked PR Plan

```text
main
 └─ feat/offer-card-db          (PR #168: offer-level PLP views & sale_price)
     └─ feat/offer-card-ui      (PR #169: supazod numeric coercion, offer cards, type boundary)
         └─ feat/hono-effect-api        (PR #454: Hono + Effect core, /api/* migration, duplicate cleanup)
             └─ feat/payment-hardening  (PR #455: full payment normalization, 2-phase RPCs, webhook sigs, outbox)
                 └─ chore/ci-contract-gates (this PR: gates rename, db lint, pgTAP, drift gates, Kotlin codegen)
```

## Chunked Execution Plan

### Chunk 1: Script Rename (`check` → `gates`) & Docs Alignment

- **`package.json`:** Rename `"check": "bun lint && bun check && bun guards"` to
  `"gates": "bun lint && bun check && bun guards"` so native `bun check` remains
  available unshadowed in development.
- **Docs & Hooks Audit:** Update `AGENTS.md` (and `CLAUDE.md` symlink),
  `README.md`, `openwiki/quickstart.md`, and `openwiki/operations/runbooks.md`
  references from `bun run check` to `bun run gates`, and verify `.husky/*`,
  `.github/workflows/*`, and `scripts/*` have no stale `bun run check` /
  `bun check` invocations.

### Chunk 2: Database Lint, View Security & pgTAP Test Suite

- **Schema & Security Gates (`scripts/db/`):**
  - Run `supabase db lint --level error` against the local/ephemeral database.
  - Add a SQL/script check verifying every `public` view sets
    `security_invoker = true` and every `SECURITY DEFINER` function sets
    `SET search_path = ''` and logs before `RAISE EXCEPTION`.
- **pgTAP Database Tests (`supabase/tests/`):**
  - Add `supabase test db` (pgTAP) coverage for `payment_attempts` partial
    unique index, `init_payment_attempt` / `complete_payment_attempt` /
    `settle_payment_attempt` state transitions & lock ordering,
    `paid_refund_required` quarantine + stock restoration (`stock_restored_at`
    idempotency), `claim_payment_outbox` lease reclamation, and
    `reserve_receipt_resend` / `release_receipt_resend` token-scoped cooldowns.

### Chunk 3: Type, SupaZod & OpenAPI Drift Gates

- **OpenAPI Snapshot & Drift Check:**
  - Export `/api/openapi.json` deterministically via a script (e.g.,
    `scripts/openapi/export.ts`) into a tracked snapshot.
  - Add a CI/local drift gate running `types/supabase.ts`,
    `src/schemas/supazod.ts`, and OpenAPI snapshot generation followed by
    `git diff --exit-code` so un-regenerated schema or API contract changes fail
    loudly.

### Chunk 4: Kotlin DTO & Ktor Client Codegen + CI Wiring

- **Kotlin / Ktor Codegen:**
  - Generate verbatim Kotlin `@Serializable` DTOs and Ktor client endpoints from
    `/api/openapi.json` (with drift check).
- **CI Integration (`.github/workflows/`):**
  - Wire the contract, pgTAP, db lint, and drift gates into GitHub Actions
    (keeping `code-health.yml` advisory report intact and adding strict
    contract-gate checks).

## Verification Gates

- `bun run f` (`oxfmt --write .`)
- `bun run gates` (`bun lint && bun check && bun guards`)
- `bun test`
- `bun run build`
- `supabase db lint --level error` & `supabase test db` (Chunk 2+)
- `git diff --exit-code` on generated types, SupaZod schemas, OpenAPI snapshot,
  and Kotlin artifacts (Chunk 3+)
