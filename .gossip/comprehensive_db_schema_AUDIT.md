# Database Schema Audit and Schema.org Alignment Blueprint

This blueprint outlines the comprehensive database schema audit and architectural transition plan for the Pedie refurbished electronics e-commerce platform. It provides a formal mapping of the current live database schema to standard Schema.org entities and defines optimizations for security, search, and relational performance.

---

## 1. Live Schema Extraction and Mapping

An extraction of the live remote database metadata yields the following map of tables, columns, constraints, and relationships.

### 1.1 Table and Column Catalog

* **admin_log**
  * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
  * `triggered_by`: text (Default: `'system'`)
  * `status`: text (Default: `'completed'`)
  * `action`: text
  * `entity_type`: text
  * `entity_id`: text (Nullable)
  * `details`: jsonb (Nullable)
  * `errors`: jsonb (Nullable)
  * `created_at`: timestamp with time zone (Default: `now()`)

* **brands**
  * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
  * `name`: text
  * `slug`: text (Unique)
  * `logo`: text (Nullable)
  * `website`: text (Nullable)
  * `is_active`: boolean (Default: `true`)
  * `sort_order`: integer (Default: `0`)
  * `created_at`: timestamp with time zone (Default: `now()`)
  * `updated_at`: timestamp with time zone (Default: `now()`)

* **categories**
  * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
  * `name`: text
  * `slug`: text (Unique)
  * `description`: text (Nullable)
  * `image`: text (Nullable)
  * `parent_id`: uuid (Foreign Key -> `categories.id`, Nullable)
  * `is_active`: boolean (Default: `true`)
  * `sort_order`: integer (Default: `0`)
  * `created_at`: timestamp with time zone (Default: `now()`)
  * `updated_at`: timestamp with time zone (Default: `now()`)

* **color_dictionary**
  * `name_key`: text (Primary Key)
  * `hex_code`: text

* **delivery_zones**
  * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
  * `name`: text
  * `fee_kes`: numeric
  * `estimated_days`: text (Nullable)
  * `is_active`: boolean (Default: `true`)

* **import_metadata**
  * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
  * `listing_sku`: text (Foreign Key -> `listings.sku`, Nullable)
  * `product_id`: uuid (Foreign Key -> `products.id`, Nullable)
  * `source`: text
  * `source_id`: text (Nullable)
  * `raw_data`: jsonb (Nullable)
  * `created_at`: timestamp with time zone (Default: `now()`)

* **listings** (Legacy schema; target Schema.org entity is `Offer`)
  * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
  * `sku`: text (Unique)
  * `product_id`: uuid (Foreign Key -> `products.id`)
  * `condition`: condition_grade enum (Default: `'good'`)
  * `color`: text (Nullable)
  * `color_family`: text (Nullable)
  * `storage`: text (Nullable)
  * `battery_health`: integer (Nullable)
  * `landed_cost`: numeric (Nullable)
  * `msrp`: numeric (Nullable)
  * `retail_price`: numeric
  * `sale_price`: numeric (Nullable)
  * `images`: text[] (Default: `'{}'`)
  * `quantity`: integer (Default: `1`)
  * `listing_type`: listing_type enum (Default: `'standard'`)
  * `status`: listing_status enum (Default: `'draft'`)
  * `admin_notes`: text (Nullable)
  * `notes`: text[] (Default: `'{}'`)
  * `includes`: text[] (Default: `'{}'`)
  * `source`: text (Nullable)
  * `source_url`: text (Nullable)
  * `created_at`: timestamp with time zone (Default: `now()`)
  * `updated_at`: timestamp with time zone (Default: `now()`)
  * `checkout_price`: numeric (Trigger-computed)
  * `discount_pct`: integer (Default: `0`, Trigger-computed)
  * `save_w_pedie_pct`: integer (Default: `0`, Trigger-computed)
  * `is_sale`: boolean (Default: `false`, Trigger-computed)
  * `featured_deal`: boolean (Default: `false`, Trigger-computed)
  * `featured_override`: boolean (Nullable)
  * `color_hex`: text (Nullable, Trigger-computed)
  * `gross_margin_pct`: numeric (Default: `0`, Trigger-computed)

* **newsletter_subscribers**
  * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
  * `email`: text (Unique)
  * `status`: text (Default: `'subscribed'`)
  * `created_at`: timestamp with time zone (Default: `now()`)
  * `updated_at`: timestamp with time zone (Default: `now()`)

