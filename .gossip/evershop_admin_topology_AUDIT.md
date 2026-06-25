# EverShop Admin Topology Audit and Integration Blueprint

**TL;DR**: Pedie's admin layer operates as a flat grid-only dashboard with no
detail/edit sub-routes and a monolithic `products` table conflating ProductGroup
and Product. EverShop's catalog module provides the reference architecture for a
proper Grid + Edit + New admin pattern with a normalized attribute system. This
audit maps every delta and proposes a Schema.org-compliant Next.js App Router
route tree, component contracts, and data fetcher surface to close the gap.

---

## 1. Delta Analysis: Pedie vs. EverShop

### 1.1 Structural Gap Summary

| Capability | Pedie Current State | EverShop Target State | Gap Severity |
| :--- | :--- | :--- | :--- |
| **Catalog Entity Model** | Single `products` table conflates ProductGroup + Product | Separate `product`, `product_description`, `product_image`, `variant_group` tables | CRITICAL |
| **Offer Separation** | `listings` table mixes variant spec (color, storage) with pricing and availability | Pricing columns (`price`, `old_price`) live on `product`; inventory in `product_inventory` | HIGH |
| **Attribute System** | None. Variant axes (color, storage) are free-text columns on each Offer row | Full relational attribute engine: `attribute`, `attribute_option`, `attribute_group`, `attribute_group_link`, `product_attribute_value_index` | CRITICAL |
| **Admin Detail Routes** | Zero `/[id]/edit` routes. All editing is inline-grid or slide-over sheets | Every entity has `Grid`, `Edit`, and `New` pages sharing form components via `+` convention | HIGH |
| **Collection / Curated Sets** | None | `collection`, `collection_product` with full admin CRUD | MEDIUM |
| **Category SEO Metadata** | Inline on `categories` table | Separate `category_description` table with `meta_title`, `meta_description`, `url_key` | MEDIUM |
| **Product SEO Metadata** | None; `products.description` is a single text field | Separate `product_description` table with `name`, `description`, `short_description`, `meta_title`, `meta_description`, `url_key` | HIGH |
| **Product Images** | Single `image` column on `products`; `images[]` array on Offers | Dedicated `product_image` table with multiple size variants (`origin_image`, `thumb_image`, `listing_image`, `single_image`) and `is_main` flag | MEDIUM |
| **Order Model Depth** | Flat `orders` + `order_items` tables | `order` + `order_item` + `order_activity` + `order_address` + `shipment` + `payment_transaction` tables | MEDIUM |
| **Customer Addresses** | JSON blob on `profiles.address` | Normalized `customer_address` table with `is_default` flag | MEDIUM |
| **Promotion Model** | `promotions` table scoped to a single Offer SKU | `coupon` table with discount types, use limits, cart conditions, buy-X-get-Y rules | MEDIUM |
| **Tax Engine** | None | Full `tax_class`, `tax_rate` with geographic zone rules | LOW (not priority for KE market) |
| **Settings Module** | None; store config lives in `.env` | Dedicated `setting` table with admin CRUD for store, payment, and shipping settings | LOW |

### 1.2 What Pedie Already Has That EverShop Lacks

| Capability | Pedie Strength |
| :--- | :--- |
| **Sourcing Airlock** | Draft status ingestion pipeline with Firecrawl scraping |
| **Condition Grading** | `condition_grade` enum with six refurbishment tiers |
| **Pricing Triggers** | Postgres-native `trg_compute_listing_pricing` for psychological pricing, margin, and featured deal logic |
| **Color Dictionary** | Normalized `color_dictionary` lookup with hex codes |
| **Media Library** | Deduplicated asset browser with global rename/decouple RPCs |
| **Delivery Zones** | Geographically scoped fee and ETA table |
| **Transaction Ledger** | Decoupled `transactions` table with M-Pesa/PayPal gateway responses |
| **Full-Text Search** | `fts` tsvector column on `products` with `search_catalog` RPC |

These Pedie-native strengths must be preserved through the migration; the
EverShop reference architecture provides structural patterns, not replacement
features.

---

## 2. Proposed Schema.org Entity Hierarchy

The target data model aligns with Schema.org vocabulary and absorbs the best
structural patterns from EverShop:

```
ProductGroup (parent template, e.g., "iPhone 13")
  |-- hasVariant --> Product[] (sellable variant, e.g., "iPhone 13 128GB Blue")
  |     |-- offers --> Offer[] (priced inventory unit with condition grade)
  |     |-- image --> ProductImage[]
  |     |-- additionalProperty --> ProductAttributeValue[]
  |-- brand --> Brand
  |-- category --> Category[] (via product_group_categories junction)
  |-- collection --> Collection[] (via collection_product_groups junction)
```

