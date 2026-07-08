# Pedie 3.0 Master Execution Roadmap

**TL;DR**: This roadmap sequences the complete migration from the legacy Pedie
architecture (flat `products`/`listings` model, client-only cart, flat JSON-LD)
to the Pedie 3.0 Schema.org-compliant architecture (`ProductGroup` / `Product` /
`Offer` hierarchy, database-backed cart, nested JSON-LD, EAV attribute engine).
It synthesizes four reconnaissance audits into five executable phases with
granular, atomic mini-phases.

## Source Audits

This roadmap was synthesized from four `.gossip/` blueprints produced during the
Pedie 3.0 reconnaissance sprint:

- [evershop_admin_topology_AUDIT.md](https://github.com/iamvikshan/pedie/tree/fd76aa95bb447d3a585085c88b89e3d019686475/.gossip/evershop_admin_topology_AUDIT.md)
  -- Admin route tree, component contracts, and data fetcher surface deltas.
- [comprehensive_db_schema_AUDIT.md](https://github.com/iamvikshan/pedie/tree/fd76aa95bb447d3a585085c88b89e3d019686475/.gossip/comprehensive_db_schema_AUDIT.md)
  -- Live schema extraction, Schema.org normalization plan, RLS policies, views,
  indexes, and pgvector integration.
- [evershop_db_mechanics_AUDIT.md](https://github.com/iamvikshan/pedie/tree/fd76aa95bb447d3a585085c88b89e3d019686475/.gossip/evershop_db_mechanics_AUDIT.md)
  -- EverShop EAV engine teardown, cart/checkout persistence model, OMS
  architecture, and coupon mechanics.
- [storefront_seo_checkout_AUDIT.md](https://github.com/iamvikshan/pedie/tree/fd76aa95bb447d3a585085c88b89e3d019686475/.gossip/storefront_seo_checkout_AUDIT.md)
  -- Storefront routing strategy, JSON-LD injection plan, and hybrid
  Zustand-to-database cart transition protocol.

> these files can only be accessed by the authenticated github mcp or repo at
> https://github.com/iamvikshan/pedie/tree/fd76aa95bb447d3a585085c88b89e3d019686475/.gossip

---

## Phase 1: Database Foundation and Schema Migration

The entire system depends on the new relational graph. No application-layer work
can begin until the database schema is stable, typed, and tested locally.

### 1.1 Foundation and Core Table Creation

Create the database extensions, global schemas, and base tables that establish
the relational baseline.

- [x] **1.1.1** Enable required database extensions `vector`, `pg_trgm`, and
      `ltree` in schema `extensions`.
- [x] **1.1.2** Create custom global enum `user_role` (`customer`, `admin`,
      `editor`, `support`).
- [x] **1.1.3** Implement global helper functions:
      `set_current_timestamp_updated_at` (automatic modification trigger) and
      `is_admin` (STABLE SECURITY DEFINER).
- [x] **1.1.4** Create and configure the base tables: `profiles` (references
      `auth.users` with CHECK to trim phone number and a partial index UNIQUE
      (phone) WHERE phone != ''), `brands` (slug-unique), `categories` (nested
      parent-child reference), and `product_groups` (Schema.org `ProductGroup`
      with strict checks on ratings).
- [x] **1.1.5** Attach automated `updated_at` trigger handlers to all base
      dependency tables.
- [x] **1.1.6** Apply spatial and fuzzy search indexes:
      `idx_product_groups_embedding_hnsw` (HNSW cosine operations) and
      `idx_product_groups_name_trgm` (trigram GiST), and nesting index
      `idx_categories_parent_id`.
- [x] **1.1.7** Enable Row Level Security (RLS) on all foundation tables,
      granting selective owner access for users and global management overrides
      for users with `admin` role.
- [x] **1.1.8** Install `protect_profiles_privileged_columns` trigger, enforce
      strict `search_path = ''` on helper functions, and revoke execution from
      `PUBLIC` to prevent privilege escalation.
- [x] **1.1.9** Add `reviews` table linking `profiles` to `product_groups` with
      check constraints and public-read/owner-insert/admin-all RLS policies.
- [x] **1.2.1** Create custom enum types: `offer_status` (`draft`, `active`,
      `reserved`, `sold`, `returned`, `archived`), `offer_type` (`standard`,
      `preorder`, `consignment`), and `condition_grade` (`new`, `premium`,
      `excellent`, `good`, `acceptable`, `for_parts`).
- [x] **1.2.2** Create `products` table (Schema.org `Product` / variant
      template) with columns: `id`, `product_group_id` (FK -> `product_groups`,
      ON DELETE CASCADE), `name`, `slug` (unique), `storage` (default `'N/A'`),
      `color` (default `'N/A'`), `color_hex` (default `'N/A'`), `is_active`,
      `created_at`, `updated_at`. Includes `trg_generate_variant_slug` to
      automatically synthesize URL-safe slugs from parent slug, color, and
      storage (filtering out 'N/A' traits).
- [x] **1.2.3** Create `offers` table (Schema.org `Offer`) with columns: `id`,
      `sku` (unique), `product_id` (FK -> `products`, ON DELETE RESTRICT),
      `condition`, `battery_health`, `landed_cost`, `retail_price`,
      `sale_price`, `msrp`, `checkout_price`, `is_sale`, `featured_deal`,
      `featured_override` (nullable to support overrides), `images`, `quantity`,
      `status`, `offer_type`, `admin_notes`, `notes`, `includes`, `source`,
      `source_url`, `created_at`, `updated_at`. Enforce DB-layer `landed_cost`
      check constraint (status = 'draft' OR landed_cost IS NOT NULL) and
      checkout_price calculation trigger trg_compute_offer_checkout_price with
      zero-clamping (Phase 1.6.1).
- [x] **1.2.4** Create `product_group_categories` junction table with columns:
      `product_group_id` (FK), `category_id` (FK), `is_primary`. Composite PK.
      Unique partial index enforcing one primary category per group.
- [x] **1.2.5** Create customized `postal_addresses` table (Schema.org
      `PostalAddress`) optimized for last-mile logistics landmarks in Kenya.
      Columns: `id`, `user_id` (FK), `address_type`, `recipient_name`,
      `recipient_phone`, `alternative_phone` (default ''), `county`,
      `city_or_town`, `estate_or_suburb`, `road_or_street`, `building_name`,
      `house_or_office_number`, `landmark`, `is_default`, `created_at`,
      `updated_at`.
- [x] **1.2.6** Enforce partial unique index `idx_postal_addresses_one_default`
      on postal address defaults, and tighten RLS checks on
      `product_group_categories` with active nested queries.
- [x] **1.2.7** Refactored migrations into 8 strict dependency-ordered slices
      (Extensions, Types, Utils, Tables, Policies, Triggers, Views, RPCs) to
      eliminate godfiles.

### 1.3 EAV Attribute Engine

The relational attribute system replaces unstructured JSONB `specs` blobs.
Modeled after EverShop's EAV architecture documented in
[evershop_db_mechanics_AUDIT.md, Section 1](file:///workspaces/pedie/.gossip/evershop_db_mechanics_AUDIT.md).

- [x] **1.3.1** Create `attributes` table with columns: `id`, `code` (unique),
      `name`, `is_filterable`, `created_at`, `updated_at`.
- [x] **1.3.2** Create `attribute_options` table with columns: `id`,
      `attribute_id` (FK -> `attributes` ON DELETE CASCADE), `option_value`, and
      unique composite constraint `UNIQUE (attribute_id, option_value)`.
- [x] **1.3.3** Create `product_attribute_values` junction table with columns:
      `id`, `product_id` (FK -> `products` ON DELETE CASCADE), `attribute_id`
      (FK -> `attributes` ON DELETE CASCADE), `option_id` (FK ->
      `attribute_options` ON DELETE RESTRICT, nullable), `text_value`
      (nullable), and composite unique constraint
      `UNIQUE (product_id, attribute_id)` to guarantee a single value or option
      assignment per attribute per product.
- [x] **1.3.4** Enable Row Level Security (RLS) policies on all EAV tables,
      allowing public select access (`USING (true)` on attributes/options, and
      evaluating active status checks on product attribute values), and
      restricting modifications to administrative sessions.
- [x] **1.3.5** Attach automated trigger handlers updating `updated_at`
      timestamps on all EAV engine tables.
- [x] **1.3.6** Apply performance indexes on all foreign key relations of the
      EAV tables to optimize complex join and lookup latency.
- [x] **1.3.7** Enforce composite foreign key constraints and XOR value
      validation between `option_id` and `text_value` in
      `product_attribute_values` to prevent cross-attribute option assignments.

### 1.4 Cart and Checkout Tables

Database-backed cart persistence for anonymous guest sessions and server-side
price validation. Architecture from
[comprehensive_db_schema_AUDIT.md, Section 2.4](file:///workspaces/pedie/.gossip/comprehensive_db_schema_AUDIT.md)
and
[evershop_db_mechanics_AUDIT.md, Section 2](file:///workspaces/pedie/.gossip/evershop_db_mechanics_AUDIT.md).

- [x] **1.4.1** Create custom enum type `cart_status` with states `active`,
      `converted`, and `abandoned` to track cart lifecycle.
- [x] **1.4.2** Create `carts` table with columns: `id`, `user_id` (FK ->
      `public.profiles(id)` ON DELETE CASCADE, not nullable), `status`
      (`cart_status` enum, default `active`), `expires_at` (default 7 days from
      creation), `created_at`, and `updated_at`.
- [x] **1.4.3** Create partial unique index `idx_carts_one_active_per_person` on
      `carts(user_id)` WHERE `status = 'active'::public.cart_status` to
      guarantee strictly one active cart per person at any given time.
- [x] **1.4.4** Create `cart_items` table with columns: `id`, `cart_id` (FK ->
      `carts` ON DELETE CASCADE), `offer_id` (FK -> `offers` ON DELETE CASCADE),
      `quantity` (not null, CHECK `quantity > 0`), `created_at`, and
      `updated_at`, with unique composite constraint
      `UNIQUE (cart_id, offer_id)` to prevent duplicate item rows.
- [x] **1.4.5** Enable Row Level Security (RLS) on both tables using owner
      access checking `auth.uid() = user_id` (which unifies both authenticated
      and anonymous guest profiles under the same security model), and allowing
      global management overrides for administrative sessions.
- [x] **1.4.6** Attach automated trigger handlers updating `updated_at`
      timestamps on all cart engine tables.
- [x] **1.4.7** Apply performance indexes on all foreign key relations
      (`idx_carts_user_id`, `idx_cart_items_cart_id`, `idx_cart_items_offer_id`)
      to optimize lookup and join latency.
- [x] **1.4.8** Secure and decompose cart and cart item RLS policies into
      granular `SELECT`, `INSERT`, `UPDATE`, and `DELETE` rules to support guest
      anonymous tracking, and install `trg_enforce_cart_status_transition` to
      prevent self-service conversion manipulation.

#### 1.5 Promotions and Order Engine

The rules-engine for Schema.org checkout discounts and the unified order
persistence system. Reference:
[comprehensive_db_schema_AUDIT.md, Section 2.5](file:///workspaces/pedie/.gossip/comprehensive_db_schema_AUDIT.md)
and
[evershop_db_mechanics_AUDIT.md, Section 3](file:///workspaces/pedie/.gossip/evershop_db_mechanics_AUDIT.md).

- [x] **1.5.1** Create custom enum type `order_status` with states
      `payment_due`, `processing`, `in_transit`, `delivered`, `cancelled`,
      `problem`, and `returned` to represent the Schema.org status lifecycle.
- [x] **1.5.2** Create `promotions` table with columns: `id`, `code` (unique
      discountCode), `description`, `discount_type` (`percentage` or
      `fixed_amount`), `discount_value`, `minimum_order_value`, `max_uses`,
      `current_uses`, `is_active`, `starts_at`, `expires_at`, `created_at`, and
      `updated_at`.
- [x] **1.5.3** Create `orders` table (Schema.org `Order`) with columns: `id`,
      `order_number` (unique), `user_id` (FK -> `public.profiles` ON DELETE
      RESTRICT), `billing_address_id` (FK -> `postal_addresses` ON DELETE
      RESTRICT), `shipping_address_id` (FK -> `postal_addresses` ON DELETE
      RESTRICT), `promotion_id` (FK -> `promotions` ON DELETE RESTRICT),
      `discount_code` (snapshot), `discount_value` (snapshot), `subtotal`,
      `shipping_cost`, `total_due`, `status` (`order_status`), `created_at`, and
      `updated_at`.
- [x] **1.5.4** Create `order_items` table with columns: `id`, `order_id` (FK ->
      `orders` ON DELETE CASCADE), `offer_id` (FK -> `offers` ON DELETE
      RESTRICT), `order_quantity` (CHECK > 0), `unit_price` (snapshot),
      `total_price` (snapshot), `created_at`, and `updated_at`. Enforce
      composite unique constraint `UNIQUE (order_id, offer_id)`. (Note: breaking
      changes to legacy query shapes are intentional per "Fat DB, Dumb UI"
      roadmap).
- [x] **1.5.5** Enable Row Level Security (RLS) on all three tables. Restrict
      `promotions` access strictly to administrative sessions (`admin_all` using
      `public.is_admin()`) to prevent code scraping. Allow owner-read SELECT
      policies on `orders` and `order_items` using `auth.uid() = user_id`
      checking, while managing all database mutations through Service Role
      executing Server Actions.
- [x] **1.5.6** Attach automated trigger handlers updating `updated_at`
      timestamps on all promotions and order engine tables.
- [x] **1.5.7** Apply performance indexes on all foreign key relations
      (`idx_orders_user_id`, `idx_orders_promotion_id`,
      `idx_order_items_order_id`, `idx_order_items_offer_id`) to optimize lookup
      and join latency.
- [x] **1.5.8** Enforce promotion percentage caps, usage boundaries,
      starts/expires date ordering constraints, and calculate `total_due` and
      `total_price` safely using stored generated columns.

### 1.5.1 Transactional Triggers

Design and install the required atomic database transaction triggers.

- [x] **1.5.1.1** Implement `reduce_stock_on_order` trigger on `order_items` to
      safely decrement `offers.quantity` upon order insertion while validating
      that `order_items.unit_price` strictly matches `offers.checkout_price`.
      Use `SELECT ... FOR UPDATE` locking to prevent concurrent overselling race
      conditions. Compensating restoration trigger
      `trg_restore_stock_on_order_cancel` handles cancellations/returns
      (`Phase 1.6.1`).
- [x] **1.5.1.2** Implement `increment_promotion_uses_on_order` trigger on
      `orders` to safely locking-select and increment `promotions.current_uses`
      upon successful checkout. Compensating reclamation trigger
      `trg_decrement_promotion_uses_on_order_cancel` handles order cancellations
      and returns (`Phase 1.6.1`).
- [x] **1.5.1.3** Integrate strict promotion `minimum_order_value` validation
      inside transactional trigger logic, set strict `search_path = ''`, and
      revoke execution permissions from `PUBLIC`.

### 1.6 Flattened Views

Create the server-side database views that eliminate N+1 join complexity and
flatten catalog structures.

- [x] **1.6.1** Create `vw_storefront_offer_grid` (lightweight card view) to
      resolve the N+1 querying problem for the client storefront. Enforce
      explicit active status checks on `brands` (`b.is_active`), wrap text
      arrays in `COALESCE` to guarantee non-nullable view types on the client,
      and mandate low-privilege view ownership under `security_invoker = false`
      to prevent inactive entity leaks.
- [x] **1.6.2** Create `vw_admin_offers_grid` view (comprehensive Offer grid
      exposing administrative fields, dynamic `gross_margin_pct` calculations,
      and `COALESCE` mapped text arrays).
- [x] **1.6.5** Embed explicit `is_admin()` checks within view definitions to
      isolate and secure administrative grids.
- [x] **1.6.3** Create `vw_admin_inventory_grid` view (ProductGroup-level
      aggregate with variant count, total stock, min/max price).
- [x] **1.6.4** Create `vw_admin_products_grid` view (variant-level grid with
      Offer count, total stock, min/max price, storage, color).
- [x] **1.6.6** Create `vw_cart_totals` view (server-side cart total
      calculations with promotion and shipping fee integration).
- [x] **1.6.7** EAV specs hydration: Inject correlated subquery into
      `vw_storefront_pdp` to aggregate variant specs into a JSONB array.
- [x] **1.6.8** Append database RPCs (`get_filtered_offers` and
      `get_facet_counts`) directly to
      `20260627105157_phase_1_6_flattened_views.sql` to act as the API boundary
      for the views.

#### 1.6.2 Database Gap Bridging

- [x] **1.6.2.1** Create `vw_storefront_pdp` view with
      `security_invoker = true`, utilizing `jsonb_agg()` to embed a
      `family_variants` array containing sibling variant data.
- [x] **1.6.2.2** Create `get_category_tree` RPC using a recursive CTE to output
      a fully nested JSON hierarchy of active categories.
- [x] **1.6.2.3** Create `vw_product_reviews_stats` view to compute
      `total_reviews` and `average_rating` grouped by product group.

### 1.7 Data Migration

Populate the newly structured tables by extracting core legacy tables from the
remote legacy Supabase project (`opygpszamajcdujoslob`) into local JSON staging
files (`data/legacy/*.json`), then transforming and loading them into the
clean-slate Schema.org schema.

- [x] **1.7.1** Extract primary legacy tables (`profiles`, `brands`,
      `categories`, `products`, `listings`) directly from remote PostgreSQL
      instance into local JSON staging files (`data/legacy/<table_name>.json`)
      via execution script `scripts/extract_legacy.ts`.
- [x] **1.7.2** Import and transform base entities (`brands`, `categories`) from
      staged JSON snapshots directly into clean-slate tables via execution
      script `scripts/transform_base_entities.ts` (Note: `profiles` mapping is
      explicitly deferred to an Auth sync phase to respect the `auth.users` FK
      constraint).
- [x] **1.7.3** Parse staged legacy `products` JSON and migrate them as parent
      templates into `product_groups` via execution script
      `scripts/transform_catalog.ts`.
- [x] **1.7.4** Generate concrete `products` (variants) from unique legacy
      listing trait combinations (`color` + `storage`), inserting them into
      `products` via execution script `scripts/transform_catalog.ts`.
- [x] **1.7.5** Map staged legacy `listings` JSON into the newly created
      `offers` table, remapping volatile inventory fields to match variant
      `products.id` via execution script `scripts/transform_catalog.ts`.
- [x] **1.7.6** Migrate category assignments into `product_group_categories` via
      execution script `scripts/transform_catalog_relations.ts`.
- [ ] **1.7.7** Parse and structure address fields from staged profile blobs
      (Note: Legacy Addresses mapping is deferred to user auth sync).
- [x] **1.7.8** Extract product attributes from unstructured staged legacy
      specifications into the EAV engine schema via execution script
      `scripts/transform_catalog_relations.ts`.

### 1.7.9 Born-Ready Taxonomy Excision

Excise the legacy flat `color_family` and `color_hex` columns, move to a pure
3NF color taxonomy where products only hold a color foreign key, and rebuild the
storefront views and sourcing boundaries.

- [x] **1.7.9.1** Reconnaissance & Roadmap Sync (Complete `[x]`).
- [x] **1.7.9.2** Dictionary ETL (`scripts/translate_colors.ts`).
- [x] **1.7.9.3** Live Excision & View Split (`vw_storefront_offer_grid` &
      `vw_storefront_pdp`).
- [x] **1.7.9.4** Seed Burn (`--schema public`).
- [x] **1.7.9.5** Foundation DDL Scrub.
- [x] **1.7.9.6** Sourcing Domain: Deprecate and remove legacy
      `types/sourcing.ts` boundaries.

### 1.8 Triggers and Functions

Port existing pricing triggers and install new validation triggers.

- [x] **1.8.1** Install `trg_validate_cart_item_stock` on `cart_items`
      INSERT/UPDATE to enforce real-time stock validation (Implemented in Phase
      1.4 cart migration).

### 1.8.2 Transactional Data Engines (Cart & Orders)

Create highly performant database-layer interfaces for cart management and order
retrieval.

- [x] **1.8.2.1** Create `vw_storefront_cart_items` (Composite view joining
      `cart_items` state with `vw_storefront_offer_grid` catalog data).
- [x] **1.8.2.2** Create `get_or_create_cart(p_user_id, p_session_id)` RPC for
      idempotent guest/auth cart initialization.
- [x] **1.8.2.3** Create `merge_guest_cart(p_user_id, p_session_id)` RPC for
      auth-time cart resolution.
- [x] **1.8.2.4** Create `get_order_receipt_json(p_order_id)` RPC to return a
      flattened, fully hydrated JSON payload for transactional emails,
      eliminating frontend data stitching.

### 1.9 Indexes

Install the performance indexes identified in the schema audit.

- [x] **1.9.1** Create composite filter indexes: - `idx_offers_active_filter`
      (quantity WHERE status = 'active') - `idx_postal_addresses_default`
      (user_id WHERE is_default = true) - `idx_orders_user_status` (user_id,
      status) - `idx_offers_checkout_price` (checkout_price WHERE status =
      'active') - `idx_carts_sid` (sid)

### 1.10 Row-Level Security (RLS)

Install RLS policies on all new tables.

- [x] **1.10.1** Perform comprehensive security audit and policy sweep across
      all schema tables to verify no authenticated or anonymous user permission
      leaks exist.

---

## Phase 2: Frontend Bootstrapping & Integration

With the database stable and types regenerated, the application-layer type
system and data access layer must be rewired.

### 2.1 Type Regeneration

- [x] **2.1.1** Run `bun db types` to regenerate `types/supabase.ts` and
      `types/supazod.ts` from the new schema.
- [x] **2.1.2** Verify strict types are generated in `types/supabase.ts` and
      `types/supazod.ts`.
- [x] **2.1.3** Local type generation: Update `scripts/supabase.sh` to generate
      database types locally by default, adding `-l` / `--linked` flag for
      remote pull.
- [x] **2.1.4** Automated Zod preprocessors: Extended `scripts/supabase.sh` to
      automatically append `postgrestNumeric` and `postgrestInteger`
      string-to-number transformers directly to generated `types/supazod.ts`
      schemas.
- [x] **2.1.5** Self-Healing SupaZod Pipeline: Extend `scripts/supabase.sh`
      `generate_types()` to run a post-generation `sed` pass that replaces raw
      `.number().nullable()` on known `numeric` view columns with
      `postgrestNumeric.nullable()` and raw `.number()` on known `integer` view
      columns with `postgrestInteger`. This eliminates the need for any
      downstream wrapper or coercion schema.

### 2.2 The Death of Re-Exports

Delete every hand-written wrapper file in `types/`. The auto-generated
`types/supabase.ts` and `types/supazod.ts` are the sole source of truth. No
translations, no aliases, no custom wrappers. If supazod does not export a
schema, the type does not exist.

- [x] **2.2.1** Delete `types/catalog.ts`.
- [x] **2.2.2** Delete `types/inventory.ts`.
- [x] **2.2.3** Delete `types/crm.ts`.
- [x] **2.2.4** Delete `types/cart.ts`.
- [x] **2.2.5** Delete `types/eav.ts`.
- [x] **2.2.6** Delete `types/sourcing.ts`.
- [x] **2.2.7** Delete `types/ui/store.ts`.
- [x] **2.2.8** Delete `types/ui/filters.ts`.
- [x] **2.2.9** Delete `types/ui/admin.ts`.
- [x] **2.2.10** Delete `types/ui/navigation.ts`.
- [x] **2.2.11** Delete `types/ui/components.ts`.
- [x] **2.2.12** Delete `types/ui/auth.ts`.
- [x] **2.2.13** Delete `types/ui/checkout.ts`.
- [x] **2.2.14** Delete `types/ui/email.ts`.
- [x] **2.2.15** Global import sweep: rewrite all `src/` imports to point
      directly at `@app-types/supazod` for Zod schemas, enum schemas, and
      inferred `z.infer<>` types.

### 2.3 Storefront Data Fetchers

Refactor `src/lib/data/` fetchers to query the new views and tables. All return
types are inferred directly via `z.infer<typeof publicVw...RowSchema>` from
`@app-types/supazod`. No intermediate schemas.

- [x] **2.3.0** Storefront data layer reconnaissance: Audited legacy fetchers
      and mapped them to SupaZod views/RPCs.

- [x] **2.3.1** Deleted `src/lib/data/products.ts` natively since
      `vw_storefront_pdp` view handles the nested payload directly at the
      database view level.
- [x] **2.3.2** Rename `src/lib/data/listings.ts` to `src/lib/data/offers.ts`.
      Replace all raw table queries with single-request selects against
      `vw_storefront_offer_grid` (for collections, grids, and lists) and
      `vw_storefront_pdp` (for single detail configurators).
- [x] **2.3.3** Update `src/lib/data/categories.ts`: change `product_categories`
      references to `product_group_categories`.
- [x] **2.3.4** Update `src/lib/data/reviews.ts`: change `product_id` FK to
      `product_group_id` FK on the `reviews` table.
- [x] **2.3.5** Extend `src/lib/data/search.ts` to use `get_filtered_offers`
      with `p_search_query` for FTS, and create `getSearchSuggestions` using the
      `get_search_suggestions` RPC.
- [x] **2.3.6** Create `src/lib/data/cart.ts`: `getCart()`,
      `getCartBySessionId()`, `getCartByUserId()` server-side read functions.

### 2.4 Server Actions

Create the cart and checkout Server Actions that bridge client interactions to
database writes.

- [x] **2.4.1** Establish lazy session cookie utility (`store_session`) via
      Next.js `cookies()`.
- [x] **2.4.2** Create `src/lib/actions/cart.ts` using `get_or_create_cart` and
      pure SupaZod validation (`addToCart`, `updateCartItemQuantity`,
      `removeFromCart`).
- [x] **2.4.3** Integrate `merge_guest_cart` into the Supabase Auth PKCE
      callback (`app/auth/callback/route.ts`).

### 2.5 Checkout Engine

Implement the core order processing pipeline.

- [x] **2.5.1** Time-travel Database Patch: Modify `04_tables_and_seeds.sql` to
      replace address foreign keys on `orders` with `shipping_address JSONB` and
      `billing_address JSONB`. Add `gateway_transaction_id` and
      `payment_metadata JSONB` for webhook audit trails.
- [x] **2.5.2** Create atomic `checkout_cart_to_order` RPC: Takes cart ID and
      JSONB addresses, computes totals, inserts order, inserts items, and clears
      cart in one transaction.
- [x] **2.5.3** Create PayPal Payment Intent Server Action natively via `fetch`.
- [x] **2.5.4** Create PayPal Webhook API route to capture payments and dump raw
      payloads into `payment_metadata`.
- [ ] **2.5.5** Implement cryptographic signature verification for the PayPal
      webhook to reject spoofed payloads. (defered)

### 2.6 Utility Refactoring

- [x] **2.6.1** Delete `src/lib/products.ts`. JS-side representative logic is
      BANNED. Replace with a database-level `DISTINCT ON (product_group_id)`
      query modifier on the grid view.
- [ ] **2.6.2** Global find-and-replace: eradicate all application-level
      references to the forbidden term `listing` / `listings`. Replace with
      `offer` / `offers`. (ON HOLD)
- [x] **2.6.2.1** Asset Fallback Deprecation: Shift image fallback resolution to
      the database view (`vw_storefront_offer_grid`), rewrite the asset utility
      to expose only `getCdnUrl`, and patch the blast radius across
      storefront/admin/SEO modules.
- [x] **2.6.2.2** Wave 1 Data Layer Purge: Deleted deprecated order creation
      actions (`createOrder`), rewrote order fetchers (`getOrdersByUser`,
      `getOrderById`, `getOrderByPaymentRef`, `getTransactionForOrder`) to query
      the new database schemas directly, and relocated the cart overlay Zustand
      store to `src/store/bagStore.ts`.
- [x] **2.6.2.3** Wave 2 Type Purge: Eradicated Frankenstein types and schemas
      (`types/inventory.ts`, `types/crm.ts`), pruned component prop schemas from
      `components.ts`, removed manual filters schemas from `filters.ts`, and
      converted static JSON arrays (`hero.json`) into TypeScript configurations
      (`hero.ts`).
- [x] **2.6.2.4** Admin Decoupling & Relocations: Moved admin sheets integration
      to `src/lib/admin/sheets/`, R2 edge upload helpers to
      `src/lib/utils/admin/r2Edge.ts`, and CSV export compilation to
      `src/lib/utils/admin/export.ts` to separate administrative actions from
      storefront components.

### 2.7 Validation Gate

- [ ] **2.7.1** Run `bun run check` -- zero TypeScript errors, zero oxlint
      errors and warnings in touched files. (ON HOLD)
- [x] **2.7.2** Run `bun test` -- all existing tests pass or are updated to
      reference new entity names (Purged obsolete test suite layers: UI, Legacy
      API, and Admin).

---

## Phase 3: The Storefront and SEO JSON-LD Injection

Rewire all public-facing routes to use the new data model and emit
Schema.org-compliant structured data. Route strategy defined in
[storefront_seo_checkout_AUDIT.md, Section 1](file:///workspaces/pedie/.gossip/storefront_seo_checkout_AUDIT.md).
JSON-LD architecture defined in
[storefront_seo_checkout_AUDIT.md, Section 2](file:///workspaces/pedie/.gossip/storefront_seo_checkout_AUDIT.md).

### 3.1 SEO Module Refactoring

- [ ] **3.1.1** Refactor `src/lib/seo/structuredData.ts`: replace
      `productJsonLd()` with `productGroupJsonLd(group, variants)` emitting the
      full `ProductGroup` -> `hasVariant[]` -> `Product` -> `offers[]` ->
      `Offer` hierarchy.
- [ ] **3.1.2** Add `websiteJsonLd()` emitting `WebSite` with `SearchAction` for
      Google Sitelinks Searchbox.
- [ ] **3.1.3** Standardize `mapConditionToSchemaOrg()`: `new` ->
      `NewCondition`, `premium`/`excellent`/`good` -> `RefurbishedCondition`,
      `acceptable` -> `UsedCondition`, `for_parts` -> `DamagedCondition`.
- [ ] **3.1.4** Update `collectionJsonLd()` to accept `itemCount` from the
      `vw_storefront_offer_grid` query instead of raw offer counts.
- [ ] **3.1.5** Add `ProductGroup.variesBy` property (`["storage", "color"]`) to
      declare variant-defining axes in the JSON-LD output.

### 3.2 Root Layout Updates

- [ ] **3.2.1** Add `WebSite` JSON-LD block alongside the existing
      `Organization` block in `src/app/layout.tsx`.

### 3.3 Product Detail Page (PDP) Refactoring

- [ ] **3.3.1** Refactor `src/app/(store)/products/[slug]/page.tsx`: change
      `getFamilyBySlug(slug)` to `getProductGroupFamily(slug)`. The `[slug]`
      parameter now resolves to `product_groups.slug`.
- [ ] **3.3.2** Implement variant resolution via `?variant=[product-slug]` query
      parameter. If absent, resolve to the variant with the lowest-priced active
      Offer.
- [ ] **3.3.3** Implement Offer deep-linking via `?sku=[offer-sku]` query
      parameter.
- [ ] **3.3.4** Refactor `ProductPageLayout` to render variant pickers (color
      swatches, storage selectors) that update the URL via shallow routing
      (`router.replace()` with `{ scroll: false }`).
- [ ] **3.3.5** Inject `ProductGroup` JSON-LD via `productGroupJsonLd()` in the
      PDP, replacing the legacy flat `Product` JSON-LD.
- [ ] **3.3.6** Update `generateMetadata()` to use ProductGroup name and
      aggregate pricing for Open Graph tags.
- [ ] **3.3.7** Update `getRelatedListings()` calls to
      `getRelatedProductGroupFamilies()`.

### 3.4 Catalog Grid Refactoring

- [ ] **3.4.1** Refactor `/shop/page.tsx` to query `vw_storefront_offer_grid`.
- [ ] **3.4.2** Refactor `/shop/[slug]/page.tsx` to query
      `vw_storefront_offer_grid` filtered by `product_group_categories`.
- [ ] **3.4.3** Refactor `/deals/page.tsx` to query `vw_storefront_offer_grid`
      filtered by `is_sale = true`.
- [ ] **3.4.4** Update all grid card components to accept the flattened view row
      type instead of the legacy `Listing` type.
- [ ] **3.4.5** Implement dynamic faceted filtering using EAV
      `product_attribute_values` for non-core attributes (RAM, network lock).

### 3.5 Homepage Refactoring

- [ ] **3.5.1** Replace `get_filtered_listings_json` with `getFeaturedOffers()`
      querying `vw_storefront_offer_grid WHERE featured_deal = true`.
- [ ] **3.5.2** Replace latest listings fetcher with `getLatestOffers()`
      querying `vw_storefront_offer_grid ORDER BY created_at DESC`.
- [ ] **3.5.3** Preserve `getCategoryTree()` (unchanged).

### 3.6 Search Refactoring

- [ ] **3.6.1** Refactor search page to use `get_filtered_offers` with
      `p_search_query` for FTS results directly.
- [ ] **3.6.2** Integrate autocomplete dropdown with `get_search_suggestions`
      RPC.

### 3.7 Storefront Validation Gate

- [ ] **3.7.1** Run `bun run check` -- zero errors in all storefront files.
- [ ] **3.7.2** Run `bun test` -- all storefront and SEO tests pass.
- [ ] **3.7.3** Validate JSON-LD output using Google's Rich Results Test tool.
- [ ] **3.7.4** Run `bun run build` -- production build passes cleanly.

---

## Phase 4: The Hybrid Cart and Checkout Pipeline

Transition from the client-only Zustand bag to a hybrid optimistic-client /
persistent-database cart. Architecture defined in
[storefront_seo_checkout_AUDIT.md, Section 3](file:///workspaces/pedie/.gossip/storefront_seo_checkout_AUDIT.md).

### 4.1 Zustand Store Migration

- [x] **4.1.1** Refactor `src/lib/bag/store.ts` to retain only the UI overlay
      toggle state (`isOpen`, `openBag`, `closeBag`), completely removing all
      item arrays and client-side persistence methods.
- [ ] **4.1.2** Rewire client-side components to consume server-side data models
      and transition the storefront UI to fetch cart data via Server Components
      layout.
- [ ] **4.1.3** Implement adding to cart using Server Actions (`addToCart` from
      `@lib/actions/cart`) with `useTransition` and optimistic UI, replacing
      local state arrays.
- [ ] **4.1.4** Rewire cart item quantity updates and deletions in the UI drawer
      using `updateCartItemQuantity` and `removeFromCart` server actions.
- [x] **4.1.5** Remove the client-side hydration logic (`BagHydration`) from the
      layout and DOM tree.

### 4.2 Cart Route

- [ ] **4.2.1** Create `src/app/(store)/cart/page.tsx` as a dedicated cart page.
      Server-rendered from DB cart contents via `getCart()`.
- [ ] **4.2.2** Build cart line-item UI: Offer image, variant name, condition
      badge, checkout price, quantity adjuster, remove button.
- [ ] **4.2.3** Build coupon code input with server-side validation via
      `applyCoupon()` Server Action.
- [ ] **4.2.4** Build cart summary sidebar: subtotal, discount, shipping fee,
      grand total, "Proceed to Checkout" CTA.
- [ ] **4.2.5** Preserve the bag sidebar drawer for quick-add UX, linking to
      `/cart` for full editing.

### 4.3 Checkout Route Migration

- [ ] **4.3.1** Move `src/app/(account)/account/checkout/` to
      `src/app/(store)/checkout/`.
- [ ] **4.3.2** Implement "Auth First" gate: OTP/Magic Link verification wall
      before the user can access the `/checkout` route. If unauthenticated, they
      must enter an email and verify an OTP to proceed.
- [ ] **4.3.3** Refactor the checkout page to read the active DB cart by user ID
      instead of Zustand store.
- [ ] **4.3.4** Refactor Step 1 (Shipping & Billing): pre-fill from
      `postal_addresses` for authenticated users; capture new addresses in UI as
      structured JSON objects to pass to the Server Action rather than writing
      to `postal_addresses` first.
- [ ] **4.3.5** Refactor Step 2 (Delivery Zone): server-validate the selected
      zone, update `carts.shipping_zone_id` (or direct order calculation),
      recompute totals.
- [ ] **4.3.6** Refactor Step 3 (Payment): reuse existing M-Pesa STK Push and
      PayPal integrations.
- [ ] **4.3.7** Implement a 'Retry Payment' UI for dangling orders (orders stuck
      in `payment_due` if the gateway API times out after cart conversion).
- [ ] **4.3.8** Implement checkout submission to invoke the new Server Action,
      passing the cart ID and JSONB addresses.
- [ ] **4.3.9** Create `/checkout/success/page.tsx` for order confirmation,
      replacing the current confirmation sub-route.

### 4.4 Guest Session Management

- [x] **4.4.1** Implement `getOrCreateSessionId()` in `src/lib/session.ts` using
      HTTP-only `store_session` cookie (Completed in Phase 2.4.1).
- [x] **4.4.2** Implement PKCE auth callback cart merge using `merge_guest_cart`
      RPC (Completed in Phase 2.4.3).
- [ ] **4.4.3** Add `pg_cron` job to purge abandoned carts older than 30 days.

### 4.5 Checkout Validation Gate

- [ ] **4.5.1** Run `bun run check` -- zero errors in all cart and checkout
      files.
- [ ] **4.5.2** Run `bun test` -- all cart, checkout, and order tests pass.
- [ ] **4.5.3** End-to-end test: unauthenticated add-to-cart -> authentication
      wall -> checkout -> order creation -> payment -> confirmation flow.
- [ ] **4.5.4** End-to-end test: authenticated user with pre-existing address
      book -> express checkout flow.
- [ ] **4.5.5** Run `bun run build` -- final production build passes cleanly.
- [ ] **4.5.6** Implement End-to-End (E2E) testing suite using
      Playwright/Cypress for the critical checkout flow.

---

## Phase 5: Admin Back-Office (EverShop 1:1 Port)

> [!IMPORTANT] The entire Admin UI, layout, and data fetching layer will be
> rewritten from scratch to be a 1:1 replica of the EverShop back-office. Legacy
> admin code will be deprecated.

### 5.1 Shared Admin Components

Build the reusable admin primitives that satisfy the N >= 2 sharing rule.

- [ ] **5.1.1** Create `EntityEditorLayout` in `src/components/admin/`. Props:
      `title`, `breadcrumbs`, `actions`, `sidebar?`, `children`. Server
      Component shell wrapping Client Component tab panels.
- [ ] **5.1.2** Create `FilterSidebar` in `src/components/admin/`. Client
      Component managing URL search params for faceted filtering on grid pages.
- [ ] **5.1.3** Create `RelatedEntitiesPanel` in `src/components/admin/`. Inline
      table for child entities (Products under a ProductGroup, Offers under a
      Product).
- [ ] **5.1.4** Create `ActivityTimeline` in `src/components/admin/`. Server
      Component for chronological event logs.

### 5.2 Admin Data Fetchers

Refactor `src/lib/data/admin/inventory.ts` to target new views and tables.
Reference:
[evershop_admin_topology_AUDIT.md, Section 5.2](file:///workspaces/pedie/.gossip/evershop_admin_topology_AUDIT.md).

- [ ] **5.2.1** Replace `fetchAdminProducts()` with `fetchAdminProductGroups()`
      querying `vw_admin_inventory_grid`.
- [ ] **5.2.2** Replace `fetchAdminListings()` with `fetchAdminOffers()`
      querying `vw_admin_offers_grid`.
- [ ] **5.2.3** Add `fetchAdminProducts()` (new function) querying
      `vw_admin_products_grid` for the variant-level grid.
- [ ] **5.2.4** Add `fetchAdminProductGroupById()` querying `product_groups`
      with joined Products and Offers.
- [ ] **5.2.5** Rename `fetchAdminListingBySku()` to `fetchAdminOfferBySku()`.
- [ ] **5.2.6** Add `fetchAdminAttributes()` and `fetchAdminCollections()`
      fetchers for the new entity modules.
- [ ] **5.2.7** Update `fetchDashboardStats()` to query the new views and
      tables.

### 5.3 ProductGroup Admin Module

- [ ] **5.3.1** Rename `/admin/products` route to `/admin/product-groups`.
      Update sidebar navigation, breadcrumbs, and all internal links.
- [ ] **5.3.2** Refactor the grid page to query `vw_admin_inventory_grid`.
      Display columns: group name, brand, variant count, total stock, price
      range, status.
- [ ] **5.3.3** Create `/admin/product-groups/new/page.tsx` with
      `ProductGroupForm` component (name, slug, brand, description, image,
      category assignment).
- [ ] **5.3.4** Create `/admin/product-groups/[id]/page.tsx` using
      `EntityEditorLayout` with tabs: General, SEO (meta title/description/URL
      key), Variants Panel, Media Panel.
- [ ] **5.3.5** Build `VariantsPanel` (`_components/variants-panel.tsx`): inline
      table of child Products with quick-create form for new variants (storage,
      color).

### 5.4 Product (Variant) Admin Module

- [ ] **5.4.1** Create `/admin/products` route (new, for variant-level
      entities). Grid queries `vw_admin_products_grid`. Display columns: variant
      name, parent group, storage, color, offer count, total stock, price range.
- [ ] **5.4.2** Create `/admin/products/new/page.tsx` with ProductGroup selector
      and variant fields (storage, color).
- [ ] **5.4.3** Create `/admin/products/[id]/page.tsx` with tabs: General
      (storage, color, color_hex), Attributes Panel (EAV editor), Offers Panel
      (inline table of child Offers).
- [ ] **5.4.4** Build `AttributesPanel` (`_components/attributes-panel.tsx`):
      dynamic attribute assignment UI reading from `attributes` and
      `attribute_options`, writing to `product_attribute_values`.

### 5.5 Offer Admin Module

- [ ] **5.5.1** Rename `/admin/listings` route to `/admin/offers`. Update all
      sidebar navigation, breadcrumbs, and internal links.
- [ ] **5.5.2** Refactor the grid to query `vw_admin_offers_grid`. Display
      columns: SKU, variant name, group name, condition, checkout price,
      quantity, status, margin.
- [ ] **5.5.3** Migrate `offer-editor-sheet.tsx` from legacy listing fields to
      the new Offer schema (Product FK instead of direct color/storage columns).
- [ ] **5.5.4** Create `/admin/offers/[sku]/page.tsx` full-page detail view
      using `EntityEditorLayout`.

### 5.6 Category Admin Module Extension

- [ ] **5.6.1** Create `/admin/categories/new/page.tsx` with `CategoryForm`.
- [ ] **5.6.2** Create `/admin/categories/[id]/page.tsx` with tabs: General
      (name, slug, parent, image), SEO (meta title, meta description, URL key),
      Assigned ProductGroups (using `RelatedEntitiesPanel`).
- [ ] **5.6.3** Update category assignment to use `product_group_categories`
      junction table.

### 5.7 New Entity Modules

Build admin modules for entities that have no current admin UI.

- [ ] **5.7.1** Build `/admin/attributes` module: Grid (all attributes), New
      (create attribute + options), Edit (manage attribute options, toggle
      `is_filterable`).
- [ ] **5.7.2** Build `/admin/collections` module: Grid (all collections), New
      (create collection), Edit (manage member ProductGroups via junction
      table).
- [ ] **5.7.3** Build `/admin/promotions` module: Grid (all promotions), New
      (promotion creation wizard with discount type, limits, date range), Edit
      (promotion detail editor).
- [ ] **5.7.4** Implement Vector/Semantic search pipeline: create edge functions
      to generate embeddings on `product_groups` via OpenAI, and build
      `match_product_groups` RPC for similarity matching.

### 5.8 Order and Customer Detail Routes

- [ ] **5.8.1** Create `/admin/orders/[id]/page.tsx` with panels: Order Summary,
      Line Items (with Offer snapshots), Shipment Panel (carrier, tracking),
      Payment Panel (transaction history), Activity Timeline.
- [ ] **5.8.2** Create `/admin/customers/[id]/page.tsx` with panels: Customer
      Profile (contact info), Address Book (from `postal_addresses`), Order
      History (past orders for this customer).
- [ ] **5.8.3** CRM Silent Migration: Integrate Supabase Auth admin APIs to
      trigger password reset emails for legacy users ported during the ETL
      phase.

### 5.9 Admin Validation Gate

- [ ] **5.9.1** Run `bun run check` -- zero errors/warnings in all admin files.
- [ ] **5.9.2** Run `bun test` -- all admin grid and form tests pass.
- [ ] **5.9.3** Run `bun run build` -- production build passes cleanly.

---

## Post-Migration Housekeeping

Tasks to execute after all five phases are complete and verified.

- [ ] **H.1** Update `wiki/catalog.md` to document the new `ProductGroup` /
      `Product` / `Offer` table mapping (currently references legacy `products`
      / `listings`).
- [ ] **H.2** Update `wiki/database.md` with the new trigger, view, RLS, and
      index documentation.
- [ ] **H.3** Update `wiki/architecture.md` with the new fetcher file names and
      cart/checkout data flow boundaries.
- [ ] **H.4** Update `wiki/logistics.md` with the new order address snapshotting
      and stock reservation mechanics.
- [ ] **H.5** Delete the `.gossip/evershop/` clone directory.
- [ ] **H.6** Archive the four `.gossip/*_AUDIT.md` files and their
      `*_REPORT.md` companions.
- [ ] **H.7** Run a full `wiki/` lint pass to verify all file paths, function
      names, and table references are current.

---

## Risk Register

| Risk                                                           | Severity | Mitigation                                                                                                       |
| :------------------------------------------------------------- | :------- | :--------------------------------------------------------------------------------------------------------------- |
| Data loss during `products` -> `product_groups` migration      | Critical | Run migration in a transaction with rollback on failure. Test on local sandbox first.                            |
| Pricing trigger disruption after `listings` -> `offers` rename | Critical | Port trigger and validate via `bunx supabase db reset` before merging.                                           |
| Broken SEO rankings from URL changes                           | High     | Canonical URLs remain `/products/[slug]` -- unchanged. Only query parameters change.                             |
| Cart sync race conditions                                      | Medium   | Database-level stock validation trigger prevents overselling. Optimistic UI rolls back on Server Action failure. |
| Test suite churn (references to `listings` in mocks)           | Medium   | Global find-and-replace pass after Phase 2 type alignment.                                                       |
| `import_metadata` FK breakage                                  | Medium   | Remap FK in the same migration transaction as the `offers` table creation.                                       |
| Guest cart accumulation (abandoned carts)                      | Low      | `pg_cron` job purges carts older than 30 days.                                                                   |
| Zustand hydration mismatch during SSR                          | Low      | Continue `skipHydration: true` pattern. Cart page is server-rendered from DB.                                    |

## See also

- [catalog.md](catalog.md) -- Schema.org vocabulary definitions and pricing
  trigger documentation.
- [database.md](database.md) -- Database sandbox constraints and migration
  protocols.
- [architecture.md](architecture.md) -- Directory boundaries and data flow
  rules.
- [logistics.md](logistics.md) -- Order lifecycle and payment ledger
  documentation.
