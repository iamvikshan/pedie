---
name: pedie
description: >
  Orientation and execution playbook for the Pedie codebase
  (github.com/iamvikshan/pedie) — a production-grade refurbished-electronics
  storefront for Kenya on Next.js 16 App Router, React 19, Supabase/Postgres,
  Bun, Zod (SupaZod), and Effect-TS. Codifies the non-negotiable laws
  (fat-DB/dumb-UI, no client math, no stubs, two-bag model), the three-layer
  import map, the toolchain, idempotent forward-migration rules and recipes,
  git/PR/release mechanics (including the GitLab-sync "release ghost" rule), the
  money/payment model, a known-bug ledger (incl. the PayPal approval-URL 502),
  and the current frontier.
tags:
  # domain
  - pedie
  - ecommerce
  - storefront
  - refurbished-electronics
  - kenya
  # payments
  - mpesa
  - m-pesa
  - paypal
  - payments
  - checkout
  - gateway
  # stack
  - nextjs
  - react
  - supabase
  - postgres
  - bun
  - zod
  - supazod
  - effect-ts
  # tooling
  - oxlint
  - playwright
  - openwiki
  - tsgo
  # concepts
  - schema-org
  - fat-db
  - migrations
  - idempotent
  - two-bag-model
---

# Pedie Execution Skill

Orientation + execution playbook for
[github.com/iamvikshan/pedie](https://github.com/iamvikshan/pedie) (owner:
iamvikshan). Load before touching the repo.

Use whenever designing, developing, migrating, auditing, or reviewing anything
in the Pedie repo — schema/migrations, storefront UI, checkout/payments, config,
or the `openwiki/` docs. Load it at the start of any Pedie session to inherit
the execution strategy, rules, toolchain, and current-state context before
making changes.

Read next, in order: `openwiki/quickstart.md` -> `ROADMAP.md` -> `AGENTS.md`
(symlinked as `CLAUDE.md`) -> `DESIGN.md`.

---

> [!IMPORTANT] **Staleness convention.** This doc carries a dated state
> snapshot. The "Context" and "Current frontier" sections are point-in-time
> (last refreshed 2026-07-24). Before trusting them, re-ground:
>
> 1. Run `github__list_commits` on `main` (and on the active branch).
> 2. Read the head of `ROADMAP.md` + `openwiki/log.md`.
> 3. Check `package.json` version and any open PRs.
>
> The laws, architecture, toolchain recipes, and gotchas below are stable; the
> frontier/version/PR numbers drift.

## Context

Pedie is a shipping product on its third revision — internally "3.0" (a live 2.0
exists at pedie.tech; this codebase restarts versioning at `v0.0.0-alpha.x`). It
is NOT a PoC/MVP: nothing "for now", no scaffolding left behind. Refurbished
electronics for Kenya (KES display, M-Pesa-first, PayPal for USD). Owner steers
all product/design decisions; never re-litigate locked decisions (`ROADMAP.md`
-> "Locked Decisions", currently 1-57).

### State snapshot (2026-07-24)

Owner intent — the version line is `alpha.0` -> `alpha.1` (shipped) -> **cutting
`v0.0.0-alpha.2` now** (PR #132) -> `alpha.3` = the admin back office (elevated
above the storefront revamp now that e2e checkout works). `package.json` reads
`0.1.0`; any non-alpha numeric tags/releases (`v0.1.x`, `v0.2.x`, ...) are
auto-release-workflow ghosts the owner cleans manually — NOT milestones, even
where they surface as ROADMAP rows.

`alpha.1` (e2e guest storefront) shipped; `#128`/`#129` merged. Active branch
`fix/payment-identity` = PR `#132` — payment identity + secure guest-order
claims, PLUS the alpha.2 reliability/polish plate landed this session:

- **One consolidated receipt email**, rebranded onto `DESIGN.md` tokens (was an
  off-brand dark template — "looked like a separate shop"), from a real
  reply-able domain (`support@pedie.tech`, no `noreply`). The YAGNI
  OrderConfirmation flow was deleted.
