# Pedie — Master Execution Roadmap

**Last Updated:** 2026-07-25  
**Version line:** `v0.0.0-alpha.x` · **Shipped:** alpha.1, alpha.2 · **Active
Priority 0:** **`v0.0.0-alpha.3` — Admin Back Office.**

> This is a lean, **priority-0 reference**. The full specifications live in
> `openwiki/`:
>
> - **Admin architecture + build plan → `openwiki/architecture/admin.md`**
>   (locked decisions, stack, module map, phasing, separation rules).
> - Design tokens → `DESIGN.md`.
> - App architecture, source map, runbooks → `openwiki/architecture/*`,
>   `openwiki/operations/*`.
> - History & decision log → `openwiki/log.md`.

**TL;DR:** The e2e guest storefront shipped (**alpha.1**) and was hardened
through payment identity, durable branded receipts, RLS-independent receipts,
and official M-Pesa/PayPal marks (**alpha.2**, #132). Priority now is the
**Admin Back Office** (**alpha.3**) — a ground-up admin in a dedicated `/elpida`
route group of the single Next app, built on shadcn/ui + TanStack + Supabase,
with a dedicated `admin` DB schema. A functional Admin Alpha is the gate to
`beta.0` (it unblocks IMEI verification, per-device photos, and commerce feeds).

---

## Priority 0 — Admin Back Office (`v0.0.0-alpha.3`)

**Canonical spec: `openwiki/architecture/admin.md`.** (This supersedes the
earlier "EverShop-aligned / un-gate `src/app/_admin`" framing — the admin is a
clean-sheet separate app, not a revival of the PoC.)

**Phase A = the alpha.3 definition of done** (functional core; the team can
retire Supabase Studio):

- [ ] Admin scaffold (single app) — `(elpida)`/`(account)` route groups,
      shadcn/ui in `components/ui`, unified tokens in `globals.css`, and an
      import-boundary lint rule (storefront ⇏ admin) (scaffold PR)
- [ ] Auth portal + access gate (lands Refine safely) — `/auth` gets the Refine
      authProvider upgrade + boy-scout; post-auth redirect becomes role-based
      (staff → `/elpida`; fallback → an error page, not home); `/elpida` (=
      `/admin`) route group is `proxy.ts`-gated; account-killswitch deep
      integration out of scope (auth PR)
- [ ] Admin shell + IA + the 5 page archetypes (client-forward Next + shadcn/ui)
- [ ] Staff auth + RBAC (dedicated `admin` schema, `authorize()` + JWT role
      hook) + reliable audit log
- [ ] Orders (IMEI-bound fulfilment)
- [ ] Products + **Units** — intake · IMEI/GSMA + quarantine · grading ·
      inspection + wipe attestation · photography · ledger
- [ ] Collections
- [ ] Payments core — M-Pesa monitor, C2B unmatched queue, reconciliation,
      reversals, B2C payouts + per-unit COGS/margin
- [ ] Settings · Customers · core analytics

**Then:** Phase B (eTIMS — hard gate — deliveries, RMA, WhatsApp/SMS, discounts,
CMS) → Phase C (premium UX, trade-in, repairs) → Phase D (deferred / YAGNI).
Full detail in the admin doc.

---

## Release Milestones

| Version            | Focus                                                                           | Status          |
| ------------------ | ------------------------------------------------------------------------------- | --------------- |
| **v0.0.0-alpha.1** | E2E guest storefront (catalog, faceting, collections, two-bag model, PDP)       | **Shipped**     |
| **v0.0.0-alpha.2** | Payment identity, durable receipts, RLS receipts, official payment marks (#132) | **Shipped**     |
| **v0.0.0-alpha.3** | **Admin Back Office** — ground-up (`openwiki/architecture/admin.md`)            | **Active (P0)** |
| **v0.0.0-beta.0**  | Admin-unblocked: IMEI verification, per-device photos, commerce feeds           | Planned         |
| **v1.0.0**         | Account dashboard UI, storefront revamp (+ DESIGN.md rebrand), trade-in, launch | Planned         |

---

## After the admin (pointers)

- **beta.0** — IMEI verification (11.9), real per-device photo pipeline (11.10),
  commerce feeds + SEO cleanup (Phase 6).
- **v1.0.0** — account dashboard UI (Phase 7), storefront revamp onto the
  unified DESIGN.md tokens, trade-in & repairs platform.
- **Growth (Phases 9–15)** — advanced storefront, Flutter + WhatsApp clients,
  payments hardening, fulfilment/logistics, brand ops. See `openwiki/log.md`.

---

## Standing laws (unchanged)

Fat-DB / dumb-UI · no client-side money math · no affixes on identifiers · RLS
on every table · colocated tests · `DESIGN.md` tokens only (no raw hex) · no
dead links · structured logging (no silent failures). Full principles + the
numbered decision log (1–57) live in `openwiki/`.