* **order_items**
  * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
  * `order_id`: uuid (Foreign Key -> `orders.id`)
  * `listing_sku`: text (Foreign Key -> `listings.sku`, Nullable)
  * `product_name`: text
  * `variant_summary`: text (Nullable)
  * `quantity`: integer (Default: `1`)
  * `unit_price_kes`: numeric
  * `created_at`: timestamp with time zone (Default: `now()`)
  * `deposit_kes`: numeric (Default: `0`)
  * `listing_snapshot`: jsonb (Nullable)
  * `savings_kes`: numeric (Default: `0`)

* **orders**
  * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
  * `user_id`: uuid (Foreign Key -> `profiles.id`)
  * `status`: order_status enum (Default: `'pending'`)
  * `payment_method`: payment_method enum (Nullable)
  * `shipping_zone_id`: uuid (Foreign Key -> `delivery_zones.id`, Nullable)
  * `subtotal_kes`: numeric
  * `shipping_fee_kes`: numeric (Default: `0`)
  * `total_kes`: numeric
  * `deposit_amount_kes`: numeric (Default: `0`)
  * `balance_due_kes`: numeric (Default: `0`)
  * `shipping_address`: jsonb
  * `tracking_info`: jsonb (Nullable)
  * `notes`: text (Nullable)
  * `created_at`: timestamp with time zone (Default: `now()`)
  * `updated_at`: timestamp with time zone (Default: `now()`)

* **product_categories**
  * `product_id`: uuid (Foreign Key -> `products.id`)
  * `category_id`: uuid (Foreign Key -> `categories.id`)
  * `is_primary`: boolean (Default: `false`)
  * *Constraint*: Composite Primary Key (`product_id`, `category_id`)

* **products** (Legacy schema; target split is `ProductGroup` + `Product`)
  * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
  * `brand_id`: uuid (Foreign Key -> `brands.id`)
  * `name`: text
  * `slug`: text (Unique)
  * `description`: text (Nullable)
  * `specs`: jsonb (Default: `'{}'`)
  * `is_active`: boolean (Default: `true`)
  * `fts`: tsvector (Nullable, Full-Text Search indexing)
  * `created_at`: timestamp with time zone (Default: `now()`)
  * `updated_at`: timestamp with time zone (Default: `now()`)
  * `image`: text (Nullable)
  * `average_rating`: numeric (Default: `0`)
  * `review_count`: integer (Default: `0`)

* **profiles** (Legacy schema; target Schema.org entity is `Person`)
  * `id`: uuid (Primary Key, Foreign Key -> `auth.users.id`)
  * `avatar_url`: text (Nullable)
  * `phone`: text (Nullable)
  * `address`: jsonb (Nullable)
  * `role`: user_role enum (Default: `'customer'`)
  * `is_active`: boolean (Default: `true`)
  * `last_login_at`: timestamp with time zone (Nullable)
  * `created_at`: timestamp with time zone (Default: `now()`)
  * `updated_at`: timestamp with time zone (Default: `now()`)
  * `first_name`: text (Nullable)
  * `last_name`: text (Nullable)
  * `email`: text (Nullable)
  * `identicon_url`: text (Nullable)
  * `banner_url`: text (Nullable)

* **promotions**
  * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
  * `name`: text
  * `listing_sku`: text (Foreign Key -> `listings.sku`, Nullable)
  * `discount_amount_kes`: numeric (Nullable)
  * `starts_at`: timestamp with time zone
  * `ends_at`: timestamp with time zone
  * `is_active`: boolean (Default: `true`)

* **reviews**
  * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
  * `product_id`: uuid (Foreign Key -> `products.id`)
  * `user_id`: uuid (Foreign Key -> `profiles.id`)
  * `rating`: integer
  * `title`: text (Nullable)
  * `body`: text (Nullable)
  * `verified_purchase`: boolean (Default: `false`)
  * `created_at`: timestamp with time zone (Default: `now()`)
  * `updated_at`: timestamp with time zone (Default: `now()`)

* **transactions**
  * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
  * `order_id`: uuid (Foreign Key -> `orders.id`)
  * `payment_method`: payment_method enum
  * `amount_kes`: numeric
  * `status`: transaction_status enum (Default: `'pending'`)
  * `checkout_request_id`: text (Nullable)
  * `merchant_request_id`: text (Nullable)
  * `receipt_number`: text (Nullable)
  * `gateway_response`: jsonb (Nullable)
  * `created_at`: timestamp with time zone (Default: `now()`)
  * `updated_at`: timestamp with time zone (Default: `now()`)

### 1.2 Referential Topology Map