- **Durable delivery:** `after()` (from `next/server`) so sends survive
  serverless teardown (they were fire-and-forget and never arrived); bounded
  retry; Resend idempotency key; a `notification_log` outbox; and a customer
  "resend receipt" action with cooldown + per-order cap.
- **RLS-independent receipts:** the "Unknown Product" bug was a
  `security_invoker` view + a sold-out offer (`quantity 0`) hidden from the
  guest by `offers_public_read` RLS (admin/email bypassed RLS, so the email
  looked right). Fixed by snapshotting `product_name`/`listing_sku` onto
  `order_items` (trigger + backfill; `vw_order_items` COALESCEs the snapshot).
  Then the admin-client receipt fallback was removed (RLS-only), reducing
  admin-client surface now that snapshots make receipts self-sufficient.
- **PAV RLS fix** (attribute visibility join), **killswitch "temporarily
  unavailable" notice** + **auth-disabled** confirmation/email (no
  sign-in/create while accounts are off), **official M-Pesa/PayPal marks**
  everywhere (footer, hero strip, checkout — never the custom text pills) + the
  **Lipa na M-Pesa** pay button, a reusable **`SearchField`** primitive, and
  **PayPal capture order-binding** hardening.

All greptile/pullfrog review threads to date are resolved. Ephemeral + prod DBs
carry the payment-identity snapshot; the new forward migrations
(`notification_log` outbox, order-item snapshot + resend cap, PAV visibility
fix) are applied to the ephemeral. HEAD drifts as pullfrog pushes auto-fix
commits — **always `git fetch` + fast-forward and re-read reviews before every
push.**

## The Laws (non-negotiable)

1. **Fat DB, dumb UI.** Postgres computes every amount, label, badge, and CTA;
   the client renders verbatim. NO client-side math — not deposits, discounts,
   USD conversion, or derived availability. If the UI needs a value, a view/RPC
   emits it. (`calculateDeposit` + money constants were deleted; don't
   reintroduce.)

2. **No affixes on DB identifiers.** No `pedie_` prefix, no `_kes`/`_usd`
   suffix. (`deposit_amount_kes` was a smell that got reconciled to
   `amount_due_now`.)

3. **No stubs, fallbacks, back-compat shims, or "for-v0" workarounds in product
   code.** Long-term-correct or deleted. (The trust-page "Coming Soon" stubs
   were a one-off, owner-approved link-integrity exception.)

4. **No Mercy.** Delete dead code, deprecated wrappers, legacy layers on sight.
   The old admin under `src/app/_admin/*` is deprecated, retained for reference
   only — the Phase 8 admin is a FULL ground-up rebuild, NOT based on the PoC,
   no bias toward its shape.

5. **Decision 44 — vocabulary.** Pre-checkout = "Bag" everywhere (labels, ARIA,
   store names, component names). "Order" only for post-checkout entities.

6. **Decision 49 — no dead links.** Every `href` resolves or the element is
   removed.

7. **Decision 57 — provenance never leaks.** `source`/`source_url` are internal
   for standard/preorder offers; customer-facing only as affiliate CTAs.

8. **Two-bag model (Decision 56).** Standard and preorder never mix; one bag of
   each may coexist; each checks out independently at `/checkout?orderId=`.
   `add_to_bag` is `ON CONFLICT (order_id, offer_id) DO NOTHING` (one-of-one
   inventory; repeat add is a no-op, never increments qty).

9. **Variant selector order:** Condition -> Storage -> Color. Condition +
   Storage persistent (always show all family options); Color dependent (only
   colors valid for the selected duo; unavailable hidden; current selection's
   swatch always visible). PDP selection is fully client-state (no route
   change); CTA flips to "Remove from bag" when the offer is already bagged.

10. **Boy-scout Effect-TS.** Any touched data file moves onto `@lib/effect`
    patterns.

