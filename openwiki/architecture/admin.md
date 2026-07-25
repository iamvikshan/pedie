---
type: Reference
title: Admin Workspace Architecture
description: >
  Canonical architecture and build plan for the Pedie admin back office
  (v0.0.0-alpha.3+): single-app route-group layout and separation rules, the
  decided stack, database isolation via a dedicated admin schema, staff RBAC,
  the tiered module map, the unified design-token contract, phasing, and vetted
  reference good-to-haves. This page is the source of truth for the admin;
  ROADMAP.md carries only the lean priority-0 pointer.
tags:
  [
    architecture,
    admin,
    back-office,
    route-groups,
    shadcn,
    refine,
    supabase,
    tanstack,
    alpha-3,
  ]
---

# Admin Workspace Architecture

The Pedie admin is the internal tool the team runs the business from — a
premium, fast, keyboard-driven back office for a refurbished-electronics
retailer in Kenya (M-Pesa-first + PayPal, KES; web now, Flutter + WhatsApp
later). It ships as **`v0.0.0-alpha.3`** and is built **ground-up** — the old
`src/app/_admin` PoC is replaced, not extended.

This spec was designed clean-sheet (deliberately not constrained by the PoC or
EverShop), then grounded in the business. It is **locked**. The reference audit
at the end is a candidate shelf only — it changed no decisions.

---

## Locked decisions

1. **Build custom.** Not low-code (Retool/Appsmith/ToolJet), not a
   commerce-admin base (Medusa/Saleor). Refine is an accelerator, scoped (see
   §Stack).
2. **Single Next app, route-group separation.** One app with route groups
   `app/(storefront)`, `app/(elpida)` (admin), `app/(account)`; admin-only code
   in `lib/admin/*` + `components/admin/*`; shared primitives in
   `components/ui`. **The storefront must never import admin code, views, or
   RPCs** — enforced by an import-boundary lint rule (storefront ⇏ admin) plus
   review. Any admin concept found in the storefront gets stripped; if that
   breaks the storefront, the break is a security smoke signal. Promoting
   `(elpida)` into its own app is a deferred, mechanical lift (only if a
   concrete need arises — separate deploy/domain/scaling).
3. **Stack:** Next.js 16 App Router; the **`(elpida)` route group is
   client-forward** · TanStack Query (client data) · TanStack Table + Virtual
   for dense grids · **shadcn/ui** (in `components/ui`) · react-hook-form + Zod
   (reuse SupaZod) · cmdk · nuqs · Recharts (via shadcn charts). Effect-TS stays
   on the server/data boundary, never in React.
4. **Refine scoped:** `@refinedev/supabase` + `@ferdiunal/refine-shadcn` for
   generic CRUD + auth + account/user areas (+ future CMS/blog). Custom
   RPC-first modules (Units, Payments, Dispatch, Inspection) run on plain
   TanStack Query + Supabase.
5. **Supabase-first data access:** PostgREST + RPCs + Edge Functions; Next.js
   API routes are a last resort. Shared payment/webhook logic (M-Pesa/PayPal)
   migrates to Edge Functions (or Hono + Cloudflare) so web/Flutter/WhatsApp
   share one brain.
6. **Dedicated `admin` Postgres schema** for admin-only RPCs/views/tables;
   `public` stays storefront/shared; the storefront never reads `admin.*`;
   `admin.*` is **not** in PostgREST's exposed schemas by default; RLS on
   `admin.*` keyed to staff roles; the service-role key is server-side only.
7. **Storage split:** Cloudflare R2 (public) for catalog/marketing media;
   Supabase Storage (private, RLS) for evidence/sensitive assets — inspection
   photos, data-wipe certificates, IMEI-labelled shots, user documents — plus
   internal objects.
8. **Design:** the admin is built on the **new unified token contract** from day
   one (its clean room), deliberately distinct from today's storefront.
   Semantic-tokens-only; brand = dark-emerald (`#2ed13e` @ 500); dark =
   true-black `#000` canvas + near-black elevated surfaces; light = white.
   `DESIGN.md` is the token source of truth (see §Design tokens).
