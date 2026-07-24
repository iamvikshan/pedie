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
> (last refreshed 2026-07-23). Before trusting them, re-ground:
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

### State snapshot (2026-07-23)

Owner intent — the version line is `alpha.0` -> `alpha.1` (shipped) -> preparing
`v0.0.0-alpha.2` (the next real, hand-cut release). `package.json` currently
reads `0.1.0`; any non-alpha numeric tags/releases (`v0.1.x`, `v0.2.x`, ...) are
auto-release-workflow noise the owner periodically cleans — NOT real milestones,
even where they surface as ROADMAP milestone rows.

`alpha.1` (e2e guest storefront) shipped; `#128` (guest-checkout payment fix,
M-Pesa killswitch, county picker) and `#129` (one-of-one bags + tabbed
freeze-on-pay checkout) merged. Active branch `fix/payment-identity` = PR `#132`
(head `dd05f94`, base `main` `5a3c507`) — payment-identity + secure guest-order
claims. Both databases (ephemeral + prod) are up to date.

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

> [!NOTE] **Codespace environment notes.** In this GitHub Codespace:
>
> - `oxlint` runs normally (the historical allocator-panic/SIGABRT crash in
>   constrained sandboxes does not apply here). `bun lint` and `bun run check`
>   both work.
> - `openwiki` CLI is available at `/usr/local/bin/openwiki`. Use
>   `openwiki code --update --print` per the AGENTS.md fire-and-forget protocol.
> - `bun types` (tsgo) is the real local gate for type correctness.
> - If deploying to a sandbox where oxlint does crash, commit with
>   `git commit --no-verify` and rely on CI for lint.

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

### PayPal "Failed to get PayPal approval URL" — 502 (OPEN as of PR #132)

**Symptom:** checkout Payment step shows red "Failed to get PayPal approval
URL"; network shows 502 body `{"error":"Failed to get PayPal approval URL"}`
after ~2.3s. Reproduced on preview for a `payment_due` preorder.

**Root cause (source-audited — approval-link rel mismatch):**

1. `src/app/api/payments/paypal/create/route.ts` returns that 502 only when
   `getApprovalUrl(paypalOrder)` is falsy — i.e. `createPayPalOrder()` returned
   successfully but the response carried no matching link.

2. `src/lib/payments/paypal.ts` -> `createPayPalOrder()` builds the create body
   with the modern `payment_source.paypal.experience_context` shape. In that
   flow PayPal returns the buyer-approval link as `rel: "payer-action"` (status
   `PAYER_ACTION_REQUIRED`), NOT `rel: "approve"`.

3. `getApprovalUrl()` does `order.links.find(l => l.rel === "approve")` (the
   legacy `application_context` rel) -> finds nothing -> returns null -> 502.

**Ruled out:** preview `config.paypalApiUrl` =
`https://api-m.sandbox.paypal.com` and `paypalClientId` matches the owner's
sandbox ID, secret from `process.env.PAYPAL_CLIENT_SECRET`. Bad creds/base-URL
would fail OAuth -> throw -> `catchAllDefect` -> 500 "Failed to create PayPal
order", not this 502. The ~2.3s = two successful PayPal round-trips. The "502
Bad Gateway" is the app's own status code, not infra/timeout.

**Fix direction** (do NOT apply unless directed): make `getApprovalUrl` accept
`l.rel === "payer-action" || l.rel === "approve"` (minimal, forward-correct), OR
switch the create body to legacy `application_context`. Also add logging on the
linkless-success path (currently logs nothing) and the raw non-2xx body in
`createPayPalOrder`.

### PR #132 reviewer notes (as of head `dd05f94`)

Two greptile P1 SECURITY findings, UNRESOLVED — both in
`src/app/api/payments/paypal/capture/route.ts` (capture is not bound to the
specific gateway order, enabling cross-order capture fraud when amounts match):

1. **Bind captures to orders** (`handlePaypalApiPayload`, ~L151-152): captures
   the supplied `paypal_order_id` for any order the caller owns, but never
   verifies the token matches `order.gateway_transaction_id` or that PayPal's
   `purchase_units[0].reference_id === order.id`. A caller with one payable
   order can submit a different approved PayPal order ID of the same amount and
   mark their order paid. -> Add gateway/reference binding before
   `processCapture`.

2. **Validate redirect token ownership** (redirect path, ~L121-122): only checks
   ownership of `orderId`, not that the returned PayPal token is the gateway
   order created for it; `processCapture` also accepts results without checking
   `reference_id`. -> Reject when `order.gateway_transaction_id !== token`
   and/or PayPal `reference_id !== order.id` before persisting. (greptile
   verified both via T-Rex repro tests; treat callouts as potentially stale if
   commits landed past `dd05f94` — re-diff.)

**pullfrog** approved across three incremental passes and validated: ownership
checks now on PayPal + M-Pesa status endpoints; `postalAddressSchema` unified
across order consumers (retired `shippingAddressSchema`); `payment_method` +
`gateway_transaction_id` persisted on PayPal create; CSP extracted to
`buildContentSecurityPolicy`; preview SEO guards (`isIndexableEnvironment` +
robots disallow); removed dead `getTransactionForOrder` + `ShippingForm`;
`getActiveBags()` fixed to match user OR sid via `.or(ownerFilter)`.
Resolved/acknowledged (correct-by-design): M-Pesa callback returns 200 on
persistence failure (prevents Safaricom retries/dupes); preview shares the
ephemeral Supabase URL intentionally.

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

## Current frontier & next steps

> [!WARNING] **Dated section.** Re-ground before trusting: run
> `github__list_commits` on `main` + the active branch, read `ROADMAP.md` head +
> `openwiki/log.md`, check `package.json` version.

- Preparing `v0.0.0-alpha.2`. PR `#132` `fix/payment-identity` (head `dd05f94`)
  carries symmetric user/sid ownership at payment routes, secure
  `claim_guest_orders`, existing-account-vs-true-guest post-payment paths,
  preview sandbox gateways, per-method error isolation, capture ownership check.

- **Open blockers before `alpha.2`:** (1) the PayPal create-route 502 (rel
  mismatch) above; (2) the two greptile P1 capture-binding security findings
  above.

- **Then:** final storefront revamp vs Pedie 2.0 (`DESIGN.md`-conformant; fold
  in SP9 mobile-header-overflow <=390px and the SP11 laptops/tablets copy call)
  -> ground-up admin rebuild (Phase 8, high priority) -> Phase 11a trust-page
  real content -> Phase 7 auth/accounts.

- **Competitive north star** (vs Reebelo / Back Market / local): savings-vs-new
  anchoring on cards+PDP (DB-emitted), sticky mobile PDP CTA + delivery-promise
  line, five-icon trust strip, M-Pesa financing (M-KOPA/Watu) as the AOV unlock,
  care-plan upsell at checkout, WhatsApp-first lifecycle, serialized per-IMEI
  units inventory (Phase 8), programmatic "iPhone X price in Kenya" SEO, KRA
  eTIMS e-invoicing before real money. Performance budget: LCP < 2.5s on
  mid-range Android/3G.
