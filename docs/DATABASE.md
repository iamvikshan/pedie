# Pedie Database Architecture

> **Last synced from live Supabase:** 2026-06-16T06:30:00Z (UTC)

This document outlines the custom database-level business logic, relational
flows, and design paradigms for the `pedie.tech` PostgreSQL schema.

Raw column definitions and type properties are maintained dynamically in
`types/supabase.ts` (TypeScript types generated from live Supabase) and
`types/supazod.ts` (Zod schemas generated via `supazod`). Refer to those
compiled files for precise table interfaces.

---

## 1. Glossary

| Term              | Definition                                                                                     | Example                                            |
| :---------------- | :--------------------------------------------------------------------------------------------- | :------------------------------------------------- |
| **Product**       | Conceptual retail model. Grouping container for description, specs (JSONB), and default image. | iPhone 15 Pro                                      |
| **Listing**       | Specific sellable unit. Contains Nano-SKU, condition grade, pricing, and gallery assets.       | iPhone 15 Pro, 128GB, Black, Excellent, KES 85,000 |
| **Nano-SKU**      | URL-safe 8-character auto-generated unique identifier for a listing.                           | `sku-7x9p2m4a`                                     |
| **ProductFamily** | Runtime grouping of a product plus all its active listings.                                    | iPhone 15 Pro with 12 listings                     |

---

## 2. Entity Relationship Diagram

```mermaid
erDiagram
    brands ||--o{ products : "has many"
    products ||--o{ listings : "has many"
    products ||--o{ product_categories : "categorized by"
    categories ||--o{ product_categories : "contains"
    categories ||--o{ categories : "parent/child"
    products ||--o{ reviews : "reviewed on"
    profiles ||--o{ reviews : "authored by"
    profiles ||--o{ orders : "placed by"
    orders ||--o{ order_items : "contains"
    orders ||--o{ transactions : "paid via"
    listings ||--o{ order_items : "fulfilled by"
    delivery_zones ||--o{ orders : "ships to"
    listings ||--o{ promotions : "promoted by"
    listings ||--o{ import_metadata : "sourced from"
    products ||--o{ import_metadata : "imported for"
    color_dictionary ||--|| listings : "resolves color_hex"
```

---

## 3. Database Custom Enums

- **`condition_grade`**: `new`, `premium`, `excellent`, `good`, `acceptable`,
  `for_parts`
- **`listing_status`**: `draft`, `active`, `reserved`, `sold`, `returned`,
  `archived`
- **`listing_type`**: `standard`, `preorder`, `affiliate`, `referral`
- **`order_status`**: `pending`, `confirmed`, `processing`, `shipped`,
  `delivered`, `cancelled`, `refunded`
- **`transaction_status`**: `pending`, `completed`, `failed`
- **`payment_method`**: `mpesa`, `paypal`
- **`promotion_type`**: `flash_sale`, `deal`, `clearance`, `featured`,
  `seasonal`
- **`user_role`**: `customer`, `admin`, `editor`, `support`

---

## 4. Distinct SQL Triggers & Business Logic

Standard operations like updated timestamps are handled automatically. The
following tables run custom transactional triggers defining Pedie business
rules.

### 4.1 Ingestion Color Resolution Modes

The `resolve_listing_color_fn` trigger running on `listings` acts as a
self-learning PIM. It parses the incoming `color` text to automatically map it
to hex codes via `color_dictionary`:

```mermaid
flowchart TD
    A["Listing INSERT/UPDATE with color value"] --> B{Contains '::'?}
    B -->|Yes| C["Override Mode\nSpace Black :: #403e3d\nSets color_hex directly, no dictionary write"]
    B -->|No| D{Contains ':'?}
    D -->|Yes| E["Teaching Mode\nSpace Black : #403e3d\nSets color_hex AND upserts into color_dictionary"]
    D -->|No| F["Cruising Mode\nSpace Black\nLooks up color_dictionary by name_key"]
    F --> G{Found in dictionary?}
    G -->|Yes| H["Sets color_hex from dictionary"]
    G -->|No| I["Sets color_hex = NULL\nAdmin resolves in Triage UI"]
```

### 4.2 Automated Pricing Calculations

Standard storefront pricing math is calculated purely at the database level via
Postgres triggers (`trg_compute_listing_pricing` on `listings`), ensuring
storefront consistency.