11. **Colocated tests.** `*.test.ts` beside sources; Playwright
    `*.spec.ts`/`*.seo.spec.ts` beside routes; even migrations may carry a
    colocated `*.sql.test.ts`.

## New / reinforced rules (2026-07-23)

- **Idempotent migrations — enforced.** Every migration must be safely
  re-runnable over the same DB with no error and no drift. Use
  `CREATE TABLE/INDEX IF NOT EXISTS`, `ADD COLUMN IF NOT EXISTS`,
  `CREATE OR REPLACE FUNCTION/VIEW`, `DROP ... IF EXISTS` before a typed
  recreate, and guard enum/constraint/policy/trigger creation with existence
  checks (`DO $$ BEGIN IF NOT EXISTS (...) THEN ... END IF; END $$;` or
  `pg_type`/`pg_policies`/`information_schema` lookups). Data backfills must be
  conditional (`WHERE NOT EXISTS`/`ON CONFLICT DO NOTHING`). Never assume a
  clean slate.

- **`openwiki/*` maintenance.** `openwiki/` is a code wiki (`architecture/`,
  `domain/`, `operations/`, + quickstart/log/tree/index) produced by the
  `openwiki` tool. In this codespace, the `openwiki` CLI is available at
  `/usr/local/bin/openwiki` — use `openwiki code --update --print` as a
  fire-and-forget background task per AGENTS.md protocol. Agents may also edit
  `openwiki/*` markdown directly to keep it current when the generator output is
  stale. Keep pages grounded in real repo structure + git history.

- **Release "ghosts" — DO NOT clean tags/releases.** A two-way GitHub<->GitLab
  mirror (`sync.yml`, `iamvikshan/gitsync`, push + 12h cron + release-published)
  restores any tags/releases you delete on one side. Deleting them once cost a
  release run (they came back mid-build). Per ROADMAP, agents ignore
  workflow-generated release refs and never perform tag/release cleanup — the
  owner manages those manually. Only cut a release when the owner directs it,
  via a `[vX.Y.Z]` or `[release: vX.Y.Z]` directive in the HEAD commit.

- **Preparing `v0.0.0-alpha.2` + force-push on noise.** The next owner-intended
  release is `alpha.2`. The release workflow (and its GitLab mirror) can push
  release commits/bumped tags to main at any time. If that noise lands ahead of
  a branch you're building or merging, reconciling may require a force push
  (`git push --force-with-lease`) — this is the owner's usual move when merging,
  done deliberately to keep the noise out of the branch's real history. If
  you're asked to merge a branch, be prepared to force-push rather than
  absorbing a release/bump commit into the branch. Never "fix" the divergence by
  deleting tags/releases (the mirror restores them).

- **Near-term priority (owner-stated):** fix the PayPal bug -> final storefront
  revamp vs Pedie 2.0 (conform strictly to `DESIGN.md` tokens; use the
  already-defined fonts/colors — no ad-hoc typography or palette; fix
  deviations) -> admin area, high priority (ground-up, no-mercy, unbiased
  rebuild; today the owner configures everything via Supabase Studio, so a real
  admin unblocks operations now that e2e checkout works).

## Architecture rules (three-layer import map — enforced)

Direct imports of `effect`, `zod`, `@supabase/supabase-js`, `@supabase/ssr` are
banned:

| Need              | Import from                                                                                                                                       | Forbidden source        |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------- |
| DB row/enum types | `types/supabase`                                                                                                                                  | `@supabase/supabase-js` |
| Schemas + `z`     | `@schemas/supazod` (the SupaZod pipeline re-exports `z`)                                                                                          | `zod`                   |
| Effect            | `@lib/effect` (`queryEffect`, `rpcEffect`, `runSafe`; tagged errors `SupabaseQueryError`, `SupabaseRPCError`, `ValidationError`, `NotFoundError`) | `effect`                |
| Supabase clients  | `@lib/supabase/client` \| `@lib/supabase/server` \| `@lib/supabase/admin`                                                                         | `@supabase/supabase-js` |

