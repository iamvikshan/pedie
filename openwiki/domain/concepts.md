---
type: Reference
title: Domain Concepts and System Design
description:
  Core domain structures, Schema.org mappings, offer fulfillment types, database
  views/triggers, and search engine optimization strategy in the Pedie system.
resource: /types/supabase.ts
tags: [domain-concepts, databases, schema-org, seo, triggers]
---

# Domain Concepts and System Design

Pedie aligns database schemas and storefront experiences with Schema.org
e-commerce guidelines. Business rules, catalog relationships, and search
indexing signals are governed directly by database components.

## Core Catalog Topology

The catalog structure maintains a three-tier design representing products and
sellable units:

1. **`products` (Schema.org `ProductGroup`)**: Represents common design
   templates (e.g. "iPhone 15 Pro"). It acts as the container for assets,
   descriptions, brands, and parent categories.

2. **`product_variants` (Schema.org `Product`)**: Represents structural,
   sellable product configurations (e.g. "iPhone 15 Pro, 256GB, Natural
   Titanium"). It defines properties like storage capacities, color hex values,
   and active validation states.

3. **`offers` (Schema.org `Offer`)**: Represents commercial sales agreements
   (e.g. pricing, grading quality, battery health, currency, and stock levels)
   associated with a single variant. Custom legacy terms like "listing" are
   deprecated.

### Administrative Constants (`store_config` Table)

Global business parameters are kept in the `store_config` key-value table. This
governs catalog calculations dynamically:

- `deposit_threshold` (e.g., `70000` KES): Threshold dictating preorder deposit
  tiering.
- `deposit_rate_low` (e.g., `0.05` / 5%): Deposit rate below the threshold.
- `deposit_rate_high` (e.g., `0.10` / 10%): Deposit rate at or above the
  threshold.
- `whatsapp_number` (e.g., `254799020421`): Canonical contact for WhatsApp
  actions (wa.me format without leading zero or +).

This table allows admins to adjust store behavior without code redeployment.

---

## Offer Acquisition Channels & CTAs

Sellable offers (`offers.offer_type`) resolve to exactly one Customer
Call-To-Action (CTA). The `get_pdp_data` database function computes and emits a
`cta` configuration to the UI:

- **`standard`**: Pedie holds inventory in stock.
  - _UI Presentation_: "Add to Bag" (standard bag). Gated by active stock levels
    (`quantity > 0`).
- **`preorder`**: Pedie will stock the variant; requires a tiered deposit now.
  - _UI Presentation_: "Preorder" (preorder bag). Displayed regardless of
    current inventory levels.
- **`affiliate`**: An external third-party merchant holding the stock with a
  commission setup.
  - _UI Presentation_: Displays "Get it on {Source}" linked to `source_url`. If
    `source_url` is null, falls back to WhatsApp deep link.
- **`offsite`**: Referral model redirecting to Pedie's WhatsApp support line.
  - _UI Presentation_: "Order on WhatsApp" (deep link carrying PDP coordinates
    to wa.me endpoint).

### Checkout & Cart Splitting

Order instances separate customer items into distinct bags via the `bag_type`
('standard' vs 'preorder') schema. A single checkout cannot cross-mix items from
standard inventory with preorder agreements.

---

## High-Performance Database Views & Utility Functions

The database aggregates calculations, search suggestions, and structured data
via views:

### Views

- **`vw_storefront_plp`**: Flattens product variant specifications, active
  brands, and in-stock offers for category listing grids.
- **`vw_homepage_collections`**: Filters and organizes promotions for home
  sliders and hot deals collections.
- **`vw_storefront_bag_items`**: Maps active shopping carts to product names,
  selected attributes, and thumbnail assets.
- **`vw_bag_totals`**: Resolves cart financials, computing deposit sums, balance
  dues, and discount totals dynamically.
  - Preorder bags pay deposits immediately, setting `amount_due_now` to
    `deposit_sum` and calculating the remaining balance in `balance_due`.
  - Standard bags pay the net total (`subtotal` minus `discount_total`), with
    `balance_due` set to `0`.

### Utility/Helper Functions

- **`public.asset_url(p_key text)`**: Resolves a raw storage key to an absolute
  CDN URL (e.g. fallback
  `https://stuff.pedie.tech/products/generic/default.webp`). Used exclusively by
  DB-level JSON-LD structured data and media feeds.
- **`public.url_encode(p_input text)`**: Performs binary percent-encoding
  compliant with RFC-3986 for WhatsApp links.
- **`public.get_deposit_rate(p_price numeric)`**: Returns the appropriate tiered
  deposit rate based on the item price and `store_config` parameters.
- **`public.whatsapp_offer_url(p_product_name, p_variant, p_sku, p_slug)`**:
  Composes full wa.me deep links carrying the landing page context so WhatsApp
  unfurls the correct page metadata.

---

## Active Business Logic Triggers

PostgreSQL triggers govern integrity checks across tables:

1. **`on_auth_user_created`**: Synchronizes registrar signups to
   `public.profiles`.
2. **`trg_protect_profiles_privileged_columns`**: Prevents users from manually
   altering billing roles or administrative rights.
3. **`trg_validate_active_order_item_stock`**: Clamps order item quantities to
   current available inventory during draft updates.
4. **`trg_reduce_stock_on_order_conversion`**: Subtracts stock totals when an
   order moves from `bag` status to `payment_due`.
5. **`trg_restore_stock_on_order_cancel`**: Recovers stock balances if orders
   are aborted or items are returned.
6. **`trg_increment_discount_uses_on_order`**: Tracks coupon usage counts once
   orders are converted.
7. **`trg_decrement_discount_uses_on_order_cancel`**: Restores coupon allowances
   on order cancellation.
8. **`trg_generate_variant_slug`**: Composes URL paths dynamically from device
   names, storage size, and colors.
9. **`trg_cascade_variant_slug_on_group_update`**: Updates variant slugs if
   parent product names change.
10. **`trg_handle_order_payment_state_transition`**: Resolves payment
    confirmations from Safaricom STK callbacks or PayPal.
11. **`trg_check_discount_expiry`**: Disables expired discounts automatically
    before checkout queries are run.

---

## Search Engine Optimization (SEO) Strategy

SEO relies on database-driven Schema.org JSON-LD generation to avoid code drift.
Payloads are output directly from the database and loaded by Server Components.

### Database-Driven JSON-LD Views

Structured data views construct complex nesting using PostgreSQL `jsonb`
functions. They are resolved via server-side fetchers in `src/lib/data/seo.ts`
using type-safe **Effect-TS** workflows:

1. **`vw_global_seo_jsonld`**: Exposes a singular `jsonld` column emitting a
   complete `@graph` schema combining `Organization` and `WebSite`
   specifications (containing logo resources, SearchAction entry points, and
   `sameAs` brand links).
   - _Fetcher_: `getGlobalSeoJsonLd()`
   - _Usage_: Rendered inside the global layout entry point
     (`src/app/layout.tsx`).

2. **`vw_product_seo_jsonld`**: Builds the schema for e-commerce items.
   Generates a `ProductGroup` parent containing `hasVariant` arrays representing
   child `Product` objects, their absolute catalog URLs, absolute CDN image
   paths, reviews stats, and active KES `Offer` configurations ordered by price.
   - _Fetcher_: `getProductSeoJsonLd(productSlug)`
   - _Usage_: Rendered within PDP client boundaries.

3. **`vw_category_seo_jsonld`**: Generates indexing graphs for listing
   categories.
   - _Fetcher_: `getCategorySeoJsonLd(categorySlug)`
   - _Usage_: Loaded in category query pipelines.

4. **`vw_collection_seo_jsonld`**: Generates indexing graphs for collection
   pages.
   - _Fetcher_: `getCollectionSeoJsonLd(collectionSlug)`
   - _Usage_: Loaded in collection listing routes.

### Graceful Fetch Resolution

The Effect-TS fetch pipeline (`runJsonldEffect` in `src/lib/data/seo.ts`)
guarantees page-load resilience. When a query is made:

- Any `NotFoundError` is caught and mapped to a valid `null` value (representing
  a page/resource without metadata rather than an application-level failure).
- Queries and Zod schema validations (`publicVw*RowSchema`) that encounter
  parsing errors log annotated errors to telemetry pipelines and resolve to
  `null` to ensure the storefront continues rendering.

### Canonical URL Rules

Canonical targets are resolved through `constructMetadata` utilities. Category
sorting and filter configurations use absolute URL pointers to prevent duplicate
search indexing penalizations.

### Staging Protection

robots.txt blocks staging and development host configurations via `noindex`
headers. Production configs default to `index: true, follow: true`.
