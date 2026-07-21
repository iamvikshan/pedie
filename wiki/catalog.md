# Catalog and Product Information Management

**TL;DR**: We strictly use globally recognized Schema.org e-commerce vocabulary
at the database and application levels, defining model templates as `products`,
variant configurations as `product_variants`, and device pricing/availability as
`offers`.

## Schema.org Standard and Table Naming

To align with globally recognized semantic web and e-commerce standards, and to
facilitate seamless JSON-LD schema generation for search engine optimization
(SEO), the codebase enforces standard Schema.org structures. The database tables
are mapped as follows:

1. **ProductGroup / Model (`products` table)**: Represents the conceptual parent
   model of a retail product (e.g., "iPhone 15 Pro"). It serves as the grouping
   container for common descriptions, specifications, brands, categories, and
   default assets.
2. **Product / Variant (`product_variants` table)**: Represents a specific,
   sellable unit or physical variant (e.g., "iPhone 15 Pro, 128GB, Black"). It
   defines specific attributes like storage, color, and active state.
3. **Offer / Device (`offers` table)**: Defines the commercial terms, pricing
   constraints, condition grade, battery health, currency, and stock levels of a
   specific sellable variant.

Custom legacy terms like "listing" are strictly deprecated to guarantee
universal Product Information Management (PIM) standards.

---

## Category Hierarchy and Storefront Visibility

The category taxonomy is structured as a hierarchical catalog tree:

- **3-Level Hierarchy**: Preserved via parent-child relations using the
  `parent_id` column on the `categories` table.
- **Root Category Visibility**: Root categories (top-level categories) are
  hidden from storefront navigation panels by setting `show_in_nav = false`
  (only child categories are shown in the main navigation).

---

## Money, Pricing & Discounts

Financial data and discount rules are strictly modeled to prevent precision
loss:

- **Price Precision**: All price fields (`retail_price`, `sale_price`,
  `checkout_price`, etc.) are defined using `numeric(12,2)` in the database,
  preventing floating-point rounding errors.
- **Discount Type**: The `discount_type` enum values are strictly `'percentage'`
  or `'fixed'` (not `'fixed_amount'`).
- **Discount Expiry**: A discount or promotion with a NULL `valid_through`
  timestamp is considered perpetual and does not automatically expire.

---

## Sourcing Airlock

To prevent unverified external data from polluting the active storefront
catalog, the sourcing pipeline utilizes a transient, in-memory isolation buffer
called the "Airlock."

- **Isolation Strategy**: Scraped offers from external e-commerce sites or raw
  supplier inventories are processed in-memory during Next.js Server Actions.
  Sourcing markup calculations are computed here rather than inside the
  database.
- **Triage Status**: The offers are inserted into the `offers` table with status
  set to `draft`.
- **Human Triage**: Newly imported drafts are hidden from consumer storefront
  views and routed to the Admin Triage UI, where administrators must manually
  audit and approve the entries before their status is changed to `active`.

---

## Automated Ingestion

Product search and data ingestion operations run synchronously inside Next.js
Server Actions using direct, secure HTTP requests to the Firecrawl REST API.

- **No Background Queues**: The use of external background processors, message
  brokers, queues, or task runners (such as Redis, Celery, or BullMQ) is
  strictly prohibited.
- **Synchronous Execution**: The ingestion flow is executed immediately within
  the boundary of the Server Action, returning the triaged draft results
  directly to the calling client interface.

## Offer Acquisition Channels

`offer_type` declares how an offer is fulfilled, and the DB resolves each offer
to exactly one call-to-action (`get_pdp_data` emits a `cta` descriptor the UI
renders verbatim — no client branching):

- **standard** — Pedie holds stock. CTA: Add to Bag (standard bag). In stock only.
- **preorder** — Pedie will stock it; a tiered deposit is due now. CTA: Preorder
  (preorder bag). Shown regardless of stock.
- **affiliate** — an external merchant (Samsung, Oraimo …) with a commission
  link. CTA: Get it on {Source}, linking out to `source_url`.
- **offsite** — websiteless referral routed to Pedie's WhatsApp (Pedie witnesses
  + settles offsite; multitenancy not yet supported). CTA: Order on WhatsApp,
  a DB-assembled `wa.me` deep link carrying the canonical PDP URL for OpenGraph
  unfurl. This is also the safety net for any misconfigured non-baggable offer.

`source` / `source_url` are internal **provenance** for standard/preorder offers
and are never surfaced to the customer; only affiliate offers expose the link
(via `cta.url`).

## Payment Model (Two Bags)

Standard and preorder items never mix. A shopper can hold one **standard bag**
(pay in full) and one **preorder bag** (pay a tiered deposit, balance on
delivery) at once; each checks out independently. All money is computed in the
DB — `get_deposit_rate` reads rates from `store_config`; `vw_bag_totals` emits
`amount_due_now` + `balance_due`; `checkout_bag` freezes them onto the order and
the gateways charge `amount_due_now`. The UI performs no pricing math.

## See also

- [database.md](database.md) - Postgres triggers, views, and sandbox
  architecture.
- [architecture.md](architecture.md) - React Server Components (RSC) and
  client-server boundaries.