**Zero aliasing:** components accept raw SupaZod-generated rows; do NOT redefine
DB rows into wrapper types (`Listing`, `Product`, ...). No UI-side enums:
restricted strings live as PG enums -> SupaZod enums -> consumed directly.
Address snapshots use the canonical Schema.org `postalAddressSchema` (the legacy
`shippingAddressSchema` was retired in `#132`).

### Canonical fetcher pattern

Every exported data fetcher declares an explicit return type — a missing one
once let a bogus field pass tsgo via degraded inference:

```typescript
export async function getThing(id: string): Promise<Thing | null> {
  return Effect.runPromise(
    queryEffect("table", q => q.select("...").eq("id", id).maybeSingle()).pipe(
      Effect.flatMap(rows => parse(thingSchema, rows)),
      Effect.catchTag("NotFoundError", () => Effect.succeed(null)),
      Effect.tapError(logError),
      Effect.orElseSucceed(() => null),
    ),
  )
}
```

`exactOptionalPropertyTypes` is on -> optional props need `| undefined` when
assigned conditionally. `queryEffect` raises `NotFoundError` when
`.maybeSingle()` is null — `catchTag` it where absence is valid.

### Order ownership

`src/lib/order-ownership.ts` + `.server.ts`: resolve the authenticated user AND
guest sid independently at every payment/bag boundary; owner filters use
`getOrderOwnerFilter()` -> a PostgREST `.or(...)` so a shopper with both
credentials sees bags/orders from either identity. Guest orders are claimable
only post-auth via `claim_guest_orders`.

### Config

`src/config` is fail-fast Zod-validated at import (`publicConfigSchema.parse`).
`detectEnvironment()` -> `local | preview | production` from
`VERCEL_ENV`/`NODE_ENV` (server) or hostname (browser). Per-env files in
`src/config/envs/{local,preview,production}.ts` use
`envOr(process.env.X, fallback)` so an env var overrides the hardcoded public
default (preview points at the ephemeral Supabase + sandbox gateways).
`isIndexableEnvironment` -> only production is indexable + emits
`robots: disallow /` elsewhere (Decision 50). CSP is built by
`buildContentSecurityPolicy` in `src/config/csp.ts` (Vercel-toolbar surface
gated to preview only).

## Toolchain

```bash
export PATH="$HOME/.bun/bin:$PATH"     # bun >= 1.3.14
bun types      # tsgo --project tsconfig.dev.json --noEmit   (gate: exit 0)
bun lint       # oxlint .   (available in this codespace)
bun test       # bun test (colocated *.test.ts)
bun e2e        # playwright test
bun run f      # oxfmt --write .   (formatter; use this)
bun run check  # bun lint && bun types  — full gate
bun db types   # regenerate types/supabase.ts + src/schemas/supazod.ts (needs SUPABASE_ACCESS_TOKEN)
bun db         # bash scripts/supabase.sh (supabase pipeline)
bun mg         # bun scripts/migrate.ts (project migration runner)
bun db:reset   # bunx supabase db reset && bun db types
bun mock:mpesa # scripts/mock-mpesa-callback.ts
```

> [!NOTE] **Execution environments differ — know which you're in.** Two have
> been used; the laws/recipes are identical but the tooling access differs.
>
> - **GitHub Codespace:** `oxlint` runs normally (`bun lint` / `bun run check`
>   work); `openwiki` CLI at `/usr/local/bin/openwiki`; git remote tokenized;
>   `pedie/.env` carries `SUPABASE_ACCESS_TOKEN`, so `bun db types` and the curl
>   Management API path work.
> - **Constrained sandbox (this session):** `bun` is at `/agent/.bun/bin` —
>   `export PATH="/agent/.bun/bin:$PATH"` in every shell (NOT persisted).
>   `oxlint` SIGABRTs (allocator panic), so `bun lint` / `bun run check` are
>   unusable → gate on `bun types` (tsgo) + `bun test` + `bun run f`, and commit
>   with `git commit --no-verify` (CI runs lint). No `openwiki` CLI (edit
>   `openwiki/*` markdown directly if needed). No `SUPABASE_ACCESS_TOKEN` → use
>   the Supabase MCP for SQL + type regen (see "Sandbox operations" below).
>   `git` needs an owner-provided PAT via credential helper; `bun install`
>   needed a one-time network grant for `registry.npmjs.org`. Chromium for
>   screenshots is at `/agent/.cache/ms-playwright`.
>
> `bun types` (tsgo) is the real local type gate in either environment.