```mermaid
erDiagram
    profiles ||--o{ orders : "places"
    profiles ||--o{ reviews : "writes"
    brands ||--o{ products : "manufactures"
    products ||--o{ listings : "has variants"
    products ||--o{ product_categories : "belongs to"
    categories ||--o{ product_categories : "contains"
    categories ||--o{ categories : "parent category"
    delivery_zones ||--o{ orders : "defines shipping"
    orders ||--|{ order_items : "contains"
    orders ||--o{ transactions : "funded by"
    listings ||--o{ order_items : "referenced by"
    listings ||--o{ promotions : "applied to"
    listings ||--o{ import_metadata : "originates"
    products ||--o{ import_metadata : "originates"
```

---

## 2. Schema.org Normalization and Column Purge Plan

The architect welcomes breaking schema transformations. The primary goal is to map the current tables to the strict Schema.org standards: `ProductGroup` (representing abstract models), `Product` (representing variants), `Offer` (representing physical, sellable stock with specific prices and conditions), and `Person` (representing users/profiles).

### 2.1 The ProductGroup / Product / Offer Transition

The current catalog structure maps the abstract catalog (`products`) directly to physical, variant-specific inventory (`listings`). We will decouple this by separating the abstract catalog group from the specific sellable item templates (variants) and the individual storefront offers.

```
Old Catalog Model:
[products] (Group specs, description) ──> [listings] (SKU, color, storage, condition, price)

New Schema.org Catalog Model:
[product_groups] (Abstract Model, description, brand)
       │
       └──> [products] (Variant Template: color, storage, specs, slug)
                │
                └──> [offers] (Physical Unit: condition, price, quantity, images, status)
```

#### 2.1.1 `products` to `product_groups` and `products` Shift

1. **Table `product_groups` (Schema.org `ProductGroup`)**
   * This represents the base model. For example, "iPhone 13 Pro" or "MacBook Pro 16-inch M1".
   * **Attributes retained from legacy `products`**:
     * `id`: uuid (Primary Key)
     * `brand_id`: uuid (Foreign Key -> `brands.id`, ON DELETE RESTRICT)
     * `name`: text (e.g. "iPhone 13 Pro")
     * `slug`: text (Unique)
     * `description`: text (HTML/Markdown product description)
     * `image`: text (Primary catalog representative image)
     * `average_rating`: numeric (Aggregated review score)
     * `review_count`: integer (Aggregated count of reviews)
     * `is_active`: boolean
     * `fts`: tsvector (Lexical full-text search index)
     * `created_at`, `updated_at`

2. **Table `products` (Schema.org `Product` / Variant)**
   * This represents a distinct variant configuration template (combination of attributes). For example, "iPhone 13 Pro - 128GB - Graphite".
   * **Attributes migrated from legacy `listings`**:
     * `id`: uuid (Primary Key)
     * `product_group_id`: uuid (Foreign Key -> `product_groups.id`, ON DELETE CASCADE)
     * `name`: text (e.g. "iPhone 13 Pro (128GB, Graphite)")
     * `slug`: text (Unique, e.g. "iphone-13-pro-128gb-graphite")
     * `storage`: text (e.g., "128GB", "256GB")
     * `color`: text (e.g., "Graphite")
     * `color_hex`: text (Resolved from `color_dictionary`)
     * `is_active`: boolean (Default: `true`)
     * `created_at`, `updated_at`
   * **Rationale for migrating color and storage**: Color and storage are properties of the *product variant template*. Placing them on the `Offer` table was a normalization error; two identical pre-owned physical phones (both 128GB Graphite iPhone 13 Pros) are the same variant (`Product`), but represent two separate `Offer` instances (each with different conditions, landed costs, and battery health).

#### 2.1.2 `listings` to `offers` Shift

1. **Table `offers` (Schema.org `Offer`)**
   * This represents a physical unit or set of units available for sale at a specific price point and condition.
   * **Attributes shifted from legacy `listings`**:
     * `id`: uuid (Primary Key)
     * `sku`: text (Unique SKU generated for inventory and warehouse tracking)
     * `product_id`: uuid (Foreign Key -> `products.id` [Variant], ON DELETE RESTRICT)
     * `condition`: `condition_grade` enum (New value mappings outlined below)
     * `battery_health`: integer (Physical unit-specific health percentage)
     * `landed_cost`: numeric (Specific batch cost)
     * `retail_price`: numeric (Original base retail price)
     * `sale_price`: numeric (Active sale price)
     * `checkout_price`: numeric (Computed price)
     * `discount_pct`, `save_w_pedie_pct`, `is_sale`: integers/booleans (Trigger-computed)
     * `featured_deal`, `featured_override`: booleans (Deals management)
     * `gross_margin_pct`: numeric (Trigger-computed)
     * `images`: text[] (Actual photos of the specific pre-owned device)
     * `quantity`: integer (Stock count)
     * `status`: `offer_status` enum (Replacing `listing_status`)
     * `admin_notes`, `notes`, `includes`: text/arrays
     * `source`, `source_url`: text (Scraper lineage tracking)
     * `created_at`, `updated_at`
   * **Enum Standardizations**:
     * Rename `listing_status` to `offer_status` with values: `'draft'`, `'active'`, `'reserved'`, `'sold'`, `'returned'`, `'archived'`.
     * Rename `listing_type` to `offer_type` with values: `'standard'`, `'preorder'`, `'consignment'`.
     * Map `condition_grade` values to Schema.org standard item condition formats inside the application parser:
       * `new` -> `https://schema.org/NewCondition`
       * `premium` / `excellent` / `good` / `acceptable` -> `https://schema.org/RefurbishedCondition`
       * `for_parts` -> `https://schema.org/DamagedCondition`

