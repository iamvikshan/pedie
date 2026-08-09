---
type: Reference
title: Repository Source Map
description:
  Structural layout of the Pedie repository, key modules, routing
  configurations, database schemas, and tool paths.
tags: [source-map, layout, files, entrypoints]
---

# Repository Source Map

This document details the directories, major files, and configurations that
compile the Pedie system. Use this index to locate functional modules.

## Directories Layout

```
├── .github/                 # CI/CD Workflows, release, and auto-update configs
├── openwiki/                # Generated system documentation files
├── public/                  # Static assets and site icon payloads
├── scripts/                 # Postgres types sync, db tooling, CI reporter, guards
│   └── db/                  # supabase.sh orchestrator + snapshot/repair/carry/supazod modules
├── src/                     # Core application source tree
│   ├── app/                 # Next.js App Router folders and route handlers
│   ├── components/          # Universal React UI primitives (ui, admin, orders, particles)
│   ├── config/              # Environment configs, CSP, schema validation, site constants
│   ├── emails/              # Transactional email designs (Resend API)
│   ├── hooks/               # Client-side React lifecycle hooks
│   ├── lib/                 # Server actions, fetchers, payments, auth, security, email, seo
│   ├── providers/           # React auth provider
│   ├── proxy.ts             # Next.js middleware: edge staff gate + noindex on non-prod
│   ├── schemas/             # Custom Zod domain validation contracts + auto-generated supazod
│   ├── store/               # Zustand storefront overlay states (bag, filters, toast)
│   └── utils/               # Shared client helpers (cn, url, user)
├── supabase/                # Postgres migration baseline and container setups
├── tests/                   # Happy-dom UI, RSC components, and Playwright tests
└── types/                   # Auto-generated database raw types
```

---

## Middleware and Edge Gate `src/proxy.ts`

The Next.js middleware (`proxy` export, configured in `src/proxy.ts`) runs on
every non-asset path and does two things:

1. **Staff gate for `/elpida`**: any request to `/elpida` or `/elpida/*` is
   checked against the Supabase JWT `app_metadata.is_staff` claim. Non-staff
   requests are rewritten to `/not-found` so the admin area is not revealed.
   This is a coarse edge gate only; the `(elpida)` layout re-checks the
   `staff_members` roster for instant revocation, which is authoritative.
2. **Staging noindex**: non-production hostnames receive an
   `X-Robots-Tag: noindex, nofollow, noarchive` header.

Matcher excludes `api`, `_next/static`, `_next/image`, and `favicon.ico`.

---

## Key Entry Points and Routing Table

Storefront pages reside under grouping sub-routers in `src/app/`:

### 1. Storefront Route Group `src/app/(store)/`

Handles general buyer navigation:

- Homepage: `page.tsx` (renders `_components/hero-banner.tsx`,
  `_components/catalog-grid.tsx`, `_components/popular-categories.tsx`).
- Product Detail Page (PDP): `products/[slug]/page.tsx`
  - Client interface: `products/[slug]/_components/product-detail-client.tsx`
  - Variant selector: `products/[slug]/_components/variant-selector.tsx`
  - Offer stack: `products/[slug]/_components/offer-stack.tsx`
  - Checkout/variant drawer: `products/[slug]/_components/checkout-module.tsx`
  - Offer resolution logic: `products/[slug]/_components/resolve-offer.ts`
- Product Listing Page (PLP) (Categories): `shop/[slug]/page.tsx`
- Product Listing Page (PLP) (Collections): `shop/collection/[slug]/page.tsx`
- Search: `search/` route with API-backed suggestions
- Static content routes: `about/`, `blog/`, `careers/`, `contact/`, `faq/`,
  `privacy/`, `quality/`, `repairs/`, `returns/`, `shipping/`, `story/`,
  `sustainability/`, `terms/`, `trade-in/`, `track/`, `cookies/`
- Orders lookup: `orders/`
- Shared storefront components: `_components/` (header, footer, mega-menu,
  bag-drawer, search-bar, filter-sidebar, catalog-card, product-card, etc.)

### 2. Checkout Route Group `src/app/(checkout)/`

Handles transaction stages:

- Main checkout accordion: `checkout/page.tsx`
  - Flow orchestrator: `checkout/_components/checkout-flow.tsx`
  - Contact + shipping form: `checkout/_components/shipping-form.tsx`
  - Contact form: `checkout/_components/contact-form.tsx`
  - Order summary: `checkout/_components/order-summary.tsx`
  - Coupon input: `checkout/_components/coupon-input.tsx`
  - Inline sign-in: `checkout/_components/inline-sign-in.tsx`
  - M-Pesa payment: `checkout/_components/mpesa-payment.tsx`
  - PayPal payment: `checkout/_components/paypal-payment.tsx`
  - Payment method selector: `checkout/_components/payment-methods.tsx`
  - Payment recovery: `checkout/_components/payment-recovery.tsx`