### Prod is READ-ONLY for agents

Two Supabase accounts are connected via MCP; prod project `ufrjlhenaolisyyyiuwa`
("v3.0"). Never write prod — produce a `.sql` script for the owner (precedent:
`scripts/seed-variant-images.sql`). All MCP writes route to the ephemeral
project only.

### GitHub access

Via MCP. Read PR files at ref `refs/pull/<n>/head`; dir listings include
short-lived `download_url`s you can curl (fetch promptly — tokens expire in
minutes). Read reviews with `github__pull_request_read` (method: `get_reviews`
for summaries, `get_review_comments` for inline threads, `get_files`/`get_diff`
for the delta). The git remote is de-tokenized between sessions, so `git fetch`
needs the owner to re-provide auth; the MCP token can also expire (ask the owner
to reconnect).

### Ephemeral DB — Management API write path

Ephemeral project ref `pckcmfvqsqwcgfybweos` (AWS `eu-west-1`), seeded from a
PII-free catalog export. Run SQL (DDL + DML, migrations, verification) over
HTTPS.

**Worked example — query orders:**

```bash
curl -sS -X POST \
  "https://api.supabase.com/v1/projects/pckcmfvqsqwcgfybweos/database/query" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "SELECT id, status, bag_type, amount_due_now FROM public.orders ORDER BY created_at DESC LIMIT 5;"
  }'
```

**Worked example — apply a migration (multiple statements):**

```bash
curl -sS -X POST \
  "https://api.supabase.com/v1/projects/pckcmfvqsqwcgfybweos/database/query" \
  -H "Authorization: Bearer $SUPABASE_ACCESS_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "query": "ALTER TABLE public.offers ADD COLUMN IF NOT EXISTS featured boolean DEFAULT false; CREATE INDEX IF NOT EXISTS idx_offers_featured ON public.offers (featured) WHERE featured = true;"
  }'
```

> [!TIP]
>
> - Returns a JSON array of row objects on success, or `{ "message": "..." }` on
>   error.
> - `$SUPABASE_ACCESS_TOKEN` comes from the gitignored `pedie/.env`.
> - Send a whole migration as one `query` string (semicolon-separated statements
>   run in one call). Because migrations are idempotent, you can re-POST the
>   same file safely.
> - On 502/timeout, retry with backoff (2-3x) — the endpoint is occasionally
>   flaky; a retry usually succeeds.
> - After schema changes, run `bun db types` to regenerate `types/supabase.ts` +
>   `src/schemas/supazod.ts`.
> - Verify real behavior by calling the RPCs with realistic payloads (add ->
>   checkout -> settle) before opening the PR.

### Sandbox operations — no Supabase CLI, no access token

In a constrained sandbox the `bunx supabase ...` CLI and `SUPABASE_ACCESS_TOKEN`
are absent, so `bun db types`, `bun db:reset`, and the curl Management API path
above do NOT work. Use the **Supabase MCP** instead (two accounts connected;
target the ephemeral `pckcmfvqsqwcgfybweos`, NEVER prod `ufrjlhenaolisyyyiuwa`):

- **SQL / migrations:** MCP `execute_sql` (reads/verification) and
  `apply_migration` (DDL). Migrations are idempotent, so re-applying is safe.
  Verify RLS behavior along the **guest** path, not just as admin/service role —
  the "Unknown Product" bug lived in exactly that gap.