### 2.2 Customer Normalization: `profiles` to `people` & `postal_addresses`

The legacy `profiles` table stores shipping and billing details as a generic `address` JSONB column. This violates normalization practices and makes sorting or filtering customers by location highly inefficient. We will split this into two normalized tables conforming to Schema.org `Person` and `PostalAddress`.

1. **Table `people` (Schema.org `Person` / Customer)**
   * Stores customer administrative credentials and attributes.
   * `id`: uuid (Primary Key, linked to `auth.users.id`)
   * `first_name`, `last_name`: text
   * `email`: text (Synced with auth.users)
   * `phone`: text (Synced with auth.users)
   * `avatar_url`, `identicon_url`, `banner_url`: text
   * `role`: `user_role` enum
   * `is_active`: boolean (Default: `true`)
   * `last_login_at`: timestamp with time zone
   * `created_at`, `updated_at`

2. **Table `postal_addresses` (Schema.org `PostalAddress`)**
   * A normalized relational table storing customer shipping, billing, and historic delivery addresses.
   * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
   * `person_id`: uuid (Foreign Key -> `people.id`, ON DELETE CASCADE, Nullable for guest checkouts)
   * `address_type`: text (Check constraint: `IN ('billing', 'shipping', 'other')`)
   * `street_address`: text (e.g., "Ngong Road, Greenhouse Mall, Suite 4")
   * `address_locality`: text (Suburb/Sub-county, e.g., "Kilimani")
   * `address_region`: text (County/City, e.g., "Nairobi")
   * `address_country`: text (Country code, e.g., "KE", Default: `"KE"`)
   * `postal_code`: text (Default: `"00100"`)
   * `is_default`: boolean (Default: `false`)
   * `created_at`, `updated_at`: timestamp with time zone (Default: `now()`)

### 2.3 Normalized Product Attribute System (EAV Replacement)

To avoid storing unstructured hardware properties in the `specs` JSONB blob, we adopt a relational attribute index system modeled after EverShop. This allows dynamic query generation for attributes like RAM, CPU, or network locks, enabling direct e-commerce faceted filtering.

1. **Table `attributes`**
   * Defines standard attributes.
   * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
   * `code`: text (Unique, e.g., `'ram'`, `'network_lock'`, `'storage_capacity'`)
   * `name`: text (Friendly name, e.g., `'RAM'`, `'Network Status'`)
   * `is_filterable`: boolean (Default: `true`)
   * `created_at`, `updated_at`: timestamp

2. **Table `attribute_options`**
   * Defines allowed values for select-based attributes.
   * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
   * `attribute_id`: uuid (Foreign Key -> `attributes.id` ON DELETE CASCADE)
   * `option_value`: text (e.g., `'8GB'`, `'16GB'`, `'Unlocked'`, `'Locked'`)
   * *Constraint*: Unique composite (`attribute_id`, `option_value`)

3. **Table `product_attribute_values`**
   * The EAV junction mapping specific attributes to product variants.
   * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
   * `product_id`: uuid (Foreign Key -> `products.id` [Variant] ON DELETE CASCADE)
   * `attribute_id`: uuid (Foreign Key -> `attributes.id` ON DELETE CASCADE)
   * `option_id`: uuid (Foreign Key -> `attribute_options.id` ON DELETE CASCADE, Nullable for text entry)
   * `text_value`: text (Nullable, for free-text attributes)
   * *Constraint*: Unique composite (`product_id`, `attribute_id`, `option_id`)

### 2.4 Database-Backed Cart Mechanics

To support guest shoppers, session state preservation across client page-loads, and server-side coupon/tax logic, checkout transient states are managed in the database instead of localized state.