- Capture Receipt: `checkout/confirmation/page.tsx`

### 3. Auth Route Group `src/app/(auth)/`

Handles authentication:

- Sign-in page: `auth/page.tsx`
- OAuth callback: `auth/callback/`
- Auth UI components: `auth/_components/`

### 4. Account Route Group `src/app/_account/`

Handles authenticated buyer account pages (private, not a route group):

- Account dashboard: `account/page.tsx`
- Account layout: `account/layout.tsx`
- Order history: `account/orders/`
- Settings: `account/settings/`
- Account UI: `account/_components/`

### 5. Admin Back Office `src/app/(elpida)/`

Staff-only admin console (see [Admin Workspace Architecture](admin.md) for the
full spec):

- Staff gate layout: `elpida/layout.tsx` (re-checks `staff_members` roster)
- Dashboard: `elpida/elpida/page.tsx`
- Admin orders: `elpida/elpida/orders/`

### 6. API Endpoints `src/app/api/`

Processes background calls:

- **M-Pesa STK Push Hook**: `payments/mpesa/stkpush/route.ts`
- **M-Pesa Safaricom Callback**: `payments/mpesa/callback/route.ts`
- **M-Pesa Status Poll**: `payments/mpesa/status/route.ts`
- **PayPal Create Session**: `payments/paypal/create/route.ts`
- **PayPal Capture**: `payments/paypal/capture/route.ts`
- **PayPal Webhook**: `webhooks/paypal/route.ts` (distinct from capture; handles
  async PayPal webhook events)
- **Newsletter Subscribe**: `newsletter/route.ts`
- **On-demand Revalidate**: `revalidate/route.ts`
- **Search Suggestions**: `search/suggestions/route.ts`

---

## Core Server-Side Data Fetchers `src/lib/data/`

All data fetch operations reside under `@data/*`:

- **`brands.ts`**: Fetches active device log brands (Apple, Samsung, Google).
- **`categories.ts`**: Resolves categorizations, sitemaps, and PDP parent
  mappings.
- **`collections.ts`**: Homepage collection carousels; reads
  `vw_homepage_collections` with flattened product cards.
- **`filters.ts`**: Resolves search facet configurations (attributes,
  conditions, price ranges).
- **`offers.ts`**: Storefront PLP product queries via `get_filtered_products`
  RPC and `vw_storefront_plp`; PDP data via `get_pdp_data` RPC.
- **`orders.ts`**: Queries buyer transaction histories, invoice items, and
  payment status.
- **`reviews.ts`**: Resolves average stars and reviews lists per variant.
- **`search.ts`**: Executes multi-attribute text searches.
- **`seo.ts`**: Passes dynamic JSON-LD data from the database (see
  [Domain Concepts](../domain/concepts.md)).

---

## Server Actions `src/lib/actions/`

Operations mutating state map to:

- **`orders.ts`**: Cart line-item mutations, `checkout_bag` RPC invocation,
  shipping address validation, and payment gateway initiation (M-Pesa STK push,
  PayPal order creation).
- **`order-claim.ts`**: Guest order claim linking via `payment_identity` hash.
- **`notifications.ts`**: Notification dispatch and delivery.

---

## Application Library Tree `src/lib/`

Beyond `data/` and `actions/`, the library tree owns these subsystems:

- **`effect.ts`**: Effect-TS primitives, tagged errors
  (`SupabaseQueryError`, `SupabaseRPCError`, `ValidationError`,
  `NotFoundError`), and `queryEffect` wrapper (see
  [Architecture Overview](overview.md)).
- **`session.ts`**: Session resolution helpers.
- **`format.ts`** / **`format/price.ts`**: Currency and price formatting.
- **`motion.ts`**: Animation variant presets.
- **`pagination.ts`**: Page calculation utilities.
- **`supabase/`**: Client/server/middleware/admin Supabase factory wrappers
  (`client.ts`, `server.ts`, `middleware.ts`, `admin.ts`, `cookies.ts`,
  `utils.ts`, `static.ts`). These are the only sanctioned import paths for
  `@supabase/*` — direct imports are banned.
- **`payments/`**: Payment gateway SDK wrappers
  (`mpesa.ts` Daraja STK push, `paypal.ts` REST capture).
- **`auth/`**: Auth index and `staff.ts` staff-claim resolver.
- **`security/`**: `magicBytes.ts` file-type validation, `rateLimit.ts`
  Upstash Redis rate limiting.
- **`email/`**: `client.ts` (Resend client), `send.ts` (dispatch),
  `payment-confirmation.ts`, `account-action.ts`.
- **`seo/`**: `metadata.ts` and `structuredData.ts` helpers.
- **`helpers/`**: `orderClaim.ts` and `orderOwnership.ts` (server-side order
  ownership checks).