- **Type regen without the CLI:** MCP `generate_typescript_types` -> overwrite
  `types/supabase.ts` (keep the repo header `/* eslint-disable */` +
  `// @ts-nocheck` + `// auto-generated by supabase.sh`), then regenerate
  `src/schemas/supazod.ts` with the repo's local supazod transform (the `bun -e`
  ts-to-zod shim + the money `z.coerce.number()` regex). Never hand-edit either
  file; run `bun types` after.
- **Visual checks:** the cloud Browser tools cannot reach sandbox `localhost`.
  Run `next dev` in the sandbox (bypass `bun db dev-check`;
  `NODE_ENV=development` -> local env -> ephemeral DB; the public fallbacks in
  `src/config/envs/*` mean rendering needs no secrets) and screenshot with the
  in-sandbox Playwright (`@playwright/test`; Chromium at
  `/agent/.cache/ms-playwright`). Email templates render to HTML offline and
  screenshot the same way.

## Database recipes

1. **Idempotency first** (see rule above) — the default posture for every new
   migration.

2. **View column type/order change:** `CREATE OR REPLACE VIEW` can't do it ->
   `DROP VIEW IF EXISTS ... CASCADE`, recreate the view + all dependents,
   re-`GRANT SELECT` to `authenticated`, `anon`.

3. **Enum change:** drop dependent views -> drop column default ->
   `ALTER TYPE ... RENAME TO x_old` -> create new enum -> cast column
   `::text::new_enum` -> re-add default -> drop old type -> recreate views.
   (Wrap in existence guards for idempotency.)

4. **Function signature/return change:** `DROP FUNCTION IF EXISTS` the old
   overload first (avoids overload ambiguity / return-type errors).

5. **Window functions inside `jsonb_agg` are invalid** — rank in a subquery,
   aggregate outside.

6. **Stock triggers** gate on `offer_type = 'standard'` —
   preorder/affiliate/offsite are exempt from qty clamps, reduction, and
   restoration. `checkout_bag` only enforces `quantity > 0` for standard offers.

7. **RPC security:** `SECURITY DEFINER` functions must set
   `SET search_path = ''` and fully-qualify objects (`public.foo`);
   `email_has_account`-style lookups revoke the service role from the caller
   path to prevent email enumeration.

8. **Money:** `amount_due_now = LEAST(deposit, net_total)`; `vw_bag_totals`
   live-computes for `status='bag'` but returns frozen order columns for
   `payment_due`. Orders also carry USD pricing (`gateway_amount`) for PayPal
   (charged in USD); M-Pesa charges KES `amount_due_now`. Both DB-computed.

9. **When rewriting a view,** dump the live definition (`pg_get_viewdef`) rather
   than hand-writing joins — hand-written table names have burned us.

10. **Migration ledger:** base consolidated files `20260707103435_01_extensions`
    -> `_08_rpcs`; everything after is a fresh forward migration
    (payment-recovery, SEO, asset-url, collection/facet, storage+variant_id,
    offer/payment 3a, preorder-stock fixes, USD pricing, bag-remove+siblings,
    PDP-savings + nullable payment_method, bag-add-conflict, payment-identity +
    guest-claims, finalize-payment-identity-security).

## Git / PR / release mechanics

- **Branches:** `feat/` `fix/` `chore/` `patch/` `refactor/` + short kebab name.
  No batch/phase numbers.

- **Commits:** lowercase `prefix: subject`, atomic by domain, no emojis,
  SSH-signed as `iamvikshan`, `--no-verify` (for sandboxes where oxlint
  crashes), footer `Co-Authored-By: <agent model> <noreply@anthropic.com>`.
  (Signing key + de-tokenized remote are re-provisioned per session.)

- **PRs** squash-merge; delete branch. PRs are auto-reviewed by greptile and
  pullfrog — treat findings as input, reproduce before applying. After any merge
  (esp. bot-applied patches), sync main + run `bun types` before building on top
  — a half-applied pullfrog DRY patch once merged uncompilable (orphaned JSX +
  missing import).