1. **Table `carts`**
   * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
   * `sid`: text (Session ID identifier, indexed)
   * `person_id`: uuid (Foreign Key -> `people.id` ON DELETE SET NULL, Nullable)
   * `email`: text (Nullable)
   * `currency`: text (Default: `'KES'`)
   * `coupon_code`: text (Nullable)
   * `subtotal`: numeric (Default: `0`)
   * `discount_amount`: numeric (Default: `0`)
   * `grand_total`: numeric (Default: `0`)
   * `shipping_zone_id`: uuid (Foreign Key -> `delivery_zones.id` ON DELETE SET NULL)
   * `shipping_method`: text (Nullable)
   * `shipping_fee`: numeric (Default: `0`)
   * `shipping_address_id`: uuid (Foreign Key -> `cart_addresses.id` ON DELETE SET NULL)
   * `billing_address_id`: uuid (Foreign Key -> `cart_addresses.id` ON DELETE SET NULL)
   * `created_at`, `updated_at`: timestamp

2. **Table `cart_items`**
   * `id`: uuid (Primary key, Default: `gen_random_uuid()`)
   * `cart_id`: uuid (Foreign Key -> `carts.id` ON DELETE CASCADE)
   * `offer_id`: uuid (Foreign Key -> `offers.id` ON DELETE CASCADE)
   * `qty`: integer (Default: `1`)
   * `price`: numeric (Original checkout unit price)
   * `created_at`, `updated_at`: timestamp

3. **Table `cart_addresses`**
   * Stores dynamic shipping/billing entries created during checkout prior to finalization.
   * `id`: uuid (Primary Key)
   * `full_name`, `telephone`: text
   * `street_address`, `address_locality`, `address_region`, `postal_code`, `address_country`: text

### 2.5 Promotions to Coupons Upgrade

The legacy `promotions` table is tied to single SKU entries. We replace it with a comprehensive `coupons` table to allow coupon-based discounts applied to carts.

* **Table `coupons`**
  * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
  * `code`: text (Unique, e.g., `'WELCOME10'`)
  * `status`: boolean (Default: `true`)
  * `discount_type`: text (Check constraint: `IN ('fixed', 'percentage')`)
  * `discount_amount`: numeric
  * `free_shipping`: boolean (Default: `false`)
  * `used_count`: integer (Default: `0`)
  * `max_uses`: integer (Nullable)
  * `max_uses_per_customer`: integer (Nullable)
  * `starts_at`, `ends_at`: timestamp with time zone (Nullable)
  * `created_at`, `updated_at`: timestamp

* **Promotion Usage Trigger**:
  Upon inserting an order referencing a coupon, a trigger automatically increments the coupon usage counter:
  ```sql
  CREATE OR REPLACE FUNCTION public.trg_increment_coupon_usage()
  RETURNS TRIGGER AS $$
  BEGIN
    IF NEW.coupon_code IS NOT NULL THEN
      UPDATE public.coupons 
      SET used_count = used_count + 1 
      WHERE code = NEW.coupon_code;
    END IF;
    RETURN NEW;
  END;
  $$ LANGUAGE plpgsql;
  ```

### 2.6 Address Snapshotting for Order Integrity

To ensure customer profile updates do not break historical records, addresses are cloned at the moment of check-out:

* **Table `order_addresses`**
  * Clones the exact shipping/billing fields from `postal_addresses` or `cart_addresses` into a static order-linked record.
  * `id`: uuid (Primary Key, Default: `gen_random_uuid()`)
  * `order_id`: uuid (Foreign Key -> `orders.id` ON DELETE CASCADE)
  * `address_type`: text (e.g., `'shipping'`, `'billing'`)
  * `full_name`, `telephone`: text
  * `street_address`, `address_locality`, `address_region`, `postal_code`, `address_country`: text

### 2.7 Columns Flagged for Deletion or Omission

The following table lists columns that must be purged from active entities:

| Table | Column | Status | Alignment Action & Rationale |
| :--- | :--- | :--- | :--- |
| `listings` | `color` | **Purged** | Migrated to `products` (variant template level). |
| `listings` | `color_family` | **Purged** | Redundant. Handled by variant mapping and color categories. |
| `listings` | `color_hex` | **Purged** | Migrated to `products`. Stored at the variant template layer. |
| `listings` | `storage` | **Purged** | Migrated to `products` (variant template level). |
| `products` | `specs` | **Purged** | Deconstructed. Shifted to structured relational `product_attribute_values`. |
| `products` | `image` | **Purged** | Stored at the `products` variant template level and resolved dynamically. |
| `profiles` | `address` | **Purged** | Completely purged. Normalized into the `postal_addresses` table. |