```mermaid
flowchart TD
    A["Listing INSERT/UPDATE"] --> B{sale_price set?}
    B -->|Yes| C["effective_price = sale_price\ndiscount_pct = round((retail_price - sale_price) / retail_price * 100)\nis_sale = TRUE"]
    B -->|No| D["effective_price = retail_price\ndiscount_pct = 0\nis_sale = FALSE"]
    C --> E{msrp > effective_price?}
    D --> E
    E -->|Yes| F["save_w_pedie_pct = round((msrp - effective_price) / msrp * 100)"]
    E -->|No| G["save_w_pedie_pct = 0"]
    F --> H{featured_override set?}
    G --> H
    H -->|Not null| I["featured_deal = featured_override"]
    H -->|Null| J{discount_pct >= 5?}
    J -->|Yes| K["featured_deal = TRUE"]
    J -->|No| L["featured_deal = FALSE"]
```

### 4.3 `is_active` Cascade Propagation System

To prevent empty categories or brands from rendering on the storefront, active
state cascades bottom-up. When a listing is modified, triggers propagate updates
up the tree:

```mermaid
flowchart BT
    L["listings\n(status = 'active' AND quantity > 0)"]
    P["products\n(is_active)"]
    B["brands\n(is_active)"]
    C["categories\n(is_active)"]
    PC["product_categories\n(junction)"]

    L -->|"trg_listings_active_change\nupdate_product_active_status()"| P
    P -->|"trg_products_active_change\nupdate_brand_active_status()"| B
    P -->|"trg_products_active_change\nupdate_category_active_status()"| C
    PC -->|"trg_product_categories_active_change\nupdate_category_active_status()"| C
    C -->|"trg_categories_active_change\nupdate_category_active_status(parent)"| C
```

- **Product Active Rule**: A product is active if it has at least one active,
  in-stock (`quantity > 0`) listing.
- **Brand Active Rule**: A brand is active if it has at least one active
  product.
- **Category Active Rule**: A category is active if it contains at least one
  active product or has active child subcategories.

---

## 5. Standalone & RPC Functions

### 5.1 `get_filtered_listings_json`

Server-side paginated catalog query that resolves multi-dimensional filters in a
single round-trip.

- **Parameters**: `p_category_slug` (text), `p_filter_categories` (text[]),
  `p_filter_brands` (text[]), `p_filter_conditions` (text[]),
  `p_filter_storages` (text[]), `p_filter_colors` (text[]), `p_price_min`
  (numeric), `p_price_max` (numeric), `p_sort` (text), `p_limit` (integer),
  `p_offset` (integer).
- **Returns**: `jsonb` mapping `{ listings: [...], total: number }`.
- **Internal Execution**: Traverses categories recursively, joins tables,
  applies filters, and returns a pre-formed nested JSON payload to bypass ORM
  mapping overhead on the client.

### 5.2 `search_catalog`

Unified full-text search across brands, categories, products, and listings.

- **Strategy**: Renders search results ordered by entity type weight (Brand = 1,
  Category = 2, Product = 3, Listing = 4).
- **Behavior**: Uses Postgres `tsvector` on products for standard queries, and
  partial `ILIKE` fallback for short tokens or identifiers. Admin callers bypass
  active filters to search historical/draft catalog entities.

---

## 6. High-Performance Database Views

We bypass heavy JSONB parsing and image array mapping in data-dense grids using
flat database projections. These views support canvas scrolling up to 60 FPS in
Glide Data Grid:

1. **`vw_admin_products_grid`**: Aggregates product details, parent brand,
   primary category, and listing counts (total vs active stock, price ranges).
2. **`vw_admin_listings_grid`**: Pre-joins and flattens listings with parent
   brand, category metadata, resolved colors, and trigger-calculated profit
   margins.

### Image Resolution Fallback Hierarchy

All storefront and admin grid views resolve listing thumbnails using this
standard fallback hierarchy:

1. **Primary Asset**: First entry in the listing's own `images` array
   (listing-specific photo gallery).
2. **Fallback Asset**: Parent product's `product_image` (the product's default
   asset) if the listing's specific image array is empty or undefined.

---

## 7. Row-Level Security Rules

All tables strictly enforce RLS policies following this global design:

- **Anonymous/Public Users**: Can read active listings, active products, brands,
  and categories.
- **Authenticated Owners**: Can read and insert their own profile data, orders,
  reviews, and transaction status.
- **Administrative Users**: Determined by checking `profiles.role = 'admin'` via
  `is_admin()`. Bypasses all active filters and possesses full read/write
  capabilities across all domains.
