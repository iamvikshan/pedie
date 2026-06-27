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

- [evershop_admin_topology_AUDIT.md](https://raw.githubusercontent.com/iamvikshan/pedie/8ee504b1dfa940acde5393e851aad8687fbb1b57/.gossip/evershop_admin_topology_AUDIT.md)
  -- Admin route tree, component contracts, and data fetcher surface deltas.
- [comprehensive_db_schema_AUDIT.md](https://raw.githubusercontent.com/iamvikshan/pedie/8ee504b1dfa940acde5393e851aad8687fbb1b57/.gossip/comprehensive_db_schema_AUDIT.md)
  -- Live schema extraction, Schema.org normalization plan, RLS policies, views,
  indexes, and pgvector integration.
- [evershop_db_mechanics_AUDIT.md](https://raw.githubusercontent.com/iamvikshan/pedie/8ee504b1dfa940acde5393e851aad8687fbb1b57/.gossip/evershop_db_mechanics_AUDIT.md)
  -- EverShop EAV engine teardown, cart/checkout persistence model, OMS
  architecture, and coupon mechanics.
- [storefront_seo_checkout_AUDIT.md](https://raw.githubusercontent.com/iamvikshan/pedie/8ee504b1dfa940acde5393e851aad8687fbb1b57/.gossip/storefront_seo_checkout_AUDIT.md)
  -- Storefront routing strategy, JSON-LD injection plan, and hybrid
  Zustand-to-database cart transition protocol.

---

## Phase 1: Database Foundation and Schema Migration

The entire system depends on the new relational graph. No application-layer work
can begin until the database schema is stable, typed, and tested locally.

### 1.1 Foundation and Core Table Creation

Create the database extensions, global schemas, and base tables that establish
the relational baseline.

- [x] **1.1.1** Enable required database extensions `vector` and `pg_trgm` in
      schema `extensions`.
- [x] **1.1.2** Create custom global enum `user_role` (`customer`, `admin`,
      `editor`, `support`).
- [x] **1.1.3** Implement global helper functions:
      `set_current_timestamp_updated_at` (automatic modification trigger) and
      `is_admin` (STABLE SECURITY DEFINER).
- [x] **1.1.4** Create and configure the base tables: `profiles` (references
      `auth.users`), `brands` (slug-unique), `categories` (nested parent-child
      reference), and `product_groups` (Schema.org `ProductGroup` with strict
      checks on ratings).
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
- [x] **1.2.1** Create custom enum types: `offer_status` (`draft`, `active`,
      `reserved`, `sold`, `returned`, `archived`), `offer_type` (`standard`,
      `preorder`, `consignment`), and `condition_grade` (`new`, `premium`,
      `excellent`, `good`, `acceptable`, `for_parts`).
- [x] **1.2.2** Create `products` table (Schema.org `Product` / variant
      template) with columns: `id`, `product_group_id` (FK -> `product_groups`,
      ON DELETE CASCADE), `name`, `slug` (unique), `storage`, `color`,
      `color_hex`, `is_active`, `created_at`, `updated_at`.
- [x] **1.2.3** Create `offers` table (Schema.org `Offer`) with columns: `id`,
      `sku` (unique), `product_id` (FK -> `products`, ON DELETE RESTRICT),
      `condition`, `battery_health`, `landed_cost`, `retail_price`,
      `sale_price`, `msrp`, `checkout_price`, `is_sale`, `featured_deal`,
      `featured_override`, `images`, `quantity`, `status`, `offer_type`,
      `admin_notes`, `notes`, `includes`, `source`, `source_url`, `created_at`,
      `updated_at`. Enforce DB-layer `checkout_price` calculation via trigger
      `trg_compute_offer_checkout_price` with zero-clamping (`Phase 1.6.1`).
- [x] **1.2.4** Create `product_group_categories` junction table with columns:
      `product_group_id` (FK), `category_id` (FK), `is_primary`. Composite PK.
      Unique partial index enforcing one primary category per group.
- [x] **1.2.5** Create customized `postal_addresses` table (Schema.org
      `PostalAddress`) optimized for last-mile logistics landmarks in Kenya.
      Columns: `id`, `person_id` (FK), `address_type`, `recipient_name`,
      `recipient_phone`, `alternative_phone`, `county`, `city_or_town`,
      `estate_or_suburb`, `road_or_street`, `building_name`,
      `house_or_office_number`, `landmark`, `is_default`, `created_at`,
      `updated_at`.
- [x] **1.2.6** Enforce partial unique index `idx_postal_addresses_one_default`
      on postal address defaults, and tighten RLS checks on
      `product_group_categories` with active nested queries.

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

Database-backed cart persistence for guest checkout support and server-side
price validation. Architecture from
[comprehensive_db_schema_AUDIT.md, Section 2.4](file:///workspaces/pedie/.gossip/comprehensive_db_schema_AUDIT.md)
and
[evershop_db_mechanics_AUDIT.md, Section 2](file:///workspaces/pedie/.gossip/evershop_db_mechanics_AUDIT.md).

- [x] **1.4.1** Create custom enum type `cart_status` with states `active`,
      `converted`, and `abandoned` to track cart lifecycle.
- [x] **1.4.2** Create `carts` table with columns: `id`, `person_id` (FK ->
      `public.profiles(id)` ON DELETE CASCADE, not nullable), `status`
      (`cart_status` enum, default `active`), `expires_at` (default 7 days from
      creation), `created_at`, and `updated_at`.
- [x] **1.4.3** Create partial unique index `idx_carts_one_active_per_person` on
      `carts(person_id)` WHERE `status = 'active'::public.cart_status` to
      guarantee strictly one active cart per person at any given time.
- [x] **1.4.4** Create `cart_items` table with columns: `id`, `cart_id` (FK ->
      `carts` ON DELETE CASCADE), `offer_id` (FK -> `offers` ON DELETE CASCADE),
      `quantity` (not null, CHECK `quantity > 0`), `created_at`, and
      `updated_at`, with unique composite constraint
      `UNIQUE (cart_id, offer_id)` to prevent duplicate item rows.
- [x] **1.4.5** Enable Row Level Security (RLS) on both tables using owner
      access checking `auth.uid() = person_id` (which unifies both authenticated
      and anonymous guest profiles under the same security model), and allowing
      global management overrides for administrative sessions.
- [x] **1.4.6** Attach automated trigger handlers updating `updated_at`
      timestamps on all cart engine tables.
- [x] **1.4.7** Apply performance indexes on all foreign key relations
      (`idx_carts_person_id`, `idx_cart_items_cart_id`,
      `idx_cart_items_offer_id`) to optimize lookup and join latency.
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
      `order_number` (unique), `person_id` (FK -> `public.profiles` ON DELETE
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
      policies on `orders` and `order_items` using `auth.uid() = person_id`
      checking, while managing all database mutations through Service Role
      executing Server Actions.
- [x] **1.5.6** Attach automated trigger handlers updating `updated_at`
      timestamps on all promotions and order engine tables.
- [x] **1.5.7** Apply performance indexes on all foreign key relations
      (`idx_orders_person_id`, `idx_orders_promotion_id`,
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

- [x] **1.6.1** Create `vw_storefront_offers` view (flattened active Offers with
      Product, ProductGroup, Brand, and primary Category columns) to resolve the
      N+1 querying problem for the client storefront. Enforce explicit active
      status checks on `brands` (`b.is_active`) and mandate low-privilege view
      ownership under `security_invoker = false` to prevent inactive entity
      leaks.
- [x] **1.6.2** Create `vw_admin_offers_grid` view (comprehensive Offer grid
      exposing administrative fields and dynamic `gross_margin_pct`
      calculations).
- [x] **1.6.5** Embed explicit `is_admin()` checks within view definitions to
      isolate and secure administrative grids.
- [ ] **1.6.3** Create `vw_admin_inventory_grid` view (ProductGroup-level
      aggregate with variant count, total stock, min/max price).
- [ ] **1.6.4** Create `vw_admin_products_grid` view (variant-level grid with
      Offer count, total stock, min/max price, storage, color).

### 1.7 Data Migration

Populate the newly structured tables directly by importing, parsing, and
transforming data from the legacy SQL data dump (`legacy_dump.sql`) into the
clean-slate Schema.org schema.

- [ ] **1.7.1** Import base entities (`brands`, `categories`, `profiles`) from
      `legacy_dump.sql` directly.
- [ ] **1.7.2** Parse legacy products from `legacy_dump.sql` and migrate them as
      parent templates into `product_groups`.
- [ ] **1.7.3** Generate concrete `products` (variants) from legacy distinct
      product-variant combinations found in the dump, compiling unique slug
      structures from parent name, color, and storage.
- [ ] **1.7.4** Map legacy listings from `legacy_dump.sql` into the newly
      created `offers` table, remapping parent IDs to correspond to variant
      `products.id`.
- [ ] **1.7.5** Migrate category assignments into `product_group_categories`.
- [ ] **1.7.6** Parse and structure address fields from legacy profile blobs
      directly into the customized `postal_addresses` table.
- [ ] **1.7.7** Extract product attributes from unstructured legacy
      specifications into the EAV engine schema.

### 1.8 Triggers and Functions

Port existing pricing triggers and install new validation triggers.

- [ ] **1.8.1** Port `trg_compute_listing_pricing` to fire on the `offers` table
      INSERT/UPDATE. Preserve all psychological pricing, margin, and featured
      deal logic.
- [ ] **1.8.2** Install `trg_validate_cart_item_stock` on `cart_items`
      INSERT/UPDATE to enforce real-time stock validation. Reference:
      [storefront_seo_checkout_AUDIT.md, Section 3.2.4](file:///workspaces/pedie/.gossip/storefront_seo_checkout_AUDIT.md).
- [ ] **1.8.3** Install `recompute_cart_totals(p_cart_id)` function for
      server-side cart total recalculation with promotion and shipping fee
      integration.

### 1.9 Indexes

Install the performance indexes identified in the schema audit.

- [ ] **1.9.1** FK indexes: `idx_products_product_group_id`,
      `idx_offers_product_id`, `idx_postal_addresses_person_id`,
      `idx_product_group_categories_cat`, `idx_reviews_product_group_id`,
      `idx_cart_items_cart_id`, `idx_cart_items_offer_id`,
      `idx_order_addresses_order_id`, `idx_product_attribute_values_prod`.
- [ ] **1.9.2** Composite filter indexes: `idx_offers_active_filter` (status +
      quantity WHERE active), `idx_postal_addresses_default` (person_id WHERE
      is_default), `idx_orders_user_status`, `idx_offers_checkout_price` (WHERE
      active), `idx_carts_sid`.
- [ ] **1.9.3** Semantic search index: `idx_product_groups_embedding_hnsw` using
      HNSW with `vector_cosine_ops`.
- [ ] **1.9.4** Fuzzy text index: `idx_product_groups_name_trgm` using GiST with
      `gist_trgm_ops`.

### 1.10 Row-Level Security (RLS)

Install RLS policies on all new tables.

- [ ] **1.10.1** `product_groups`: Public read (WHERE `is_active = true`) +
      Admin all.
- [ ] **1.10.2** `products`: Public read (WHERE `is_active` AND parent group
      `is_active`) + Admin all.
- [ ] **1.10.3** `offers`: Public read (WHERE `active`, `quantity > 0`, and
      parent chain active) + Admin all.
- [ ] **1.10.4** `postal_addresses`: Owner access (WHERE
      `auth.uid() = person_id`) + Admin all.
- [ ] **1.10.5** `carts`, `cart_items`, `cart_addresses`: Session-based access
      (WHERE `sid` matches header OR `auth.uid() = person_id`).
- [x] **1.10.6** `promotions`: Strict admin-only access on table definition +
      SELECT restricted to authenticated users.

### 1.11 Type Regeneration

- [ ] **1.11.1** Run `bun db types` to regenerate `types/supabase.ts` and
      `types/supazod.ts` from the new schema.
- [ ] **1.11.2** Verify generated types reflect all new tables, views, enums,
      and functions.

---

## Phase 2: Data Fetcher and Type Alignment

With the database stable and types regenerated, the application-layer type
system and data access layer must be rewired.

### 2.1 Domain Schema Refactoring

Update Zod validation schemas in `types/` to compose from the new supazod
output.

- [ ] **2.1.1** Create `types/catalog.ts` with `ProductGroupRow`,
      `ProductGroupWithBrand`, `ProductVariantRow`, `OfferRow`,
      `OfferWithVariant`, `ProductGroupFamily` Zod schemas composed from
      supazod.
- [ ] **2.1.2** Update `types/inventory.ts` to re-export the new catalog
      schemas. Deprecate and remove `ListingRow`, `ProductWithBrand`,
      `ProductFamily` types.
- [ ] **2.1.3** Create `types/cart.ts` with `CartRow`, `CartItemRow`,
      `CartWithItems`, `CartAddressRow` Zod schemas.
- [ ] **2.1.4** Update `types/crm.ts` with `PostalAddressRow` schema. Deprecate
      the `ShippingAddress` interface that maps from the JSONB blob.
- [ ] **2.1.5** Update `types/ui/store.ts` `BagStore` interface: items become
      `{ offerId: string; qty: number }[]` instead of full Offer row snapshots.
- [ ] **2.1.6** Audit and remove all remaining references to `Listing`,
      `listing`, `listings` from the `types/` directory.

### 2.2 Storefront Data Fetchers

Refactor `src/lib/data/` fetchers to query the new views and tables. Follows the
Fetcher Extension Rule: extend existing files, do not duplicate.

- [ ] **2.2.1** Rename `src/lib/data/products.ts` to
      `src/lib/data/product-groups.ts`. Refactor `getFamilyBySlug()` to
      `getProductGroupFamily()` querying `product_groups` -> `products` ->
      `offers` hierarchy. Reference:
      [storefront_seo_checkout_AUDIT.md, Section 1.5](file:///workspaces/pedie/.gossip/storefront_seo_checkout_AUDIT.md).
- [ ] **2.2.2** Rename `src/lib/data/listings.ts` to `src/lib/data/offers.ts`.
      Replace all `listings` table references with `vw_storefront_offers` view
      queries.
- [ ] **2.2.3** Update `src/lib/data/categories.ts`: change `product_categories`
      references to `product_group_categories`.
- [ ] **2.2.4** Update `src/lib/data/reviews.ts`: change `product_id` FK to
      `product_group_id` FK on the `reviews` table.
- [ ] **2.2.5** Extend `src/lib/data/search.ts` with semantic search fallback
      using the `match_product_groups` RPC when lexical results are below
      threshold.
- [ ] **2.2.6** Create `src/lib/data/cart.ts`: `getCart()`,
      `getCartBySessionId()`, `getCartByUserId()` server-side read functions.

### 2.3 Admin Data Fetchers

Refactor `src/lib/data/admin/inventory.ts` to target new views and tables.
Reference:
[evershop_admin_topology_AUDIT.md, Section 5.2](file:///workspaces/pedie/.gossip/evershop_admin_topology_AUDIT.md).

- [ ] **2.3.1** Replace `fetchAdminProducts()` with `fetchAdminProductGroups()`
      querying `vw_admin_inventory_grid`.
- [ ] **2.3.2** Replace `fetchAdminListings()` with `fetchAdminOffers()`
      querying `vw_admin_offers_grid`.
- [ ] **2.3.3** Add `fetchAdminProducts()` (new function) querying
      `vw_admin_products_grid` for the variant-level grid.
- [ ] **2.3.4** Add `fetchAdminProductGroupById()` querying `product_groups`
      with joined Products and Offers.
- [ ] **2.3.5** Rename `fetchAdminListingBySku()` to `fetchAdminOfferBySku()`.
- [ ] **2.3.6** Add `fetchAdminAttributes()` and `fetchAdminCollections()`
      fetchers for the new entity modules.
- [ ] **2.3.7** Update `fetchDashboardStats()` to query the new views and
      tables.

### 2.4 Server Actions

Create the cart and checkout Server Actions that bridge client interactions to
database writes.

- [ ] **2.4.1** Create `src/lib/actions/cart.ts`: `addToCart(offerId, qty)`,
      `removeFromCart(cartItemId)`, `updateCartItemQty(cartItemId, qty)`,
      `applyCoupon(code)`, `clearCart()`. All validate against DB before
      writing.
- [ ] **2.4.2** Create `src/lib/actions/checkout.ts`:
      `createOrderFromCart(cartId)` with stock reservation, address
      snapshotting, line item snapshotting, and cart finalization.
- [ ] **2.4.3** Create `src/lib/session.ts`: `getOrCreateSessionId()` for guest
      cart identification via HTTP-only `pedie-sid` cookie.
- [ ] **2.4.4** Create `src/lib/actions/auth-cart.ts`: `mergeGuestCart(userId)`
      for session-to-user cart merge on authentication. Reference:
      [storefront_seo_checkout_AUDIT.md, Section 3.6](file:///workspaces/pedie/.gossip/storefront_seo_checkout_AUDIT.md).

### 2.5 Utility Refactoring

- [ ] **2.5.1** Update `src/lib/products.ts` `selectRepresentative()` to
      `selectRepresentativeOffer()` operating on the new `Offer` type.
- [ ] **2.5.2** Update `src/lib/utils/asset.ts` `resolveItemImages()` to accept
      `Offer` + `Product` + `ProductGroup` instead of legacy types.
- [ ] **2.5.3** Global find-and-replace: eradicate all application-level
      references to the forbidden term `listing` / `listings`. Replace with
      `offer` / `offers`.

### 2.6 Validation Gate

- [ ] **2.6.1** Run `bun run check` -- zero TypeScript errors, zero oxlint
      errors and warnings in touched files.
- [ ] **2.6.2** Run `bun test` -- all existing tests pass or are updated to
      reference new entity names.

---

## Phase 3: The Admin Control Plane

Build the Grid + Edit + New admin pattern for all Schema.org entities. Route
tree and component contracts are defined in
[evershop_admin_topology_AUDIT.md, Sections 3-4](file:///workspaces/pedie/.gossip/evershop_admin_topology_AUDIT.md).

### 3.1 Shared Admin Components

Build the reusable admin primitives that satisfy the N >= 2 sharing rule.

- [ ] **3.1.1** Create `EntityEditorLayout` in `src/components/admin/`. Props:
      `title`, `breadcrumbs`, `actions`, `sidebar?`, `children`. Server
      Component shell wrapping Client Component tab panels.
- [ ] **3.1.2** Create `FilterSidebar` in `src/components/admin/`. Client
      Component managing URL search params for faceted filtering on grid pages.
- [ ] **3.1.3** Create `RelatedEntitiesPanel` in `src/components/admin/`. Inline
      table for child entities (Products under a ProductGroup, Offers under a
      Product).
- [ ] **3.1.4** Create `ActivityTimeline` in `src/components/admin/`. Server
      Component for chronological event logs.

### 3.2 ProductGroup Admin Module

- [ ] **3.2.1** Rename `/admin/products` route to `/admin/product-groups`.
      Update sidebar navigation, breadcrumbs, and all internal links.
- [ ] **3.2.2** Refactor the grid page to query `vw_admin_inventory_grid`.
      Display columns: group name, brand, variant count, total stock, price
      range, status.
- [ ] **3.2.3** Create `/admin/product-groups/new/page.tsx` with
      `ProductGroupForm` component (name, slug, brand, description, image,
      category assignment).
- [ ] **3.2.4** Create `/admin/product-groups/[id]/page.tsx` using
      `EntityEditorLayout` with tabs: General, SEO (meta title/description/URL
      key), Variants Panel, Media Panel.
- [ ] **3.2.5** Build `VariantsPanel` (`_components/variants-panel.tsx`): inline
      table of child Products with quick-create form for new variants (storage,
      color).

### 3.3 Product (Variant) Admin Module

- [ ] **3.3.1** Create `/admin/products` route (new, for variant-level
      entities). Grid queries `vw_admin_products_grid`. Display columns: variant
      name, parent group, storage, color, offer count, total stock, price range.
- [ ] **3.3.2** Create `/admin/products/new/page.tsx` with ProductGroup selector
      and variant fields (storage, color).
- [ ] **3.3.3** Create `/admin/products/[id]/page.tsx` with tabs: General
      (storage, color, color_hex), Attributes Panel (EAV editor), Offers Panel
      (inline table of child Offers).
- [ ] **3.3.4** Build `AttributesPanel` (`_components/attributes-panel.tsx`):
      dynamic attribute assignment UI reading from `attributes` and
      `attribute_options`, writing to `product_attribute_values`.

### 3.4 Offer Admin Module

- [ ] **3.4.1** Rename `/admin/listings` route to `/admin/offers`. Update all
      sidebar navigation, breadcrumbs, and internal links.
- [ ] **3.4.2** Refactor the grid to query `vw_admin_offers_grid`. Display
      columns: SKU, variant name, group name, condition, checkout price,
      quantity, status, margin.
- [ ] **3.4.3** Migrate `offer-editor-sheet.tsx` from legacy listing fields to
      the new Offer schema (Product FK instead of direct color/storage columns).
- [ ] **3.4.4** Create `/admin/offers/[sku]/page.tsx` full-page detail view
      using `EntityEditorLayout`.

### 3.5 Category Admin Module Extension

- [ ] **3.5.1** Create `/admin/categories/new/page.tsx` with `CategoryForm`.
- [ ] **3.5.2** Create `/admin/categories/[id]/page.tsx` with tabs: General
      (name, slug, parent, image), SEO (meta title, meta description, URL key),
      Assigned ProductGroups (using `RelatedEntitiesPanel`).
- [ ] **3.5.3** Update category assignment to use `product_group_categories`
      junction table.

### 3.6 New Entity Modules

Build admin modules for entities that have no current admin UI.

- [ ] **3.6.1** Build `/admin/attributes` module: Grid (all attributes), New
      (create attribute + options), Edit (manage attribute options, toggle
      `is_filterable`).
- [ ] **3.6.2** Build `/admin/collections` module: Grid (all collections), New
      (create collection), Edit (manage member ProductGroups via junction
      table).
- [ ] **3.6.3** Build `/admin/promotions` module: Grid (all promotions), New
      (promotion creation wizard with discount type, limits, date range), Edit
      (promotion detail editor).

### 3.7 Order and Customer Detail Routes

- [ ] **3.7.1** Create `/admin/orders/[id]/page.tsx` with panels: Order Summary,
      Line Items (with Offer snapshots), Shipment Panel (carrier, tracking),
      Payment Panel (transaction history), Activity Timeline.
- [ ] **3.7.2** Create `/admin/customers/[id]/page.tsx` with panels: Customer
      Profile (contact info), Address Book (from `postal_addresses`), Order
      History (past orders for this customer).

### 3.8 Admin Validation Gate

- [ ] **3.8.1** Run `bun run check` -- zero errors/warnings in all admin files.
- [ ] **3.8.2** Run `bun test` -- all admin grid and form tests pass.
- [ ] **3.8.3** Run `bun run build` -- production build passes cleanly.

---

## Phase 4: The Storefront and SEO JSON-LD Injection

Rewire all public-facing routes to use the new data model and emit
Schema.org-compliant structured data. Route strategy defined in
[storefront_seo_checkout_AUDIT.md, Section 1](file:///workspaces/pedie/.gossip/storefront_seo_checkout_AUDIT.md).
JSON-LD architecture defined in
[storefront_seo_checkout_AUDIT.md, Section 2](file:///workspaces/pedie/.gossip/storefront_seo_checkout_AUDIT.md).

### 4.1 SEO Module Refactoring

- [ ] **4.1.1** Refactor `src/lib/seo/structuredData.ts`: replace
      `productJsonLd()` with `productGroupJsonLd(group, variants)` emitting the
      full `ProductGroup` -> `hasVariant[]` -> `Product` -> `offers[]` ->
      `Offer` hierarchy.
- [ ] **4.1.2** Add `websiteJsonLd()` emitting `WebSite` with `SearchAction` for
      Google Sitelinks Searchbox.
- [ ] **4.1.3** Standardize `mapConditionToSchemaOrg()`: `new` ->
      `NewCondition`, `premium`/`excellent`/`good` -> `RefurbishedCondition`,
      `acceptable` -> `UsedCondition`, `for_parts` -> `DamagedCondition`.
- [ ] **4.1.4** Update `collectionJsonLd()` to accept `itemCount` from the
      `vw_storefront_offers` query instead of raw offer counts.
- [ ] **4.1.5** Add `ProductGroup.vpiID` property (`["storage", "color"]`) to
      declare variant-defining axes in the JSON-LD output.

### 4.2 Root Layout Updates

- [ ] **4.2.1** Add `WebSite` JSON-LD block alongside the existing
      `Organization` block in `src/app/layout.tsx`.

### 4.3 Product Detail Page (PDP) Refactoring

- [ ] **4.3.1** Refactor `src/app/(store)/products/[slug]/page.tsx`: change
      `getFamilyBySlug(slug)` to `getProductGroupFamily(slug)`. The `[slug]`
      parameter now resolves to `product_groups.slug`.
- [ ] **4.3.2** Implement variant resolution via `?variant=[product-slug]` query
      parameter. If absent, resolve to the variant with the lowest-priced active
      Offer.
- [ ] **4.3.3** Implement Offer deep-linking via `?sku=[offer-sku]` query
      parameter.
- [ ] **4.3.4** Refactor `ProductPageLayout` to render variant pickers (color
      swatches, storage selectors) that update the URL via shallow routing
      (`router.replace()` with `{ scroll: false }`).
- [ ] **4.3.5** Inject `ProductGroup` JSON-LD via `productGroupJsonLd()` in the
      PDP, replacing the legacy flat `Product` JSON-LD.
- [ ] **4.3.6** Update `generateMetadata()` to use ProductGroup name and
      aggregate pricing for Open Graph tags.
- [ ] **4.3.7** Update `getRelatedListings()` calls to
      `getRelatedProductGroupFamilies()`.

### 4.4 Catalog Grid Refactoring

- [ ] **4.4.1** Refactor `/shop/page.tsx` to query `vw_storefront_offers`.
- [ ] **4.4.2** Refactor `/shop/[slug]/page.tsx` to query `vw_storefront_offers`
      filtered by `product_group_categories`.
- [ ] **4.4.3** Refactor `/deals/page.tsx` to query `vw_storefront_offers`
      filtered by `is_sale = true`.
- [ ] **4.4.4** Update all grid card components to accept the flattened view row
      type instead of the legacy `Listing` type.
- [ ] **4.4.5** Implement dynamic faceted filtering using EAV
      `product_attribute_values` for non-core attributes (RAM, network lock).

### 4.5 Homepage Refactoring

- [ ] **4.5.1** Replace `get_filtered_listings_json` with `getFeaturedOffers()`
      querying `vw_storefront_offers WHERE featured_deal = true`.
- [ ] **4.5.2** Replace latest listings fetcher with `getLatestOffers()`
      querying `vw_storefront_offers ORDER BY created_at DESC`.
- [ ] **4.5.3** Preserve `getCategoryTree()` (unchanged).

### 4.6 Search Refactoring

- [ ] **4.6.1** Refactor `search_catalog` to use `product_groups.fts` tsvector
      for lexical matches.
- [ ] **4.6.2** Implement semantic fallback: when lexical results < threshold,
      invoke `match_product_groups` RPC with pre-computed embedding vector.
- [ ] **4.6.3** Merge and deduplicate results by `product_group_id`, then join
      against `vw_storefront_offers` for the card grid.

### 4.7 Storefront Validation Gate

- [ ] **4.7.1** Run `bun run check` -- zero errors in all storefront files.
- [ ] **4.7.2** Run `bun test` -- all storefront and SEO tests pass.
- [ ] **4.7.3** Validate JSON-LD output using Google's Rich Results Test tool.
- [ ] **4.7.4** Run `bun run build` -- production build passes cleanly.

---

## Phase 5: The Hybrid Cart and Checkout Pipeline

Transition from the client-only Zustand bag to a hybrid optimistic-client /
persistent-database cart with guest checkout support. Architecture defined in
[storefront_seo_checkout_AUDIT.md, Section 3](file:///workspaces/pedie/.gossip/storefront_seo_checkout_AUDIT.md).

### 5.1 Zustand Store Migration

- [ ] **5.1.1** Refactor `src/lib/bag/store.ts`: change `items` from full Offer
      row snapshots to `{ offerId: string; qty: number }[]`.
- [ ] **5.1.2** Replace `addListing()` with `addOffer()` that calls the
      `addToCart()` Server Action asynchronously and rolls back on failure.
- [ ] **5.1.3** Replace `removeListing()` with `removeOffer()` calling
      `removeFromCart()` Server Action.
- [ ] **5.1.4** Replace `getTotal()` with a server-provided `cart.grand_total`.
- [ ] **5.1.5** Preserve `isOpen`, `openBag()`, `closeBag()` as pure UI state
      (unchanged).
- [ ] **5.1.6** Remove `zustand/middleware/persist` localStorage persistence.
      Cart persistence is now handled by the database via session cookies.

### 5.2 Cart Route

- [ ] **5.2.1** Create `src/app/(store)/cart/page.tsx` as a dedicated cart page.
      Server-rendered from DB cart contents via `getCart()`.
- [ ] **5.2.2** Build cart line-item UI: Offer image, variant name, condition
      badge, checkout price, quantity adjuster, remove button.
- [ ] **5.2.3** Build coupon code input with server-side validation via
      `applyCoupon()` Server Action.
- [ ] **5.2.4** Build cart summary sidebar: subtotal, discount, shipping fee,
      grand total, "Proceed to Checkout" CTA.
- [ ] **5.2.5** Preserve the bag sidebar drawer for quick-add UX, linking to
      `/cart` for full editing.

### 5.3 Checkout Route Migration

- [ ] **5.3.1** Move `src/app/(account)/account/checkout/` to
      `src/app/(store)/checkout/`. Remove the authentication gate -- guest
      checkout is supported.
- [ ] **5.3.2** Refactor the checkout page to read the active DB cart by session
      ID or user ID instead of Zustand store.
- [ ] **5.3.3** Refactor Step 1 (Shipping): pre-fill from `postal_addresses` for
      authenticated users; write to `cart_addresses` for guests.
- [ ] **5.3.4** Refactor Step 2 (Delivery Zone): server-validate the selected
      zone, update `carts.shipping_zone_id`, recompute totals.
- [ ] **5.3.5** Refactor Step 3 (Payment): reuse existing M-Pesa STK Push and
      PayPal integrations.
- [ ] **5.3.6** Implement `createOrderFromCart(cartId)` Server Action: validate
      stock, reserve inventory, snapshot addresses, snapshot line items, create
      `orders` row, finalize cart.
- [ ] **5.3.7** Create `/checkout/success/page.tsx` for order confirmation,
      replacing the current confirmation sub-route.

### 5.4 Guest Session Management

- [ ] **5.4.1** Implement `getOrCreateSessionId()` in `src/lib/session.ts` using
      HTTP-only `pedie-sid` cookie with 30-day expiry.
- [ ] **5.4.2** Implement `mergeGuestCart(userId)` in
      `src/lib/actions/auth-cart.ts`. Call from the auth callback handler to
      merge session-based carts into user-based carts on login.
- [ ] **5.4.3** Add `pg_cron` job to purge abandoned carts older than 30 days.

### 5.5 Checkout Validation Gate

- [ ] **5.5.1** Run `bun run check` -- zero errors in all cart and checkout
      files.
- [ ] **5.5.2** Run `bun test` -- all cart, checkout, and order tests pass.
- [ ] **5.5.3** End-to-end test: guest add-to-cart -> checkout -> order creation
      -> payment -> confirmation flow.
- [ ] **5.5.4** End-to-end test: authenticated user with pre-existing address
      book -> express checkout flow.
- [ ] **5.5.5** Run `bun run build` -- final production build passes cleanly.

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