---

## 3. Relational Optimization (Supabase Native)

To ensure the new schema leverages the native database capabilities of PostgreSQL, we define key foreign key constraints, junction structures, and pre-calculated views.

### 3.1 Foreign Key Constraint Strategy

We enforce referential integrity to prevent dangling pointers, especially during cascading deletions.

* **Product Variants**: `products.product_group_id` -> `product_groups.id`
  * Action: `ON DELETE CASCADE`. If an abstract model (ProductGroup) is deleted, all variant templates (`Product` records) are cascade-deleted.
* **Storefront Offers**: `offers.product_id` -> `products.id`
  * Action: `ON DELETE RESTRICT`. A variant configuration template cannot be deleted if active offers are referencing it.
* **Order History**: `order_items.offer_sku` -> `offers.sku`
  * Action: `ON DELETE SET NULL`. If an offer is deleted, the purchase record in `order_items` must remain intact. The database trigger must snapshot the offer data into `order_items.offer_snapshot` during creation, ensuring transactional records remain auditable.
* **Customer Addresses**: `postal_addresses.person_id` -> `people.id`
  * Action: `ON DELETE CASCADE`. Deleting a customer profile deletes their associated address book.

### 3.2 Normalized Junction Tables

* **Table `product_group_categories`** (Replacing `product_categories`):
  * Maps categories at the `ProductGroup` (parent model) level, avoiding duplicate associations for every single variant.
  * Columns:
    * `product_group_id`: uuid (Foreign Key -> `product_groups.id`, ON DELETE CASCADE)
    * `category_id`: uuid (Foreign Key -> `categories.id`, ON DELETE CASCADE)
    * `is_primary`: boolean (Default: `false`)
  * Primary Key: Composite (`product_group_id`, `category_id`)
  * Constraints: Ensure only one primary category exists per group.
    * `CREATE UNIQUE INDEX idx_product_groups_one_primary ON public.product_group_categories (product_group_id) WHERE (is_primary = true);`

* **Table `offer_tags`**:
  * Junction table to assign marketing tags (e.g. "trending", "clearance") to specific Offers.
  * Columns:
    * `offer_id`: uuid (Foreign Key -> `offers.id`, ON DELETE CASCADE)
    * `tag_name`: text (Indexed)
  * Primary Key: Composite (`offer_id`, `tag_name`)

### 3.3 Optimized Database Views

Instead of executing complex relational joins on the client, we implement three server-side views.

#### 3.3.1 Storefront Catalog View (`vw_storefront_offers`)
This view flattens active, buyable offers for the main storefront search and catalog pages:

```sql
CREATE OR REPLACE VIEW public.vw_storefront_offers AS
SELECT 
    o.id AS offer_id,
    o.sku AS offer_sku,
    o.condition AS item_condition,
    o.battery_health,
    o.checkout_price AS price,
    o.retail_price,
    o.sale_price,
    o.discount_pct,
    o.save_w_pedie_pct,
    o.is_sale,
    o.featured_deal,
    o.quantity AS inventory_level,
    COALESCE(o.images[1], p.image, pg.image) AS primary_image,
    o.images AS offer_images,
    p.id AS product_id,
    p.name AS variant_name,
    p.slug AS variant_slug,
    p.storage,
    p.color,
    p.color_hex,
    pg.id AS product_group_id,
    pg.name AS group_name,
    pg.slug AS group_slug,
    b.id AS brand_id,
    b.name AS brand_name,
    b.slug AS brand_slug,
    c.id AS primary_category_id,
    c.name AS primary_category_name,
    c.slug AS primary_category_slug
FROM public.offers o
JOIN public.products p ON o.product_id = p.id
JOIN public.product_groups pg ON p.product_group_id = pg.id
JOIN public.brands b ON pg.brand_id = b.id
LEFT JOIN public.product_group_categories pgc ON pgc.product_group_id = pg.id AND pgc.is_primary = true
LEFT JOIN public.categories c ON pgc.category_id = c.id
WHERE o.status = 'active'::offer_status 
  AND o.quantity > 0 
  AND p.is_active = true 
  AND pg.is_active = true 
  AND b.is_active = true;
```

#### 3.3.2 Admin Inventory Grid View (`vw_admin_inventory_grid`)
This view aggregates variant details and total available stock under each product group for administrative dashboards:

```sql
CREATE OR REPLACE VIEW public.vw_admin_inventory_grid AS
SELECT 
    pg.id AS product_group_id,
    pg.name AS group_name,
    pg.slug AS group_slug,
    b.name AS brand_name,
    COUNT(DISTINCT p.id) AS total_variants,
    COUNT(DISTINCT o.id) AS total_active_offers,
    COALESCE(SUM(o.quantity), 0) AS total_stock,
    MIN(o.checkout_price) AS min_price,
    MAX(o.checkout_price) AS max_price
FROM public.product_groups pg
JOIN public.brands b ON pg.brand_id = b.id
LEFT JOIN public.products p ON p.product_group_id = pg.id AND p.is_active = true
LEFT JOIN public.offers o ON o.product_id = p.id AND o.status = 'active'::offer_status
GROUP BY pg.id, pg.name, pg.slug, b.name;
```

---

## 4. Smart Database Capabilities (pgvector and Extensions)

We will integrate advanced Postgres modules to replace standard lexical search and enhance spatial routing.

### 4.1 `pgvector` Semantic Search Blueprint

Supabase has the `vector` extension enabled (`v0.8.0`). We will use it to power semantic search queries, allowing users to search using natural descriptions (e.g., "space gray laptop for coding with good screen") rather than exact keywords.