9. **Recommendations engine:** admin-managed rules; the storefront reads a
   computed view — this also resolves the deferred PDP "related offers".
10. **Docs:** this page is canonical; `ROADMAP.md` stays lean (priority-0). The
    finalization commits straight to `main`; the release workflow runs only on
    `main` and ignores `*bot` authors (so Renovate can't trigger releases).

---

## Design principles (north star)

- **Fast, keyboard-first.** Command palette (`⌘/Ctrl-K`) + two-key nav are the
  spine; sub-100ms navigation, optimistic edits.
- **The database stays the source of truth; the admin renders and forwards
  intent.** No business math in the UI (fat-DB survives the client-forward
  shift).
- **Every consequential action is logged and reversible.** Reliable, awaited
  audit writes on orders/payments/units; prefer an undo toast over a confirm
  dialog for frequent actions.
- **Role-aware from day one.** Named staff accounts + roles; shared logins are
  banned (they void the audit trail).
- **Mobile-usable, not mobile-first.** Bench/counter/dispatch flows work on a
  phone; deep config can be desktop-only.
- **One physical device = one record.** Serialized per-IMEI inventory shapes the
  whole model.
- **Honest by construction.** Grade, battery %, and real per-unit photos are
  captured as evidence and retained for disputes.
- **Boring core before clever layer.** A correct Orders/Units/Payments/Settings
  spine first; command palette, saved views, analytics, AI grading later.

---

## App structure & separation

One Next app; the admin lives in a route group, not a second app. Separation is
by convention + an **import-boundary lint rule**, not a workspace boundary.

```
pedie/                          # single Next app (existing repo)
├─ src/
│  ├─ app/
│  │  ├─ (storefront)/          # public storefront routes (RSC-first; legacy tokens until rebrand)
│  │  ├─ (account)/             # customer account area (shallow; killswitch concern)
│  │  ├─ (elpida)/              # admin, mounted at /elpida (client-forward)
│  │  └─ globals.css            # the single unified theme (:root + .dark, oklch)
│  ├─ components/
│  │  ├─ ui/                    # shadcn/ui primitives + shared design system
│  │  └─ admin/*                # admin-only composed UI (built on components/ui)
│  ├─ lib/
│  │  └─ admin/*                # admin-only fetchers, actions, effect boundaries
│  └─ proxy.ts                  # gates /elpida (+ storefront noindex)
└─ supabase/
   ├─ migrations/               # public.* (storefront/shared) + admin.* (admin-only)
   └─ functions/                # Edge Functions: M-Pesa/PayPal webhooks, GSMA, eTIMS
```

**Separation rules (enforced by lint + review):**

- **The storefront never imports admin code** (`lib/admin/*`,
  `components/admin/*`, or the `(elpida)` group). An import-boundary lint rule
  fails the build on any storefront → admin import.
- Admin **extends shared** code (`components/ui`, `lib/*`); it never depends on
  storefront-specific internals.
- **No admin concept lives in the storefront.** Grep and strip on sight; a
  storefront break on removal is a security signal.
- Route-based code-splitting keeps admin JS (Refine, TanStack Table, …) out of
  storefront bundles and vice-versa.

shadcn primitives live in **`components/ui`** so the admin consumes them now and
the storefront adopts them at its rebrand — the migration is a values/component
swap in place, not a cross-app move.

---

## Technology stack

The admin reuses the storefront's **backend brain** (DB, auth, types, RPCs,
realtime) but gets its own **client-forward body**.