### 2.1 Table Name Mapping

| Schema.org Type | Legacy Pedie Table | EverShop Table | Target Pedie Table |
| :--- | :--- | :--- | :--- |
| ProductGroup | `products` | `product` (parent role) | `product_groups` |
| Product | (embedded in `listings`) | `product` (variant role via `variant_group`) | `products` |
| Offer | `listings` | `product` price columns + `product_inventory` | `offers` |
| Brand | `brands` | n/a | `brands` (keep) |
| Category | `categories` | `category` + `category_description` | `categories` (extend with SEO fields) |
| Collection | n/a | `collection` + `collection_product` | `collections` (new) |
| Attribute | n/a | `attribute` + `attribute_option` + `attribute_group` | `attributes` (new) |
| Order | `orders` | `order` | `orders` (extend) |
| OrderItem | `order_items` | `order_item` | `order_items` (extend) |
| Person | `profiles` | `customer` + `customer_address` | `profiles` (keep) + `customer_addresses` (new) |

---

## 3. Proposed Next.js App Router Route Tree

The route tree implements the EverShop Grid + Edit + New pattern while
respecting Pedie's Route-Level Co-Location (N >= 2 rule).

```
src/app/(admin)/admin/
|-- layout.tsx                          # Admin shell (sidebar, header)
|-- page.tsx                            # Dashboard (existing)
|
|-- product-groups/                     # Schema.org: ProductGroup
|   |-- page.tsx                        # Grid: all ProductGroups
|   |-- columns.tsx                     # Column definitions (co-located, used only here)
|   |-- product-groups-grid-client.tsx  # Client grid component
|   |-- new/
|   |   |-- page.tsx                    # New ProductGroup form
|   |   |-- _components/
|   |       |-- product-group-form.tsx  # Shared form (N>=2: used by new + [id])
|   |-- [id]/
|       |-- page.tsx                    # Edit ProductGroup detail
|       |-- _components/
|           |-- product-group-form.tsx  # -> symlink or re-export from ../new/
|           |-- variants-panel.tsx      # Manage child Products from this view
|           |-- seo-panel.tsx           # Meta title, description, URL key
|           |-- media-panel.tsx         # ProductGroup hero image management
|
|-- products/                           # Schema.org: Product (variants)
|   |-- page.tsx                        # Grid: all Product variants
|   |-- columns.tsx                     # Column definitions
|   |-- products-grid-client.tsx        # Client grid component
|   |-- new/
|   |   |-- page.tsx                    # New Product variant (linked to ProductGroup)
|   |-- [id]/
|       |-- page.tsx                    # Edit Product variant detail
|       |-- _components/
|           |-- product-form.tsx        # Variant-specific form (storage, color, specs)
|           |-- offers-panel.tsx        # Manage child Offers from this view
|           |-- attributes-panel.tsx    # Attribute value assignments
|
|-- offers/                             # Schema.org: Offer (replaces /listings)
|   |-- page.tsx                        # Grid: all Offers
|   |-- columns.tsx                     # Column definitions
|   |-- offers-grid-client.tsx          # Client grid component
|   |-- _components/
|   |   |-- offer-editor-sheet.tsx      # Slide-over editor (keep existing pattern)
|   |-- new/
|   |   |-- page.tsx                    # New Offer (linked to Product)
|   |-- [sku]/
|       |-- page.tsx                    # Full-page Offer detail/edit
|
|-- categories/                         # Existing, extended
|   |-- page.tsx                        # Grid (existing)
|   |-- columns.tsx                     # Column definitions
|   |-- categories-client.tsx           # Client grid (existing)
|   |-- new/
|   |   |-- page.tsx                    # New Category form
|   |-- [id]/
|       |-- page.tsx                    # Edit Category detail
|       |-- _components/
|           |-- category-form.tsx       # Category general + SEO fields
|           |-- category-products.tsx   # Assign ProductGroups to category
|
|-- collections/                        # NEW (from EverShop)
|   |-- page.tsx                        # Grid: all collections
|   |-- columns.tsx
|   |-- collections-grid-client.tsx
|   |-- new/
|   |   |-- page.tsx
|   |-- [id]/
|       |-- page.tsx                    # Edit collection + manage members
|
|-- attributes/                         # NEW (from EverShop attribute engine)
|   |-- page.tsx                        # Grid: all attributes
|   |-- columns.tsx
|   |-- attributes-grid-client.tsx
|   |-- new/
|   |   |-- page.tsx
|   |-- [id]/
|       |-- page.tsx                    # Edit attribute + manage options
|
|-- brands/                             # Existing (keep)
|   |-- (current files preserved)
|
|-- orders/                             # Existing, extended
|   |-- page.tsx                        # Grid (existing)
|   |-- columns.tsx
|   |-- orders-grid-client.tsx
|   |-- [id]/
|       |-- page.tsx                    # Order detail view
|       |-- _components/
|           |-- order-summary.tsx       # Order header + totals
|           |-- order-items-table.tsx   # Line items with Offer snapshots
|           |-- shipment-panel.tsx      # Carrier, tracking, status
|           |-- payment-panel.tsx       # Transaction history
|           |-- activity-log.tsx        # Order activity timeline
|
|-- customers/                          # Existing, extended
|   |-- page.tsx                        # Grid (existing)
|   |-- columns.tsx
|   |-- customers-grid-client.tsx
|   |-- [id]/
|       |-- page.tsx                    # Customer profile detail
|       |-- _components/
|           |-- customer-profile.tsx    # Contact info + addresses
|           |-- order-history.tsx       # Past orders for this customer
|
|-- promotions/                         # Existing, refactored to coupons
|   |-- page.tsx
|   |-- columns.tsx
|   |-- promotions-grid-client.tsx
|   |-- new/
|   |   |-- page.tsx                    # Coupon creation wizard
|   |-- [id]/
|       |-- page.tsx                    # Coupon detail editor
|
|-- (preserved modules: media, sync, color-dictionary,
|    delivery-zones, newsletter, reviews, logistics,
|    suppliers, transactions, import-metadata)
```