#### 4.1.1 Column Integration
* **Target Table**: `product_groups`
  * Add column: `embedding` with type `vector(1536)` (Optimized for OpenAI's `text-embedding-3-small` or standard HuggingFace models).
  * Column definition: `ALTER TABLE public.product_groups ADD COLUMN embedding vector(1536);`

#### 4.1.2 Index Selection (HNSW vs IVFFlat)
For vector matching in e-commerce:
* **HNSW (Hierarchical Navigable Small World)** is selected over `IVFFlat` because it has high recall accuracy and does not require a training/warmup phase when new product groups are inserted.
* **Distance Operator**: Cosine distance (`vector_cosine_ops`), as embeddings represent semantic similarity.
* **SQL Index Definition**:
  ```sql
  CREATE INDEX idx_product_groups_embedding_hnsw 
  ON public.product_groups 
  USING hnsw (embedding vector_cosine_ops);
  ```

#### 4.1.3 Search Matching Function (RPC)
Create a database function `match_products` that the Next.js API route can invoke to query similarity:

```sql
CREATE OR REPLACE FUNCTION public.match_product_groups (
  query_embedding vector(1536),
  match_threshold float,
  match_count int
)
RETURNS TABLE (
  id uuid,
  name text,
  slug text,
  description text,
  similarity float
)
LANGUAGE plpgsql STABLE
AS $$
BEGIN
  RETURN QUERY
  SELECT
    pg.id,
    pg.name,
    pg.slug,
    pg.description,
    1 - (pg.embedding <=> query_embedding) AS similarity
  FROM public.product_groups pg
  WHERE pg.is_active = true
    AND 1 - (pg.embedding <=> query_embedding) > match_threshold
  ORDER BY pg.embedding <=> query_embedding
  LIMIT match_count;
END;
$$;
```

### 4.2 Supporting Postgres Extensions

1. **`postgis` (Spatial Mapping and Delivery Calculations)**
   * *Domain Application*: Used to optimize `delivery_zones` and shipping calculations. Currently, delivery fees are mapped to text names. With `postgis`, we can represent delivery zones as exact 2D geographic polygons (e.g. `geography(Polygon, 4326)`) and calculate delivery fees dynamically based on the distance between the customer's coordinate location (`geography(Point, 4326)`) and the central warehouse.
2. **`pg_trgm` (Fuzzy Name Matching)**
   * *Domain Application*: Used to handle misspelled search requests (e.g., "samsumg" -> "Samsung", "ipone" -> "iPhone"). We can create GIST indexes on brand and product group names:
     * `CREATE INDEX idx_product_groups_name_trgm ON public.product_groups USING gist (name gist_trgm_ops);`
3. **`pg_cron` (Automated Promotion Cleanup)**
   * *Domain Application*: Supabase includes `pg_cron`. We can define a database-level cron job that runs hourly to set the status of promotions to inactive when `ends_at < now()`, reducing latency in our active promotional calculations.

---

## 5. Security and Performance Audit

To ensure the new Schema.org design remains secure and performs efficiently, we establish strict RLS boundaries and map missing table indexes.

### 5.1 Row-Level Security (RLS) Policy Blueprint

Row-Level Security is enabled across all tables. The database helper function `public.is_admin()` checks the active JWT app_metadata for the `'admin'` role to authorize immediate write operations.

#### 5.1.1 Table `product_groups`
* **Public Select Policy**
  ```sql
  CREATE POLICY product_groups_public_read ON public.product_groups
  FOR SELECT TO public USING (is_active = true);
  ```
* **Admin All Policy**
  ```sql
  CREATE POLICY product_groups_admin_all ON public.product_groups
  FOR ALL TO public USING (public.is_admin()) WITH CHECK (public.is_admin());
  ```

#### 5.1.2 Table `products` (Variants)
* **Public Select Policy**
  * Select is only allowed if the variant is active and the parent group is also active.
  ```sql
  CREATE POLICY products_public_read ON public.products
  FOR SELECT TO public 
  USING (
    is_active = true 
    AND EXISTS (
      SELECT 1 FROM public.product_groups pg 
      WHERE pg.id = products.product_group_id AND pg.is_active = true
    )
  );
  ```
* **Admin All Policy**
  ```sql
  CREATE POLICY products_admin_all ON public.products
  FOR ALL TO public USING (public.is_admin()) WITH CHECK (public.is_admin());
  ```

#### 5.1.3 Table `offers` (Replacing `listings`)
* **Public Select Policy**
  * Visible only if active, in-stock, and the parent variant and brand are active.
  ```sql
  CREATE POLICY offers_public_read ON public.offers
  FOR SELECT TO public
  USING (
    status = 'active'::offer_status 
    AND quantity > 0
    AND EXISTS (
      SELECT 1 FROM public.products p
      JOIN public.product_groups pg ON p.product_group_id = pg.id
      WHERE p.id = offers.product_id AND p.is_active = true AND pg.is_active = true
    )
  );
  ```
* **Admin All Policy**
  ```sql
  CREATE POLICY offers_admin_all ON public.offers
  FOR ALL TO public USING (public.is_admin()) WITH CHECK (public.is_admin());
  ```

#### 5.1.4 Table `postal_addresses` (Replacing JSONB Address Blob)
* **Owner Select/Insert/Update/Delete Policy**
  ```sql
  CREATE POLICY postal_addresses_owner_access ON public.postal_addresses
  FOR ALL TO authenticated 
  USING (auth.uid() = person_id) 
  WITH CHECK (auth.uid() = person_id);
  ```
* **Admin All Policy**
  ```sql
  CREATE POLICY postal_addresses_admin_all ON public.postal_addresses
  FOR ALL TO public USING (public.is_admin()) WITH CHECK (public.is_admin());
  ```

#### 5.1.5 Checkout Tables (`carts`, `cart_items`, `cart_addresses`)
* **Session Owner Access Policy**
  * Checkouts rely on the session identifier (`sid`).
  ```sql
  CREATE POLICY carts_session_access ON public.carts
  FOR ALL TO public 
  USING (sid = current_setting('request.headers', true)::jsonb->>'x-session-id' OR auth.uid() = person_id)
  WITH CHECK (sid = current_setting('request.headers', true)::jsonb->>'x-session-id' OR auth.uid() = person_id);
  ```

### 5.2 Missing Indexes Identification

Auditing foreign keys, filter predicates, and join variables reveals key missing index locations needed to support the Schema.org transitions:

1. **Foreign Key Indexes (Prevent join degradation)**
   * `CREATE INDEX idx_products_product_group_id ON public.products (product_group_id);`
   * `CREATE INDEX idx_offers_product_id ON public.offers (product_id);`
   * `CREATE INDEX idx_postal_addresses_person_id ON public.postal_addresses (person_id);`
   * `CREATE INDEX idx_product_group_categories_cat ON public.product_group_categories (category_id);`
   * `CREATE INDEX idx_reviews_product_group_id ON public.reviews (product_group_id);`
   * `CREATE INDEX idx_cart_items_cart_id ON public.cart_items (cart_id);`
   * `CREATE INDEX idx_cart_items_offer_id ON public.cart_items (offer_id);`
   * `CREATE INDEX idx_order_addresses_order_id ON public.order_addresses (order_id);`
   * `CREATE INDEX idx_product_attribute_values_prod ON public.product_attribute_values (product_id);`

2. **Status and Filter Composite Indexes (Optimize storefront grid routing)**
   * `CREATE INDEX idx_offers_active_filter ON public.offers (status, quantity) WHERE (status = 'active'::offer_status AND quantity > 0);`
   * `CREATE INDEX idx_postal_addresses_default ON public.postal_addresses (person_id) WHERE (is_default = true);`
   * `CREATE INDEX idx_orders_user_status ON public.orders (user_id, status);`
   * `CREATE INDEX idx_offers_checkout_price ON public.offers (checkout_price) WHERE (status = 'active'::offer_status);`
   * `CREATE INDEX idx_carts_sid ON public.carts (sid);`