- **Release workflow** "Release Platheria" fires on push to main touching
  `src/**` or `package.json`. Tag from HEAD commit directive `[vX.Y.Z]` or
  `[release: vX.Y.Z]`; no directive -> conventional-commit auto-bump (this
  created the historical tag noise). Release body is scoped to the current tag's
  changes. Tags containing `alpha` are created as draft prereleases (need a
  manual Publish). Do not delete tags/releases (GitLab sync restores them). If
  noise lands ahead of a branch at merge time, force-push with
  `--force-with-lease` to reconcile (see rules).

- **Full gate before push:** `bun types` exit 0 -> `bun test` at baseline ->
  `bun run f` on touched files -> (release-bound) `bun run build`.

## Known-bug & open-review ledger

### PayPal "Failed to get PayPal approval URL" — 502 (RESOLVED)

`createPayPalOrder()` builds the create body with the modern
`payment_source.paypal.experience_context` shape, so PayPal returns the
buyer-approval link as `rel: "payer-action"` (not the legacy `rel: "approve"`).
`getApprovalUrl()` matched only `approve` -> null -> `create/route.ts` returned
its own 502. **Fixed:** `getApprovalUrl` now accepts
`l.rel === "payer-action" || l.rel === "approve"`
(`src/lib/payments/paypal.ts`). If it recurs, log the linkless-success path and
the raw non-2xx body in `createPayPalOrder`.

### PR #132 reviewer notes — ALL RESOLVED (as of 2026-07-24)

Auto-reviewed by greptile + pullfrog. Reproduce findings before applying, and
**re-fetch reviews before every push** — pullfrog auto-applies fixes and pushes
commits, so `origin/fix/payment-identity` drifts (fast-forward first). All
threads to date are resolved:

- **Capture binding (2 greptile P1s):** both entry paths now verify
  `purchase_units[0].reference_id === order.id` and the token ===
  `order.gateway_transaction_id` via `checkCaptureBinding` before
  `processCapture`; the redirect path resets `order` to null on a failed
  ref-order fallback so an unowned order can't slip through.
- **Preserve PayPal order binding (follow-up greptile P1, fixed this session):**
  the successful-capture update overwrote `gateway_transaction_id` (the PayPal
  _order_ id) with the _capture_ id, breaking idempotent duplicate captures
  (`transaction_mismatch`) and the `getOrderByPaymentRef` redirect fallback. The
  order id now stays as the binding key; the capture id lives in
  `payment_metadata`.
- **Idempotent schema snapshot (greptile P1):** enum/policy/constraint/index
  creation guarded — note a PK re-add throws `42P16 invalid_table_definition`,
  NOT `duplicate_object`, so constraints use `pg_constraint` existence checks.
- **bun.lock drift, dead paypal `onSuccess`, `fetchOrderReceipt` DRY, test-mock
  signature drift, `MpesaPayment` complexity:** all addressed.

