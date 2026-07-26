# Pedie — Master Execution Roadmap

**Last Updated:** 2026-07-26  
**Version line:** `v0.0.0-alpha.x` → `v0.0.1-beta.0` → `v0.0.1` (no `v1.0.0`
planned) · **Shipped:** alpha.1, alpha.2 · **Active Priority 0:**
**`v0.0.0-alpha.3` — Admin Back Office.**

> Living, priority-0 reference — **this doc leads.** `openwiki/architecture/*`
> is background context and may lag; when they disagree, trust the code and this
> roadmap.

**TL;DR:** The e2e guest storefront shipped (**alpha.1**) and was hardened
through payment identity, durable branded receipts, and official M-Pesa/PayPal
marks (**alpha.2**, #132). Priority now is the **Admin Back Office**
(**alpha.3**) — a ground-up admin at `/elpida` in the single Next app, on
shadcn/ui + TanStack + Supabase. The **foundation has landed on `main`** (#136,
squash-merged, **release uncut**); the alpha.3 release is cut only once the
admin is **functional**. A functional Admin Alpha gates `v0.0.1-beta.0` (it
unblocks IMEI verification, per-device photos, and commerce feeds).

---

## Priority 0 — Admin Back Office (`v0.0.0-alpha.3`)

### Foundation — SHIPPED (#136, on `main`, release uncut)

- [x] `(elpida)` route group + shell (sidebar + topbar); unified DESIGN.md
      tokens scoped to `.elpida`; `cn` + `card`/`separator` shadcn primitives;
      `@tanstack/react-query` foundation; storefront ⇏ admin import-boundary
      lint.
- [x] Staff RBAC — `staff_members` roster, `role_permissions` matrix,
      `authorize()` / `current_staff_role()` / `post_auth_landing()`, custom
      access-token hook (`staff_role` → JWT). **Folded into `public`** (RLS +
      `authorize()` are the security boundary — _not_ a separate `admin`
      schema). Legacy `is_admin()` / `user_role` / `profiles.role` purged.
- [x] Staff gate — `proxy.ts` JWT edge gate + roster-backed `(elpida)` layout
      (instant revoke) + role-based post-auth landing (staff → their console;
      non-staff → validated `next`; never home).
- [x] Hygiene — old admin PoC deleted; `googleapis` + dead `api/sync` /
      `api/email` ghosts removed; pgvector fix (fresh applies); three-layer
      import-map compliance; supazod regen.

### Remaining — the alpha.3 definition of done (functional admin)

Each module is a focused PR off `main`. **Refine is adopted per-module** (not up
front) on the react-query foundation; **supazod-direct** types + **Effect** at
the data boundary; **co-located tests**.

- [~] **Orders** — first CRUD module (PR #137, in review → merge): list +
  read-only detail (`vw_order_receipts` + `vw_order_items`) + status-transition
  write via the `set_order_status` RPC; **landed Refine** (core + supabase +
  nextjs-router + react-table + react-hook-form; `@ferdiunal/refine-shadcn`
  rejected, shadcn hand-written). IMEI-bound fulfilment deferred to Units.
- [~] **Legacy-primitive ban → shadcn Base UI — IN PROGRESS** (branch
  `feat/elpida-shadcn`; bootstrap landed: button/badge/select built, legacy
  renamed `banned-*`, elpida migrated. Plan + remaining inventory:
  `openwiki/architecture/shadcn-migration.md`.) (PR off `main` once #137 merges;
  sits just below the review fixes, above the modules below). Base UI is
  **LOCKED** as elpida's single headless system (shadcn's 2026 default;
  v1-stable; one package). Build themed shadcn Base UI primitives (`button`,
  `badge`, `select`, `card`, …) as elpida demands them; for each, rename the
  storefront legacy to `banned-<name>.tsx` and repoint. Retire the lone
  `@radix-ui/react-separator` dep (single-system). Standard tokens themed to our
  palette; no-inline-primitive rule holds. Conventions land in `AGENTS.md` and
  `DESIGN.md`; details in `admin.md` §Amendments.
- [x] **Convention enforcement — SHIPPED** (branch `feat/elpida-shadcn`). The
      `AGENTS.md` laws are machine-checked rather than review-checked. Native
      oxlint carries the three-layer import map, the lucide ban, `banned-*`
      flagging, inline primitives (`react/forbid-elements`), type escapes
      (`ban-ts-comment`, `no-abusive-eslint-disable`), `no-console` and filename
      casing. A local plugin (`scripts/oxlint-plugin-pedie.ts`, no new
      dependency) adds the seven AST-shaped laws oxlint has no rule for: supazod
      re-coercion, inline motion, raw hex and legacy `ink`/`surface` tokens,
      emoji, silent catches, DB-shaped UI enums, client-side money math.
      `scripts/guards.ts` covers the three needing more than one file: colocated
      tests, `.rpc()` outside Effect, and `RAISE LOG` before `RAISE EXCEPTION`
      in `SECURITY DEFINER` bodies. 192 pre-existing violations are frozen in
      `scripts/guards.baseline.json`; guards fail only on **new** debt. The Code
      Health workflow runs every gate, annotates findings on the offending line,
      and posts one self-updating PR comment; `release.yml` calls it so a
      release runs the same gates a PR does. **Two config bugs fixed on the
      way:** oxlint matches `overrides` globs against absolute paths (a
      repo-relative glob needs a leading `**/`), and `(`/`)` are glob
      metacharacters, so every route-group override in `.oxlintrc.jsonc` had
      been silently matching nothing.
- [ ] **Pay down the surfaced debt** — 657 lint findings, all pre-existing and
      now visible. Mostly mechanical: 523 legacy `ink`/`surface` classes
      (find-and-replace onto semantic tokens), 136 hand-written zod primitives,
      52 `banned-*` or direct-`zod` imports, 22 raw `<button>`s in storefront
      shells, 6 PascalCase email templates. Plus the 192 baselined items: 155
      missing colocated tests, 7 unwrapped `.rpc()` fetchers, 30 unlogged
      `RAISE EXCEPTION`s. Retire in batches, shrinking the baseline as each
      lands.
- [ ] **Units** — intake · IMEI/GSMA + quarantine · grading · inspection + wipe
      attestation · photography · per-unit ledger.
- [ ] Products · Collections (catalog).
- [ ] **Payments core** — M-Pesa monitor, C2B unmatched queue, reconciliation,
      reversals, B2C payouts + per-unit COGS/margin.
- [ ] Customers · Settings · Staff management · core analytics · audit log.
- [ ] Auth cycle completion — a proper logout endpoint (currently only
      cookie-clear) so the staff sign-in/out/revoke loop is fully testable.
- [ ] Prod owner seed at go-live (done on the eph dev DB; prod has no staff yet,
      so `/elpida` 404s for all on prod — safe).

**Then:** Phase B (eTIMS — hard gate — deliveries, RMA, WhatsApp/SMS, discounts,
CMS) → Phase C (premium UX, trade-in, repairs) → Phase D (deferred / YAGNI).

---

## Release Milestones

| Version            | Focus                                                                           | Status          |
| ------------------ | ------------------------------------------------------------------------------- | --------------- |
| **v0.0.0-alpha.1** | E2E guest storefront (catalog, faceting, collections, two-bag model, PDP)       | **Shipped**     |
| **v0.0.0-alpha.2** | Payment identity, durable receipts, RLS receipts, official payment marks (#132) | **Shipped**     |
| **v0.0.0-alpha.3** | **Admin Back Office** — foundation shipped (#136); release cut once functional  | **Active (P0)** |
| **v0.0.1-beta.0**  | Admin-unblocked: IMEI verification, per-device photos, commerce feeds           | Planned         |
| **v0.0.1**         | Account dashboard UI, storefront revamp (unified DESIGN.md rebrand), trade-in   | Planned         |

---

## `/elpida` Orders — in review (PR #137, `feat/elpida-orders`)

The first functional module and Refine's landing spot:

- **Refine landed** per-module: core + `@refinedev/supabase` +
  `@refinedev/nextjs-router` + `@refinedev/react-table` +
  `@refinedev/react-hook-form`. `@ferdiunal/refine-shadcn` **rejected** (Refine
  v4 pin + lucide + next-themes); shadcn hand-written.
- **List** over `public.orders` (supazod row types), `orders_staff_read` RLS,
  `authorize('orders.read')`.
- **Detail** — `useShow` on `vw_order_receipts` + `useList` on `vw_order_items`
  (one bounded read each, no per-row); `order_items_staff_read` RLS.
- **Status write** — `set_order_status` RPC (`SECURITY DEFINER`, column-scoped
  to status, `authorize('orders.write')`, and **source-state validated** so an
  unpaid `bag`/`payment_due` order can never be marked fulfilled — the DB, not
  the UI, enforces it); the blanket `orders_staff_write` policy was dropped
  (rogue-staff hardening). UI-gated by `useCan`.
- Co-located tests; supazod-direct types; Effect at the data boundary.

**Deferred** (full list + unlocks in `openwiki/architecture/admin.md`
§Deferments): IMEI/units capture (→ Units), `orders.refund` (finance), status
side-effects (the from→to guard itself now lives in the RPC), storefront
supazod-derivation, `offer_images` snapshot, logout endpoint, shell colocation.

---

## Known storefront debt (non-blocking, ~85% → 100% when addressed)

- `OrderDetailItem` / `OrderItem` and the newsletter insert type are
  hand-written / banned-stub typed; the fix is supazod-deriving them (fold into
  the storefront rebuild). `(store)/orders/[id]` is legit guest order-tracking;
  the `_account/orders` duplicate is dead and gets cleaned with `_account`.

---

## Standing laws (unchanged)

Fat-DB / dumb-UI · no client-side money math · no affixes on identifiers · RLS
on every table · colocated tests · `DESIGN.md` tokens only (no raw hex) · no
dead links · structured logging (no silent failures) · **three-layer import
map** (`types/supabase`, `@schemas/supazod`, `@lib/effect`) · **supazod-direct**
(no ad-hoc Zod primitives) · no direct `effect` / `zod` / `@supabase` imports.
Full numbered decision log lives in `openwiki/`.

**Codified 2026-07-26** (details in `admin.md` §Amendments): **Refine =
CRUD-screen accelerator only** (single resource / view); workflow verbs,
aggregations, transactions, cross-service fan-out → **native
Supabase-in-Effect**; N+1 beaten in the DB first (views/RPCs), then embeds /
`useMany` batching, never per-row hooks in a list. **Staff writes go through
column-scoped `SECURITY DEFINER` RPCs**, not blanket UPDATE policies.
**Primitives:** **Base UI LOCKED** as elpida's single headless system (retire
the lone `@radix-ui/react-separator`); elpida uses themed shadcn Base UI in
`components/ui` (standard tokens themed to our palette); legacy storefront
primitives are renamed `banned-*` and never used in new code; the
no-inline-primitive rule holds. **Docs:** `admin.md` + `ROADMAP.md` are
hand-authored living docs (edited inline); `openwiki/log.md` is append-only;
other `openwiki/*` are pipeline-generated (not hand-edited).