| Layer                       | Choice                                                                                                                               |
| :-------------------------- | :----------------------------------------------------------------------------------------------------------------------------------- |
| Framework                   | Next.js 16 App Router; the **`(elpida)` route group is client-forward** — RSC only for the shell/auth gate + heavy read-only reports |
| Client data/state           | TanStack Query v5 (caching, background refresh, optimistic mutations, dedup)                                                         |
| Data grids                  | TanStack Table v8 + TanStack Virtual for dense grids (Units ledger, Payments); shadcn Table for light lists                          |
| UI system                   | shadcn/ui (Radix + Tailwind) in `components/ui`                                                                                      |
| Forms                       | react-hook-form + Zod (reuse SupaZod schemas)                                                                                        |
| Command palette / URL state | cmdk (shadcn `Command`) + nuqs (saved, shareable filtered views)                                                                     |
| Charts                      | Recharts via shadcn charts; ECharts only for very large reconciliation sets; Nivo for specialized (heatmaps/sankey) later            |
| CRUD/auth accelerator       | Refine (`@refinedev/supabase` + `@ferdiunal/refine-shadcn`), scoped                                                                  |
| Auth + authz                | Supabase Auth (staff) + RLS + `authorize()` + custom access-token hook                                                               |
| Realtime                    | Supabase Realtime (Postgres Changes + Broadcast)                                                                                     |
| Backend logic               | Postgres RPCs + Effect-TS boundary + Edge Functions (shared across clients)                                                          |
| Deploy                      | Vercel (single Next app; no workspaces)                                                                                              |

**shadcn ≠ TanStack redundancy:** shadcn's data-table is _built on_ TanStack
Table and shadcn charts _are_ Recharts — shadcn is the styled layer over those
engines. Use shadcn table for light lists; drop to headless TanStack Table +
virtualization only for the dense, Supabase-Studio-like grids.

---

## Data & security architecture

### The `admin` schema

- Admin-only RPCs/views/tables live in `admin.*`; `public.*` is storefront +
  shared. `admin` views may read `public`; `public` must never read `admin`.
- `admin` is **excluded from PostgREST's exposed schemas by default** — it is
  unreachable from the browser (anon/authenticated) until explicitly exposed and
  granted to the staff/service role. Respects the no-affixes law (the schema
  _is_ the namespace).
- The admin client calls `supabase.schema('admin').rpc(...)` (or a client pinned
  to `db: { schema: 'admin' }`). Type-gen includes both schemas
  (`--schema public,admin`); Refine admin resources set
  `meta: { schema: 'admin' }`.
- `SECURITY DEFINER` functions keep `search_path = ''` and fully-qualify.

### Staff RBAC

- Staff are `auth.users` rows + a `staff_roles` table (roles: owner, manager,
  ops/support, finance, inspector, dispatch, viewer).
- A **custom access-token hook** injects the role claim into the JWT
  (`app_metadata` — never `user_metadata`); an `authorize(permission)`
  security-definer function powers both RLS policies and Refine's
  `accessControlProvider`.
- RLS on `admin.*` is keyed to those claims; `WITH CHECK` on every update. The
  **service-role key is server-side only** (Edge Functions / Next server) —
  never in the browser.

### Access & auth portal (elpida)

`/elpida` is the **codename for `/admin`** — the mount path of the admin app.
(`elpida` is simply a word the owner likes; no deeper meaning. `/admin` is
avoided as the public entry because it is a bot/DDoS magnet — obscurity trims
noise, it is **not** the security boundary. The real gate is `proxy.ts` + RBAC.)
It mounts the admin route group (`app/(elpida)`) inside the single Next app.