### 3.1 Route Naming Rationale

| Route | Legacy Route | Reason for Change |
| :--- | :--- | :--- |
| `/admin/product-groups` | `/admin/products` | Current `products` table becomes `product_groups`. The route name must match the Schema.org entity to avoid cognitive mismatch. |
| `/admin/products` | (none) | New route for the variant-level Product entity that was previously collapsed into Offers. |
| `/admin/offers` | `/admin/listings` | Direct Schema.org alignment. The forbidden term is eradicated from the URL surface. |
| `/admin/collections` | (none) | New EverShop-inspired entity for curated merchandising sets. |
| `/admin/attributes` | (none) | New EverShop-inspired dynamic attribute engine. |

### 3.2 Shared Form Component Strategy

EverShop uses the `+` directory convention to share form components between Edit
and New pages. In Next.js App Router, we achieve the same via the N >= 2
co-location rule:

- If a form component is used by both `/new/page.tsx` and `/[id]/page.tsx`
  within the same entity domain, it lives in the **parent entity directory**
  under `_components/` (e.g., `product-groups/_components/product-group-form.tsx`).
- If a component is used by only one route, it stays co-located in that route's
  own `_components/` directory.
- If a component is shared across 2+ distinct route domains (e.g., the
  `DataTable` primitive), it lives in `src/components/ui/`.

---

## 4. UI Component Contracts

### 4.1 Existing Primitives (Reuse Required)

These components in `src/components/ui/` already satisfy the admin grid
requirements and must not be duplicated:

| Component | File | Admin Usage |
| :--- | :--- | :--- |
| `DataTable` | `data-table.tsx` | Core sortable, paginated table for all Grid pages |
| `Badge` | `badge.tsx` | Status indicators (active/draft/sold) |
| `ConditionBadge` | `condition-badge.tsx` | Offer condition grade display |
| `StatusBadge` | `status-badge.tsx` | Order and entity status |
| `Button` | `button.tsx` | All action triggers |
| `Input` | `input.tsx` | Form fields |
| `Select` | `select.tsx` | Dropdown filters and form selects |
| `Modal` | `modal.tsx` | Confirmation dialogs |
| `Tabs` | `tabs.tsx` | Detail page section navigation |
| `Skeleton` | `skeleton.tsx` | Loading states |
| `Pagination` | `pagination.tsx` | Grid pagination controls |
| `ColorSwatch` | `color-swatch.tsx` | Offer color display |

### 4.2 New Shared Components Needed

These components would be shared across 2+ admin route domains, qualifying them
for `src/components/ui/` or `src/components/admin/`:

#### `EntityEditorLayout`
- **Purpose**: Standardized detail/edit page shell with a consistent header
  (entity title, breadcrumb, save/discard actions), a tabbed content area, and a
  sidebar for metadata.
