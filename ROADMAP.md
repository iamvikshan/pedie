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

- [ ] **Orders** (IMEI-bound fulfilment) — first CRUD module; **lands Refine**
      (`@refinedev/supabase` + `@ferdiunal/refine-shadcn`) + the data-table
      archetype, gated by `authorize('orders.read')`.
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

## Next batch (scoped) — `/elpida` Orders

The first functional module and Refine's landing spot:

- Mount **Refine** (`@refinedev/core` + `@refinedev/supabase` +
  `@ferdiunal/refine-shadcn`) on the react-query provider at the `(elpida)`
  layout.
- **Orders list** — TanStack-table data grid over `public.orders` (supazod row
  types), gated by `authorize('orders.read')`; add the staff read RLS policy on
  `public.orders`.
- **Order detail** — read-only first; fulfilment actions (status, IMEI binding)
  follow in a later slice.
- Co-located tests; supazod-direct types; Effect at the data boundary.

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