**Shared login, role-based redirect (this milestone's scope):**

- **`/auth` (storefront) stays the functional login** (Supabase Auth). Its scope
  here is a **Refine `authProvider` upgrade + boy-scout fixes** — not a
  redesign, not hidden.
- On successful auth the post-login **redirect is role-based**: staff/admins →
  **`/elpida`** (each role landing where its perms allow); everyone else → their
  permitted destination. **Fallback → an error page, never `/` (home)** when the
  target isn't allowed.
- Redirecting to the string `/elpida` is a URL, not an import — the storefront
  never imports admin code, and the role lookup reads shared identity/roles, not
  admin internals (separation preserved).
- **`/elpida` (the admin route group) is `proxy.ts`-gated:** the proxy validates
  the staff session + perms on every request and denies unauthorized access to
  an error page (no revealing redirect). The exact perm checks are defined by
  the roles / RBAC design (next).

**Explicitly out of scope now (left shallow):** the account-killswitch deep
integration. Today `AUTH_DISABLED` shallowly hides the profile entry + account
links; it is conceptually an **`/account`** concern (the post-login customer
dashboard), not `/auth`. `/auth` stays reachable if typed — a harmless legacy-v2
easter egg — and `/account` isn't compiled today, so it 404s regardless. The
"accounts temporarily disabled" notice/404 is deferred.

### API & realtime

- Data access is Supabase-first (PostgREST + RPCs + Edge Functions). Shared
  payment/webhook logic migrates to Edge Functions (or Hono + Cloudflare) so
  web/Flutter/WhatsApp reuse it (<5% bespoke Next API).
- Supabase Realtime: Postgres Changes for order/payment/unit status; Broadcast
  for dispatch/notification feeds. Scoped private channels; clean up on unmount.

### Storage

- **Cloudflare R2 (public):** catalog + marketing media.
- **Supabase Storage (private, RLS):** evidence + sensitive — inspection photos,
  data-wipe certificates, IMEI-labelled shots, user documents — plus internal
  objects. Evidence must never sit on a public bucket.

---

## Design tokens (the unified contract)

Full token values live in **`DESIGN.md`** (source of truth) and in the app's
single theme at `src/app/globals.css` (`:root` + `.dark`, oklch), with the
shadcn primitives in `src/components/ui`. Components reference **semantic tokens
only**, so one edit rebrands app-wide — the admin adopts it now; the storefront
migrates at its rebrand (until then it is knowingly non-compliant; see the
DESIGN.md deprecation note).

- **Brand:** dark-emerald ramp, `#2ed13e` @ 500. `--primary` is a fill with
  near-black text; green _text on white_ uses emerald 600/700 (contrast).
- **Dark:** true-black `#000` canvas + near-black elevated surfaces
  (`#0d0f0e`→`#161917`) so depth reads and there's no halation. **Light:**
  white.
- **Neutrals:** a whisper of green so grays feel cohesive with emerald.
- **Semantics:** destructive/red, warning/amber, info/blue, success = emerald;
  `--chart-1..5`; a sidebar token group; `--radius: 0.5rem` (denser than the
  storefront). Affix-free: primitives are hue-stop names (`--emerald-500`),
  components use semantic tokens (`--primary`, `--card`).

---

## Information architecture

A grouped left sidebar (collapsible to an icon rail), Settings isolated at the
bottom, a command palette over the top.

```
Overview                       ← home dashboard
OPERATE   → Orders · Payments & Finance · Deliveries · Returns/RMA · Trade-In · Repairs
CATALOG   → Products · Units (serialized) · Collections
Customers                      (+ light CRM)
GROW      → Discounts & Promotions · Content (banners, nav, pages, SEO) · Analytics
Communications                 (WhatsApp inbox, templates, notification rules)
Settings                       (store · payments · shipping & zones · taxes & eTIMS ·
                                team & roles · API & webhooks · notifications · legal)
```

Global: `⌘/Ctrl-K` command palette (search + jump + actions), a notifications
drawer, the user/env menu. Each nav item advertises its keyboard shortcut.

---

## Layout — shell & page archetypes

**Shell:** sidebar (240–280px / 56–64px icon rail; full-screen drawer on
mobile); minimal top bar (toggle, breadcrumb/title, search, notifications,
avatar) with a delayed top progress bar; auto breadcrumbs; page-header actions
(primary + overflow); a bulk-action bar that overlays the toolbar on selection.

**Five reusable archetypes** cover ~90% of screens:

1. **Overview dashboard** — KPI cards with deltas, a trend chart, an activity
   feed, quick-action cards. Actionable, not decorative.
2. **Resource list/grid** — header · toolbar (search, filter chips, saved views,
   column picker, export) · data table (sticky header, sortable, checkboxes, row
   actions) · footer (count, pagination). Empty states keep the toolbar.
3. **Entity detail/editor** — two columns (form + metadata sidebar), tabbed
   sub-sections (Overview/Activity/Related), header Save +
   destructive-in-overflow, inline/optimistic edit, opened as a side panel from
   a list.
4. **Wizard/create** — multi-step, per-step validation, draft autosave.
5. **Settings** — secondary category sidebar + per-category form, deep-linkable,
   auto-save for low-stakes / explicit Save for high-stakes, a Danger Zone.

---

## Cross-cutting UX system

| Affordance                                                                                                                                                                                | Tier      |
| :---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------- |
| Toast feedback; basic global search; RBAC; audit timeline on financial entities; responsive; empty states                                                                                 | **Must**  |
| Command palette (⌘K fuzzy); saved & URL-serialized views; bulk actions (+ cross-page select); inline/optimistic edit; keyboard shortcuts; undo toast; notification drawer; draft autosave | **Good**  |
| Customisable dashboard widgets; dark-mode toggle polish; multi-environment switcher                                                                                                       | **Later** |

---

## Modules (tiered: [M] must · [G] good · [L] later)

**Overview** — [M] KPI strip (revenue, orders, AOV, units) + action queues
(unfulfilled, unmatched M-Pesa, flagged units, open RMAs, pending payouts) +
activity feed; [G] trend chart, low-stock/failed-payment cards, real-time order
stream.

**Orders & Fulfilment** — [M] list (filter by status/channel/payment/bag type,
saved views, export); detail (items with the specific unit/IMEI, address,
payment state, timeline, notes; actions: fulfil, cancel, refund, resend receipt,
issue eTIMS invoice); fulfilment **binds the specific IMEI** to the order. [G]
draft/manual orders, bulk actions. [L] post-placement order editing.

**Catalog — Products / Units / Collections**

- Products (models/variants/offers): [M] list + editor (specs, SEO, publish),
  offer/listing management; [G] bulk import, SEO preview.
- **Units — serialized inventory (refurb core):** state machine
  `Intake Pending → In Inspection → Quarantined → Graded/In Stock → Listed → Reserved → Sold → Returned → Under Repair → Written Off`.
  [M] unit detail (IMEI/serial, model, source + cost basis, grade, battery %,
  status, location, linked listing/order, IMEI-check record, wipe cert, photos,
  event log); inventory ledger (scan-to-open); intake queue + bulk intake
  register; IMEI/GSMA + activation-lock check + quarantine queue; grading
  against an admin-managed rubric; inspection checklist + data-wipe attestation
  (gates stock-in); photography pipeline (evidence, gates listing). [G] per-unit
  cost/margin, batch/supplier grouping, watermarking. [L] AI cosmetic grading,
  automated diagnostics station, multi-location, per-unit profitability.
- Collections: [M] manual + rule-based membership, sort order. [L] scheduled
  activation.

**Payments & Finance** — [M] M-Pesa STK monitor (result-code state machine +
re-query); C2B unmatched-payments queue (match by order→phone→fuzzy→manual);
reconciliation dashboard (miss-rate, duplicate guard on `MpesaReceiptNumber`);
settlement ledger; reversals/refunds (maker-checker above a threshold); B2C
payouts (trade-in, bulk, maker-checker); **eTIMS** invoice generation + register

- credit/debit notes + KRA item-code library; per-unit COGS + gross margin. [G]
  buyer-initiated eTIMS, eTIMS stock records, FX cost basis, margin alerts. [L]
  FIFO costing.

**Deliveries & Logistics** — [M] shipment creation via courier API (Kenya
landmark address model — no postcode; GPS/Places); live tracking; zones + SLAs;
pickup-point selector; COD/pay-on-delivery controls (eligibility caps,
pre-dispatch OTP, rider COD logging, remittance reconciliation, fraud
indicators); failed-delivery queue. [G] rider dispatch board, delivery KPIs,
visual zone-map editor. [L] landmark autocomplete DB.

**Returns & Warranty (RMA)** — [M] warranty config by grade; RMA case list +
detail
(`Submitted → Under Review → Approved → Return Shipping → Received → Inspection → Resolved`)
linked to order + unit; resolution flows (refund via M-Pesa reversal/B2C,
replacement from stock with re-grade, reject). [G] self-service portal,
warranty-expiry check, fault-frequency analytics, supplier pass-through. [L] AI
photo triage, NPS.

**Trade-In & Repairs** (reuse the intake/inspection + payout spine) — Trade-In:
[M] quote (buyback matrix + IMEI check at quote), queue/detail with
counter-offer, B2C M-Pesa payout, received devices flow into intake. Repairs:
[M] job ticket
(`Created → Diagnosing → Awaiting Parts → In Repair → QC → Ready → Collected`),
customer-owned devices segregated from inventory, parts usage + invoice. [G]
walk-in quotes, status notifications, deposits, repair warranty, technician
workload. [L] dynamic buyback pricing, parts POs, repair→buyback conversion.

**Customers (light CRM)** — [M] list (search by name/email/phone/spend); profile
(contact, order history, addresses, status, internal notes) with view/edit +
erase/export sub-permissions; new-vs-returning + repeat rate. [G] tags, RFM
badge, message-on-WhatsApp shortcut, LTV. [L] full CRM/campaigns (use a
dedicated tool).

**Grow — Discounts / Content / Analytics** — Discounts: [M] codes (limits,
expiry, restrictions) + automatic discounts + list + "sales by code"; [G] BXGY,
free-shipping, stacking priority, bulk generation. Content/CMS: [M] collections,
hero banners, nav builder, static pages, per-entity SEO; [G] blog, scheduled
banners, OG tags; [L] full page-builder. Analytics: [M] home widgets + a reports
section (sales/net/orders/AOV, sales-by-product + margin, discounts, returns
rate, inventory/low-stock, new/returning + repeat) with date-range + compare +
CSV; [G] channel/payment-method split, cohort/LTV, depletion-risk; [L] SQL/query
builder, predictive.

**Communications (WhatsApp / SMS)** — [M] WhatsApp multi-agent inbox (collision
detection, order history alongside chat); template manager (Meta approval);
automated notification rules on order state changes; opt-in consent manager;
SMS/OTP (Africa's Talking) with E.164 phone normalisation + bilingual EN/SW. [G]
chatbot/AI handover, order-creation from chat, number quality monitor. [L]
marketplace order sync (Jumia/Kilimall), Airtel Money.

**Settings & Governance** — [M] settings (store, payments, shipping & zones,
taxes & eTIMS, team & roles, API & webhooks — HMAC-signed + retry + delivery
log, notifications, legal); RBAC (preset roles + granular per-section
permissions); audit log (who/what/when, order-level timeline, distinct view
permission); in-app notification drawer + CSV import/export. [G] custom roles,
2FA, audit export, bulk price/status, import preview/rollback. [L] SSO,
multi-store scopes, SIEM.

---

## Recommended phasing

- **Phase A — Functional core admin (`v0.0.0-alpha.3` definition of done).** The
  team can drop Supabase Studio. In-app scaffold (the `(elpida)` route group +
  shadcn/ui + the unified `globals.css` tokens + the import-boundary lint) →
  Shell + IA + the 5 archetypes; RBAC + audit; Orders (IMEI-bound fulfilment);
  Products + **Units** (intake, IMEI/GSMA, quarantine, grading, inspection +
  wipe, photography, ledger); Collections; Payments core (M-Pesa monitor, C2B
  unmatched, reconciliation, reversals, B2C payouts) + per-unit COGS/margin;
  Settings; Customers; core analytics.
- **Phase B — Compliance, logistics, comms.** eTIMS (hard gate before scaling
  volume); Deliveries; Returns/RMA; WhatsApp + SMS; Discounts; Content/CMS.
- **Phase C — Premium layer + new revenue lines.** Command palette, saved views,
  bulk actions, inline edit, undo, notification drawer; Trade-In; Repairs;
  advanced analytics; rider dispatch board.
- **Phase D — Later / YAGNI (captured, not scheduled).** AI grading, automated
  diagnostics, dynamic buyback pricing, marketplace sync, Airtel Money,
  multi-location, customisable dashboards, SSO, full CMS builder, full CRM.

---

## Reference-audit good-to-haves (candidates only)

Harvested from the deprecated PoC and EverShop as a candidate shelf — **not**
decisions. Pull from here when sequencing.

**Additive candidates:** attribute-group / spec templates and admin-defined
**metafields** (typed custom fields on any entity, JSONB — warranty terms, eTIMS
per-category fields, CRM fields) [G]; **product recommendations + diagnostics**
(global→category→product override; also powers the PDP related-offers) [G];
**media library + smart uploader** + **storage reconciliation** (orphan diff)
[G]; **bulk catalog import (JSON PIM) + ingestion journal** and a **color
dictionary** [G]; a **staging → review → commit** workspace repurposed for bulk
IMEI batch intake [G]; **shipping package templates** (per-product dimensions
for courier quotes) [G]; **scheduled rollout plans** for CMS/promo go-live [G];
**widget placement** (multi-route/area) [G]; **richer coupon conditions**
(customer-group, prior-purchase) [G]; **SEO SERP preview** [G]; **background-job
run log + live job terminal** (M-Pesa recon / eTIMS batch / IMEI checks) [G];
newsletter + reviews moderation [G]; assisted marketplace sourcing [L]; blog +
comment moderation [L]. Carry the small niceties: KE-locale dates everywhere,
floating bulk-action dock, double-click-to-edit, inline "create-on-the-fly" from
selectors, list RPCs that return `total_count`, a shared `exportToCsv`, a
`customerNotified` flag on timeline events.

**DO NOT ADOPT (guardrail):** `window.confirm/alert/prompt`; stub pages as live
routes; client-only (Zustand) staging = data loss; fire-and-forget audit writes;
`router.refresh()`/`window.location.reload()` as the mutation response; admin
client inline in pages; `@app-types/banned/*`; silent `Promise.allSettled`
zero-fallbacks; EverShop's server-rendered `Area` injection, embedded-GraphQL
data layer, custom query-builder, CSV-string ACL, module DI, iframe
page-builder. All are already precluded by the locked stack.

**Table UX north star (later):** the Units/Orders/Payments grids target
**Supabase Studio's table editor** — dense, inline cell edit, column-type aware,
visual filter/sort builder, keyboard nav, sticky headers.

---

## Implementation notes

- **Scaffold (single app):** add the `(elpida)` and `(account)` route groups,
  `lib/admin/*` + `components/admin/*`, shadcn/ui in `components/ui`, the
  unified tokens in `src/app/globals.css`, and the import-boundary lint rule
  (storefront ⇏ admin). No workspaces, no app move. Grep-and-strip any stray
  admin concept from the storefront. (Split `(elpida)` into its own app later
  only if a concrete need arises.)
- **Release workflow:** run only on `main` and ignore `*bot` authors so Renovate
  can't trigger releases (re-enable Renovate once stable). Docs-only commits
  (this one) don't touch `src/**`, so they don't cut a release.
- **DESIGN.md** is revamped to this unified token contract with a deprecation
  note; the storefront is knowingly in violation until its rebrand phase.

---

## Sources

Industry best practice (Shopify, Medusa, Saleor, commercetools, Stripe, Linear
for admin UX; Back Market, Stenfox, GSMA, Claimlane, Reusely, Cellivo for refurb
ops; Safaricom Daraja, KRA eTIMS, Sendy/Pickup Mtaani/Motorspeed, Africa's
Talking, WhatsApp BSPs for Kenya; Refine + Supabase RLS/RBAC + multi-client
patterns for the stack). Full source list lives in the thread that produced this
spec.