- **Rendering**: Server Component shell wrapping Client Component tab panels.
- **Used by**: ProductGroup Edit, Product Edit, Offer Detail, Category Edit,
  Collection Edit, Attribute Edit, Order Detail, Customer Detail, Coupon Edit.
- **Props contract**:
  ```
  title: string
  breadcrumbs: { label: string; href: string }[]
  actions: ReactNode        (Save, Delete, status toggle buttons)
  sidebar?: ReactNode       (Metadata panel: timestamps, status, quick stats)
  children: ReactNode       (Tabbed form sections)
  ```

#### `FilterSidebar`
- **Purpose**: Reusable collapsible filter panel for Grid pages with checkbox
  groups, range sliders, and search inputs.
- **Rendering**: Client Component managing URL search params.
- **Used by**: ProductGroup Grid, Product Grid, Offer Grid, Order Grid.
- **Props contract**:
  ```
  filters: FilterGroup[]    (Each group: label, type, options)
  activeFilters: Record<string, string[]>
  onFilterChange: (key, values) => void
  ```

#### `RelatedEntitiesPanel`
- **Purpose**: Inline table showing child entities linked to a parent (e.g.,
  Products linked to a ProductGroup, Offers linked to a Product).
- **Rendering**: Server Component fetching child data, Client Component for
  add/remove actions.
- **Used by**: ProductGroup Edit (showing Products), Product Edit (showing
  Offers), Category Edit (showing assigned ProductGroups), Collection Edit
  (showing members).
- **Props contract**:
  ```
  title: string
  columns: ColumnDef[]
  data: unknown[]
  addAction?: { label: string; onAdd: () => void }
  removeAction?: { onRemove: (id: string) => void }
  ```

#### `ActivityTimeline`
- **Purpose**: Chronological event log for Order and entity audit trails.
- **Rendering**: Server Component.
- **Used by**: Order Detail, potentially admin audit log views.

### 4.3 Domain-Specific Components (Route-Level Co-Located)

These components are specific to a single admin domain and live in the domain
route's `_components/` directory:

| Component | Location | Purpose |
| :--- | :--- | :--- |
| `product-group-form.tsx` | `product-groups/_components/` | General info, brand, category assignment |
| `variants-panel.tsx` | `product-groups/[id]/_components/` | Create and manage Product variants |
| `seo-panel.tsx` | `product-groups/_components/` | Meta title, description, URL key (shared by new + edit) |
| `product-form.tsx` | `products/[id]/_components/` | Variant-specific fields (storage, color, attributes) |
| `offers-panel.tsx` | `products/[id]/_components/` | Manage Offers for this Product variant |
| `offer-editor-sheet.tsx` | `offers/_components/` | Existing slide-over Offer editor (migrate from listings) |
| `category-form.tsx` | `categories/_components/` | General + SEO fields |
| `order-summary.tsx` | `orders/[id]/_components/` | Order header with totals and payment status |
| `shipment-panel.tsx` | `orders/[id]/_components/` | Carrier assignment, tracking number entry |

---

## 5. Data Fetcher Surface

All admin data fetching functions live in `src/lib/data/admin/`. The current
`inventory.ts` file must be refactored to align with the new entity hierarchy.

### 5.1 Current Fetcher Map

| Function | File | Target View/Table |
| :--- | :--- | :--- |
| `fetchAdminProducts` | `inventory.ts` | `vw_admin_products_grid` |
| `fetchAdminListings` | `inventory.ts` | `vw_admin_listings_grid` |
| `fetchBrands` | `inventory.ts` | `brands` |
| `fetchCategoryOptions` | `inventory.ts` | `categories` |
| `fetchProductOptions` | `inventory.ts` | `products` |
| `fetchAdminCategories` | `inventory.ts` | `categories` + product count sub-select |
| `fetchAdminProductById` | `inventory.ts` | `products` |
| `fetchAdminListingBySku` | `inventory.ts` | `listings` |
| `fetchDashboardStats` | `dashboard.ts` | Multiple tables |
| `fetchAdminOrders` | `orders.ts` | `orders` + `order_items` |
| `fetchAdminCustomers` | `customers.ts` | `profiles` |

### 5.2 Proposed Fetcher Refactoring

After the schema migration, `inventory.ts` must be split to align with the new
entity boundaries. The Fetcher Extension Rule applies: extend existing fetchers
with optional parameters rather than creating duplicates.

