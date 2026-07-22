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
├── scripts/                 # Postgres types sync and db generation tooling
├── src/                     # Core application source tree
│   ├── app/                 # Next.js App Router folders and route handlers
│   ├── components/          # Universal React UI primitives
│   ├── config/              # Multi-environment configurations and validation
│   ├── emails/              # Transactional email designs (Resend API)
│   ├── hooks/               # Client-side React lifecycle hooks
│   ├── lib/                 # Core server actions, fetchers, and payment SDKs
│   ├── providers/           # React Theme, Toast, and Query settings
│   ├── schemas/             # Custom Zod domain validation contracts
│   └── store/               # global Zustand storefront overlay states
├── supabase/                # Postgres migration files and container setups
├── tests/                   # Happy-dom UI, RSC components, and Playwright tests
└── types/                   # Auto-generated database raw types
```

---

## Key Entry Points and Routing Table

Storefront pages reside under grouping sub-routers in `src/app/`:

### 1. Storefront Route Group `src/app/(store)/`

Handles general buyer navigation:

- Product Detail Page (PDP): `products/[slug]/page.tsx`
  - Client interface: `products/[slug]/_components/product-detail-client.tsx`
  - Checkout/variant drawer: `products/[slug]/_components/checkout-module.tsx`
- Product Listing Page (PLP) (Categories): `shop/[slug]/page.tsx`
- Product Listing Page (PLP) (Collections): `shop/collection/[slug]/page.tsx`
- Homepage Showcase: `page.tsx`
  - Grid: `_components/catalog-grid.tsx`
  - Filters: `_components/filter-sidebar.tsx`
  - Suggestions: `_components/search-bar.tsx`

### 2. Checkout Route Group `src/app/(checkout)/`

Handles transaction stages:

- Main Accordion: `checkout/page.tsx`
- Address Form: `checkout/_components/shipping-form.tsx`
- Order Summary: `checkout/_components/order-summary.tsx`
- Capture Receipt: `checkout/confirmation/page.tsx`

### 3. API Endpoints `src/app/api/`

Processes background calls:

- M-Pesa STK Push Hook: `api/payments/mpesa/stkpush/route.ts`
- M-Pesa Safaricom Callback: `api/payments/mpesa/callback/route.ts`
- PayPal Create Session: `api/payments/paypal/create/route.ts`
- PayPal Capture Hooks: `api/payments/paypal/capture/route.ts`

---

## Core Server-Side Data Fetchers `src/lib/data/`

All data fetch operations reside under `@data/*`:

- **`brands.ts`**: Fetches active device log brands (Apple, Samsung, Google).
- **`categories.ts`**: Resolves categorizations, sitemaps, and PDP parent
  mappings.
- **`filters.ts`**: Resolves search facet configurations (attributes,
  conditions, price ranges).
- **`orders.ts`**: Queries buyer transaction histories, invoice items, and
  payment status.
- **`reviews.ts`**: Resolves average stars and reviews lists per variant.
- **`search.ts`**: Executes multi-attribute text searches.
- **`seo.ts`**: Passes dynamic JSON-LD data from the database.

---

## Server Actions `src/lib/actions/`

Operations mutating state map to:

- **`checkout.ts`**: Validates address payloads, triggers `checkout_bag` RPC,
  and initiates payment gateway links.
- **`orders.ts`**: Modifies/deletes active shopping bag line items
  (`order_items`).

---

## Database Type Mapping

- **`types/supabase.ts`**: Direct, auto-generated TypeScript mappings
  representing the Postgres database structure. Do not update manually;
  regenerate using `bun db types`.
- **`src/schemas/supazod.ts`**: Transpiled Zod schemas mirroring every row,
  insert, update structure in PostgreSQL.
- **`src/schemas/checkout.ts`**: Custom shipping schemas
  (`shippingAddressSchema`) for the checkout pipeline.

---

## Command Scripts `scripts/`

Utility automation and local pipeline tooling:

- **`migrate.ts`**: The Cloudflare R2 workspace backup, state synchronization,
  and restore utility (`bun run mg`).
- **`mock-mpesa-callback.ts`**: Local tester mocking callback responses for
  Safaricom STK push hooks.
- **`supabase.sh`**: Interface orchestrating local database containers, schema
  generation, and seed loads.
