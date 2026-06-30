# Catalog and Product Information Management

**TL;DR**: We strictly use globally recognized Schema.org e-commerce vocabulary
at the database and application levels, defining templates as ProductGroup,
sellable variants as Product, and pricing/availability as Offer.

## Schema.org Standard

To align with globally recognized semantic web and e-commerce standards, and to
facilitate seamless JSON-LD schema generation for search engine optimization
(SEO), the codebase enforces standard Schema.org structures for all catalog
models:

1. **ProductGroup (Parent Templates)**: Represents the conceptual parent model
   of a retail product (e.g., "iPhone 15 Pro"). It serves as the grouping
   container for common descriptions, specifications, brands, categories, and
   default assets. At the database layer, this corresponds to the
   `product_groups` table (defined in
   [20260626154121_phase_1_1_foundation_core.sql:134](file:///workspaces/pedie/supabase/migrations/20260626154121_phase_1_1_foundation_core.sql#L134)).
2. **Product (Sellable Variants)**: Represents a specific, sellable unit or
   physical variant (e.g., "iPhone 15 Pro, 128GB, Black"). It defines the
   specific storage, color, and active state. At the database layer, this
   corresponds to the `products` table (defined in
   [20260626200404_phase_1_2_catalog_logistics.sql:22](file:///workspaces/pedie/supabase/migrations/20260626200404_phase_1_2_catalog_logistics.sql#L22)).
3. **Offer (Pricing and Availability)**: Defines the commercial terms, pricing
   constraints, condition grade, battery health, currency, and stock levels of a
   specific sellable variant. At the database layer, this corresponds to the
   `offers` table (defined in
   [20260626200404_phase_1_2_catalog_logistics.sql:154](file:///workspaces/pedie/supabase/migrations/20260626200404_phase_1_2_catalog_logistics.sql#L154)).

Custom legacy terms like "listing" are strictly deprecated in application-level
code to guarantee universal Product Information Management (PIM) standards.

---

## Storefront Pricing Triggers

Standard storefront pricing calculations must be executed at the database layer
using Postgres triggers rather than computed on-the-fly at the UI or Server
Action level. This guarantees that API responses, grid views, and page renders
reflect a single, consistent source of pricing truth.

The Postgres trigger `trg_compute_offer_checkout_price` runs on `offers` upon
INSERT or UPDATE, executing `compute_offer_checkout_price()` (defined in
[20260627120000_phase_1_6_1_pricing_and_lifecycle_fixes.sql:9-47](file:///workspaces/pedie/supabase/migrations/20260627120000_phase_1_6_1_pricing_and_lifecycle_fixes.sql#L9-L47)):

1. **Psychological Pricing Rounding**:
   - Both `retail_price` and `sale_price` (if set) are automatically rounded to
     the nearest hundred KES, decremented by 1, and clamped so the resulting
     checkout value can never exceed the source price:
     `LEAST(GREATEST(ROUND(price / 100.0) * 100 - 1, 0), price)`.
2. **Checkout Price & Discount**:
   - If `sale_price` is set and greater than 0: `checkout_price` is set to the
     rounded `sale_price`, and `is_sale = TRUE`.
   - Otherwise: `checkout_price` is set to the rounded `retail_price`, and
     `is_sale = FALSE`.
3. **Featured Deal Triage**:
   - If `featured_override` is not null: `featured_deal = featured_override`.
   - Otherwise: `featured_deal` is `TRUE` if `is_sale` is true,
     `retail_price > 0`, and the discount percentage is at least 5% (i.e.
     `ROUND(((retail_price - checkout_price) / retail_price) * 100) >= 5`), else
     `FALSE`.

_Note: Gross margin percentage is computed dynamically in the database views
(specifically `vw_admin_offers_grid` using `((checkout_price - landed_cost) /
checkout_price) _ 100`) rather than being stored in the base table.\*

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
  set to `draft` (defined in
  [20260626200404_phase_1_2_catalog_logistics.sql:170](file:///workspaces/pedie/supabase/migrations/20260626200404_phase_1_2_catalog_logistics.sql#L170)).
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

## See also

- [database.md](database.md) - Postgres triggers, views, and sandbox
  architecture.
- [architecture.md](architecture.md) - React Server Components (RSC) and
  client-server boundaries.