| New Function | File | Target |
| :--- | :--- | :--- |
| `fetchAdminProductGroups` | `inventory.ts` | `vw_admin_product_groups_grid` (new view) |
| `fetchAdminProductGroupById` | `inventory.ts` | `product_groups` + joined Products |
| `fetchAdminProducts` | `inventory.ts` | `vw_admin_products_grid` (redefined for variants) |
| `fetchAdminProductById` | `inventory.ts` | `products` + joined Offers |
| `fetchAdminOffers` | `inventory.ts` | `vw_admin_offers_grid` (renamed from listings view) |
| `fetchAdminOfferBySku` | `inventory.ts` | `offers` (renamed from listings) |
| `fetchAdminCategories` | `inventory.ts` | `categories` (extended with SEO fields) |
| `fetchAdminCategoryById` | `inventory.ts` | `categories` + assigned ProductGroups |
| `fetchAdminCollections` | `inventory.ts` | `collections` (new) |
| `fetchAdminAttributes` | `inventory.ts` | `attributes` + options (new) |
| `fetchBrands` | `inventory.ts` | `brands` (keep) |
| `fetchCategoryOptions` | `inventory.ts` | `categories` (keep) |

### 5.3 Database View Requirements

New Postgres views needed to support the admin grids:

| View | Base Tables | Computed Columns |
| :--- | :--- | :--- |
| `vw_admin_product_groups_grid` | `product_groups` JOIN `brands`, `product_group_categories`, `categories` | `variant_count`, `total_offers`, `total_stock`, `min_price`, `max_price` |
| `vw_admin_products_grid` | `products` JOIN `product_groups`, `brands` | `offer_count`, `total_stock`, `min_price`, `max_price`, storage, color |
| `vw_admin_offers_grid` | `offers` JOIN `products`, `product_groups`, `brands`, `categories` | All current `vw_admin_listings_grid` columns remapped to new schema |

---

## 6. Migration Sequence (Recommended Execution Order)

This is not a code plan; it is the logical ordering of schema and route changes
to minimize breakage windows.

1. **Phase A: Database Schema Split** -- Create `product_groups` and `products`
   tables, migrate data from current `products` and Offer rows, rename
   `listings` to `offers`, create new views.
2. **Phase B: Data Fetcher Alignment** -- Refactor `inventory.ts` fetchers to
   target new views and tables. Run `bun db types` to regenerate supazod.
3. **Phase C: Route Rename** -- Move `/admin/listings` to `/admin/offers`, move
   `/admin/products` to `/admin/product-groups`, create new `/admin/products`
   for variants.
4. **Phase D: Detail Routes** -- Implement `/[id]/page.tsx` for ProductGroups,
   Products, Categories, Orders, and Customers using the `EntityEditorLayout`
   component.
5. **Phase E: New Entity Modules** -- Build Collections and Attributes admin
   modules from scratch.
6. **Phase F: Test Stabilization** -- Update all admin tests to reference new
   routes and entity names.

---

## 7. Risk Assessment

| Risk | Mitigation |
| :--- | :--- |
| Storefront route breakage during rename | Storefront routes (`/shop`, `/product/[slug]`) are decoupled from admin routes. Database view changes need careful rollout. |
| Pricing trigger disruption | `trg_compute_listing_pricing` must be ported to fire on the new `offers` table. Test via `bun db reset` before merging migrations. |
| Import metadata FK breakage | `import_metadata.listing_sku` FK must be remapped to `offers.sku`. |
| Test suite churn | 866+ tests reference `listings` in mocks. A find-and-replace migration pass is required. |
| Sourcing airlock compatibility | Sourcing actions insert into `listings` -- must target `offers` post-migration. Firecrawl pipeline remains unchanged. |

---

## See also

- [admin_topology_BLUEPRINT.json](file:///workspaces/pedie/.gossip/admin_topology_BLUEPRINT.json) --
  Source topology data for Pedie and EverShop module mapping.
- [schema_alignment_BLUEPRINT.json](file:///workspaces/pedie/.gossip/schema_alignment_BLUEPRINT.json) --
  Column-level schema migration mapping.
- [catalog.md](file:///workspaces/pedie/wiki/catalog.md) -- Current Schema.org
  vocabulary definitions and pricing trigger documentation.
- [architecture.md](file:///workspaces/pedie/wiki/architecture.md) -- Fat DB
  Dumb UI boundary rules and rendering patterns.
- [database.md](file:///workspaces/pedie/wiki/database.md) -- Database sandbox
  constraints and migration protocols.