pullfrog validated the standing posture: ownership on PayPal + M-Pesa status
endpoints; `postalAddressSchema` unified (retired `shippingAddressSchema`);
`payment_method` + `gateway_transaction_id` persisted on PayPal create; CSP
extracted; preview SEO guards. Correct-by-design (don't re-report): M-Pesa
callback returns 200 on persistence failure (prevents Safaricom retries/dupes);
preview shares the ephemeral Supabase URL intentionally.

## Gotcha ledger

- Grep both quote styles for JSX attributes — `href='/x'` (single-quote) once
  hid a dead link from a double-quote grep.

- `get_pdp_data` emits a per-offer CTA descriptor
  (`kind: add_to_bag|external|whatsapp`, `bag_type`, `label`, `url`) + deposit;
  UI branches on `kind` and renders verbatim. WhatsApp deep link is DB-assembled
  and is also the missing-URL safety net.

- Deleting a GitHub release after its tag orphans it — but per the release-ghost
  rule, don't delete either.

- 3 failing `admin.test.ts` cases historically are pre-existing order-dependent
  flakes — don't chase outside Phase 8.

- Security posture is now IN PLACE (don't re-report as missing): CSP via
  `src/config/csp.ts` + headers in `next.config.ts`/`vercel.json` (HSTS,
  X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy; `/api/*`
  no-store), Cloudflare Turnstile (`turnstileSiteKey`), per-route rate limiting
  (`@lib/security/rateLimit`), noindex on non-prod via `isIndexableEnvironment`.
  Vercel region `cpt1`.

- **Post-response work in serverless routes must use `after()`** (from
  `next/server`). Email sends were fire-and-forget (`void send(...)`) in the
  PayPal capture + M-Pesa callback and silently died on function teardown, so
  receipts never arrived automatically. Wrap any send/log/side-effect that
  should outlive the response in `after(() => ...)`.

- **Extend primitives; don't bolt bespoke chrome onto them.** A quick "add a
  `bare` variant and hand-roll the shell" pass on the search bar was rejected as
  low-effort. The right shape is a real primitive (`SearchField` in
  `src/components/ui/inputs/`) that owns the pill/icon/loading/clear, with the
  storefront + admin search bars as thin shells (state + slots only). Same rule
  for Buttons/Links/inputs and motion (AGENTS.md bans inline versions).

- **Guest-vs-admin RLS is the first suspect for "data looks wrong only for
  shoppers."** The "Unknown Product" label was a `security_invoker` view reading
  a sold-out offer that `offers_public_read` hid from the guest, while the email
  (admin client) bypassed RLS and looked correct. When receipts/labels must not
  depend on live RLS-visible rows, snapshot the needed columns at write time
  (order-item `product_name`/`listing_sku` trigger + backfill).

- **Payment brand marks are real SVGs on light plates, never text pills.** Use
  `BrandPlate` + `MpesaMark`/`PaypalMark` from `@components/ui/brand-logos`
  (never recolored). "Lipa na M-Pesa" is a SEPARATE asset from the M-Pesa mark —
  neither replaces the other.

## Current frontier & next steps

> [!WARNING] **Dated section.** Re-ground before trusting: run
> `github__list_commits` on `main` + the active branch, read `ROADMAP.md` head +
> `openwiki/log.md`, check `package.json` version.

- **Cutting `v0.0.0-alpha.2`** from PR `#132` `fix/payment-identity`. Carries
  symmetric user/sid ownership at payment routes, secure `claim_guest_orders`,
  existing-account-vs-true-guest post-payment paths, preview sandbox gateways,
  per-method error isolation, capture ownership + order-binding, the one
  consolidated durable receipt email, RLS-independent receipts, the killswitch
  notice + auth-disabled surfaces, official payment marks + the Lipa button, and
  the `SearchField` primitive.

- **Prior alpha.2 blockers — CLOSED:** the PayPal create-route 502
  (approval-link rel mismatch) is fixed; the two greptile P1 capture-binding
  findings and the follow-up "preserve PayPal order binding" P1 are resolved.
  **Remaining before the cut:** full gate + e2e guest-checkout validation on the
  preview.

- **Then `alpha.3` = the admin back office** (Phase 8 — ground-up, no-mercy,
  unbiased rebuild; the owner elevated it above the storefront revamp now that
  e2e checkout works). Then the final storefront revamp vs Pedie 2.0
  (`DESIGN.md`-conformant; fold in SP9 mobile-header-overflow <=390px + the SP11
  laptops/tablets copy call) -> Phase 11a trust content -> Phase 7 auth.

- **Competitive north star** (vs Reebelo / Back Market / local): savings-vs-new
  anchoring on cards+PDP (DB-emitted), sticky mobile PDP CTA + delivery-promise
  line, five-icon trust strip, M-Pesa financing (M-KOPA/Watu) as the AOV unlock,
  care-plan upsell at checkout, WhatsApp-first lifecycle, serialized per-IMEI
  units inventory (Phase 8), programmatic "iPhone X price in Kenya" SEO, KRA
  eTIMS e-invoicing before real money. Performance budget: LCP < 2.5s on
  mid-range Android/3G.