- **`slug/`**: Slug composition utilities.
- **`admin/`**: Admin back-office support — `nav.ts` navigation config and
  `refine/` (Refine data provider, access control, resources).
- **`api/`**: Internal API helper layer.

---

## Configuration `src/config/`

- **`index.ts`**: Site-wide constants (`SITE_DOMAIN`, WhatsApp, etc.) and
  config barrel.
- **`envs/`**: Per-environment overrides — `local.ts`, `preview.ts`,
  `production.ts`, `utils.ts`.
- **`environment.ts`**: Environment variable resolution.
- **`schema.ts`**: Zod validation schema for environment variables.
- **`csp.ts`**: Content Security Policy configuration.
- **`counties.ts`**: Kenyan county list for shipping address forms.
- **`hero.ts`**: Homepage hero banner content.
- **`promises.ts`**: Pedie promise/quality badge content.

---

## Schemas `src/schemas/`

- **`supazod.ts`**: Auto-generated Zod schemas mirroring every row, insert, and
  update structure in PostgreSQL. Do not edit manually; regenerate via
  `bun scripts/db/supazod.ts` (see [Database CLI](../operations/database-cli.md)).
- **`checkout.ts`**: Custom `shippingAddressSchema` for the checkout pipeline.
- **`offers.ts`**: Offer and PDP RPC response schemas.
- **`filters.ts`**: Available-filters schema.
- **`payment.ts`**: Payment payload schemas.

---

## Database Type Mapping

- **`types/supabase.ts`**: Direct, auto-generated TypeScript mappings
  representing the Postgres database structure. Do not update manually;
  regenerate using `bun db types`.
- **`src/schemas/supazod.ts`**: Transpiled Zod schemas (see above).

---

## Component Tree `src/components/`

- **`ui/`**: Base UI primitives (shadcn/Base UI migration target; see
  [shadcn Migration Plan](shadcn-migration.md)).
- **`admin/`**: Admin back-office components.
- **`orders/`**: Order-related shared components.
- **`particles/`**: Decorative particle/animation components.

---

## Client State `src/store/`

Zustand stores: `bagStore.ts` (bag open state), `bagContentsStore.ts` (bag item
sync), `filterStore.ts` (active filters), `toastStore.ts` (toast queue).

---

## Command Scripts `scripts/`

### Database Tooling `scripts/db/`

- **`supabase.sh`**: The `bun db` entry point. Orchestrates the local Supabase
  container stack, remote type generation, seed pulls, and dev-check. Exposes
  `start`, `pull`, `link`, `types`, `dev-check`. Delegates Zod generation to
  `supazod.ts`. See [Database CLI](../operations/database-cli.md) for the
  planned unified replacement.
- **`supazod.ts`**: Standalone Zod schema generator ported out of
  `supabase.sh`. Produces `src/schemas/supazod.ts` from `types/supabase.ts`
  without needing the Supabase CLI or an access token.
- **`snapshot.ts`**: Squashes the migration chain into one baseline file.
  Composes preamble (session SET + extension creation) + `supabase db dump
  --schema public --keep-comments` body + carried DML. Deletes merged files.
- **`carry.ts`**: Dollar-quote-depth DML collector. Scans SQL for top-level
  `INSERT`/`UPDATE`/`DELETE` (the RBAC matrix) that a schema-only dump drops,
  tracking string/comment/dollar-quote nesting to avoid collecting DML inside
  function bodies.
- **`repair.ts`**: Ledger↔repo diff planner. Reconciles
  `supabase_migrations.schema_migrations` against `supabase/migrations/` by
  pairing MCP-stamped twins, reverting fold-aways, and flagging unresolved
  repo-only versions for human confirmation. Pure: decides, does not execute.

### CI and Code Health `scripts/`

- **`ci-report.ts`**: Runs every gate and emits workflow annotations + a sticky
  PR comment summary. See
  [CI Inline Review Comments](../operations/ci-inline-review.md) for the planned
  upgrade to threaded inline review comments.
- **`guards.ts`**: Repository invariant guards (bundle size, export checks).
  Uses `scripts/guards.baseline.json` as a ratchet baseline. Run via
  `bun guards`; update baseline with `bun guards:accept`.
- **`oxlint-plugin-pedie.ts`**: Custom oxlint plugin enforcing Pedie-specific
  rules (the three-layer import map, no direct library imports).
- **`translate-profiles.ts`**: One-off translation utility for profile data.

### Backup Utility `scripts/`

- **`migrate.ts`**: Cloudflare R2 workspace backup, state synchronization, and
  restore utility (`bun run mg`). See
  [Operations Runbooks](../operations/runbooks.md).
- **`mock-mpesa-callback.ts`**: Local tester mocking Safaricom STK push callback
  responses (`bun run mock:mpesa <order_id>`).
- **`agents.sh`**: Agent environment bootstrap script.
