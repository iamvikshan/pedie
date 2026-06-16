IMPORTANT NOTE TO AGENTS: consider this document OUTDATED and INACCURATE. Always refer to the live Supabase schema and triggers for the most current database structure and logic. This file is a static snapshot and may not reflect recent changes or optimizations. Update it IMMEDIATELY after querying the LIVE DATABASE, and indicate the last sync timestamp at the top.

# Pedie Database Reference

> **Last synced from live Supabase:** 2026-06-16T06:30:00Z (UTC)

The complete schema reference for [pedie.tech](https://pedie.tech) -- a refurbished electronics e-commerce store targeting Kenya.

**Administration:** Custom Bun/Next.js Admin Dashboard (Domain-Driven API) + generalized Google Sheets data import pipeline
**Auth:** Supabase Auth (email+password, Google OAuth, username lookup)
**Payments:** Decoupled M-Pesa Daraja & PayPal integrations via a dedicated `transactions` ledger

---

## 1. Glossary

| Term              | Definition                                                                                    | Example                                                   |
| ----------------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| **Product**       | The CONCEPT of an item. A name, brand, description, specs (JSONB), and single hero image.     | "iPhone 15 Pro"                                           |
| **Listing**       | A SPECIFIC buyable unit. Has its own Nano-SKU, price, condition, color, and photo gallery.    | "This iPhone 15 Pro, 128GB, Black, Excellent, KES 85,000" |
| **Nano-SKU**      | URL-safe 8-character auto-generated unique identifier for a listing.                          | `sku-7x9p2m4a`                                            |
| **ProductFamily** | Runtime aggregation: one product + all its active listings. Used to group variants on the UI. | iPhone 15 Pro with 12 listings                            |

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

## 3. Enums

```sql
CREATE TYPE condition_grade AS ENUM (
  'new', 'premium', 'excellent', 'good', 'acceptable', 'for_parts'
);

CREATE TYPE listing_status AS ENUM (
  'draft', 'active', 'reserved', 'sold', 'returned', 'archived'
);

CREATE TYPE listing_type AS ENUM (
  'standard', 'preorder', 'affiliate', 'referral'
);

CREATE TYPE order_status AS ENUM (
  'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'
);

CREATE TYPE transaction_status AS ENUM ('pending', 'completed', 'failed');

CREATE TYPE payment_method AS ENUM ('mpesa', 'paypal');

CREATE TYPE promotion_type AS ENUM (
  'flash_sale', 'deal', 'clearance', 'featured', 'seasonal'
);

CREATE TYPE user_role AS ENUM ('customer', 'admin', 'editor', 'support');
```

---

## 4. Tables

### 4.1 Catalog Domain

#### `color_dictionary`

Self-learning PIM lookup table. Maps marketing color names to UI styling hex codes. Populated automatically via the `resolve_listing_color_fn` trigger's "Teaching Mode".

| Column     | Type | Nullable | Default | Constraints | Description                              |
| ---------- | ---- | -------- | ------- | ----------- | ---------------------------------------- |
| `name_key` | text | NO       |         | **PK**      | Lowercase marketing name ("space black") |
| `hex_code` | text | NO       |         | NOT NULL    | UI display color ("#403e3d")             |

**RLS:** Enabled | **Rows:** 39 | **Size:** 32 kB

---

#### `brands`

Normalized brand registry. All products FK here. `is_active` is cascade-computed: a brand is active if it has at least one active product.

| Column       | Type        | Nullable | Default             | Constraints | Description                       |
| ------------ | ----------- | -------- | ------------------- | ----------- | --------------------------------- |
| `id`         | uuid        | NO       | `gen_random_uuid()` | **PK**      | Unique identifier                 |
| `name`       | text        | NO       |                     | NOT NULL    | Display name ("Apple", "Samsung") |
| `slug`       | text        | NO       |                     | UNIQUE      | URL-safe ("apple", "samsung")     |
| `logo`       | text        | YES      |                     |             | Brand logo image URL              |
| `website`    | text        | YES      |                     |             | Official brand website            |
| `is_active`  | boolean     | NO       | `true`              | NOT NULL    | Cascade-computed kill switch      |
| `sort_order` | integer     | NO       | `0`                 | NOT NULL    | Display ordering                  |
| `created_at` | timestamptz | NO       | `now()`             | NOT NULL    | Creation timestamp                |
| `updated_at` | timestamptz | NO       | `now()`             | NOT NULL    | Update timestamp                  |

**RLS:** Enabled | **Rows:** 20 | **Size:** 88 kB
**Indexes:** `brands_pkey` (btree on `id`), `brands_slug_key` (unique btree on `slug`)
**Triggers:** `set_brands_updated_at` (BEFORE UPDATE), `trg_brand_fts_refresh` (AFTER UPDATE)

---

#### `categories`

Single-parent adjacency-list tree. Each category has exactly one parent (or null for root). `is_active` is cascade-computed based on whether it has active products or active subcategories.

| Column        | Type        | Nullable | Default             | Constraints         | Description                    |
| ------------- | ----------- | -------- | ------------------- | ------------------- | ------------------------------ |
| `id`          | uuid        | NO       | `gen_random_uuid()` | **PK**              | Unique identifier              |
| `name`        | text        | NO       |                     | NOT NULL            | Display name ("Smartphones")   |
| `slug`        | text        | NO       |                     | UNIQUE              | URL-safe ("smartphones")       |
| `description` | text        | YES      |                     |                     | Category description           |
| `image`       | text        | YES      |                     |                     | Category image URL             |
| `parent_id`   | uuid        | YES      |                     | FK -> categories.id | null = root category           |
| `is_active`   | boolean     | NO       | `true`              | NOT NULL            | Cascade-computed               |
| `sort_order`  | integer     | NO       | `0`                 | NOT NULL            | Display ordering within parent |
| `created_at`  | timestamptz | YES      | `now()`             |                     | Creation timestamp             |
| `updated_at`  | timestamptz | YES      | `now()`             |                     | Update timestamp               |

**RLS:** Enabled | **Rows:** 46 | **Size:** 120 kB
**Indexes:** `categories_pkey`, `categories_slug_key` (unique), `idx_categories_parent` (btree on `parent_id`)
**Triggers:** `set_categories_updated_at` (BEFORE UPDATE), `trg_categories_active_change` (AFTER INSERT/UPDATE/DELETE)

---

#### `products`

The conceptual model. Stores aggregated ratings, metadata specifications, and the hero image. FTS vector auto-maintained by trigger.

| Column           | Type        | Nullable | Default             | Constraints     | Description                           |
| ---------------- | ----------- | -------- | ------------------- | --------------- | ------------------------------------- |
| `id`             | uuid        | NO       | `gen_random_uuid()` | **PK**          | Unique identifier                     |
| `brand_id`       | uuid        | NO       |                     | FK -> brands.id | Normalized brand reference            |
| `name`           | text        | NO       |                     | NOT NULL        | Model name ("Galaxy S24 Ultra")       |
| `slug`           | text        | NO       |                     | UNIQUE          | URL-safe ("samsung-galaxy-s24-ultra") |
| `description`    | text        | YES      |                     |                 | Marketing description                 |
| `specs`          | jsonb       | YES      | `'{}'`              |                 | Technical specifications and features |
| `is_active`      | boolean     | NO       | `true`              | NOT NULL        | Cascade-computed from listings        |
| `fts`            | tsvector    | YES      |                     |                 | Full-text search vector               |
| `created_at`     | timestamptz | YES      | `now()`             |                 | Creation timestamp                    |
| `updated_at`     | timestamptz | YES      | `now()`             |                 | Update timestamp                      |
| `image`          | text        | YES      |                     |                 | Single hero string URL for UI grids   |
| `average_rating` | numeric     | YES      | `0`                 |                 | Trigger-aggregated from reviews       |
| `review_count`   | integer     | YES      | `0`                 |                 | Trigger-aggregated from reviews       |

**RLS:** Enabled | **Rows:** 54 | **Size:** 328 kB
**Indexes:** `products_pkey`, `products_slug_key` (unique), `products_brand_id_name_key` (unique on `brand_id, name`), `idx_products_fts` (GIN on `fts`)
**Triggers:** `set_products_updated_at` (BEFORE UPDATE), `trg_product_fts` (BEFORE INSERT/UPDATE), `trg_products_active_change` (AFTER INSERT/UPDATE/DELETE)

---

#### `product_categories`

Many-to-many junction between `products` and `categories` with a primary-category constraint.

| Column        | Type    | Nullable | Default | Constraints                 | Description           |
| ------------- | ------- | -------- | ------- | --------------------------- | --------------------- |
| `product_id`  | uuid    | NO       |         | **PK**, FK -> products.id   | Product reference     |
| `category_id` | uuid    | NO       |         | **PK**, FK -> categories.id | Category reference    |
| `is_primary`  | boolean | NO       | `false` | NOT NULL                    | Primary category flag |

**RLS:** Enabled | **Rows:** 54 | **Size:** 56 kB
**Indexes:** `product_categories_pkey` (composite on `product_id, category_id`), `idx_product_categories_category` (btree on `category_id`), `idx_product_categories_one_primary` (unique partial on `product_id` WHERE `is_primary = true`)
**Triggers:** `trg_product_categories_active_change` (AFTER INSERT/UPDATE/DELETE)

---

#### `listings`

A specific buyable unit. Contains individual variant pricing, condition, and gallery. Features multiple trigger-computed columns for pricing math.

| Column                | Type            | Nullable | Default             | Constraints              | Description                                 |
| --------------------- | --------------- | -------- | ------------------- | ------------------------ | ------------------------------------------- |
| `id`                  | uuid            | NO       | `gen_random_uuid()` | **PK**                   | Internal ID                                 |
| `sku`                 | text            | NO       |                     | UNIQUE                   | Auto-generated Nano-SKU (`sku-xxxxxxxx`)    |
| `product_id`          | uuid            | NO       |                     | FK -> products.id        | Parent product                              |
| `condition`           | condition_grade | NO       | `'good'`            | NOT NULL                 | Item condition                              |
| `color`               | text            | YES      |                     |                          | Manufacturer color ("Phantom Black")        |
| `color_family`        | text            | YES      |                     |                          | Filter-friendly UI color ("Black")          |
| `storage`             | text            | YES      |                     |                          | Storage capacity ("128GB", "1TB")           |
| `ram`                 | text            | YES      |                     |                          | RAM ("8GB", "16GB")                         |
| `battery_health`      | integer         | YES      |                     | CHECK 0-100              | Battery percentage                          |
| `cost_kes`            | numeric         | YES      |                     |                          | Acquisition cost (internal)                 |
| `local_price_kes`     | numeric         | YES      |                     |                          | Brand-new retail price locally              |
| `price_kes`           | numeric         | NO       |                     | NOT NULL                 | Standard refurbished price                  |
| `sale_price_kes`      | numeric         | YES      |                     |                          | Promotional sale price override             |
| `images`              | text[]          | YES      | `'{}'`              |                          | Listing-specific photo gallery              |
| `quantity`            | integer         | NO       | `1`                 | NOT NULL                 | Stock count (usually 1 for refurbished)     |
| `listing_type`        | listing_type    | NO       | `'standard'`        | NOT NULL                 | How this item is sold                       |
| `status`              | listing_status  | NO       | `'draft'`           | NOT NULL                 | Availability state                          |
| `admin_notes`         | text            | YES      |                     |                          | Internal administrative notes               |
| `notes`               | text[]          | YES      | `'{}'`              |                          | User-facing notes ("Minor scratch")         |
| `includes`            | text[]          | YES      | `'{}'`              |                          | Included accessories ("Charger")            |
| `source`              | text            | YES      |                     |                          | Sourcing platform (SWP, REB, etc.)          |
| `source_url`          | text            | YES      |                     |                          | Original listing URL                        |
| `created_at`          | timestamptz     | YES      | `now()`             |                          | Creation timestamp                          |
| `updated_at`          | timestamptz     | YES      | `now()`             |                          | Update timestamp                            |
| `effective_price_kes` | numeric         | NO       |                     | NOT NULL, **COMPUTED**   | The actual checkout price                   |
| `discount_pct`        | integer         | NO       | `0`                 | NOT NULL, **COMPUTED**   | Discount % against `price_kes`              |
| `save_w_pedie_pct`    | integer         | NO       | `0`                 | NOT NULL, **COMPUTED**   | Market savings vs `local_price_kes`         |
| `is_sale`             | boolean         | NO       | `false`             | NOT NULL, **COMPUTED**   | true if `sale_price_kes` is set             |
| `featured_deal`       | boolean         | NO       | `false`             | NOT NULL, **COMPUTED**   | true if `discount_pct >= 5` or overridden   |
| `featured_override`   | boolean         | YES      |                     |                          | Admin manual switch for "Flash Sale" badge  |
| `color_hex`           | text            | YES      |                     | **COMPUTED** via trigger | UI styling hex code from `color_dictionary` |

**RLS:** Enabled | **Rows:** 74 | **Size:** 264 kB
**Indexes:**

- `listings_pkey` (btree on `id`)
- `listings_sku_key` (unique btree on `sku`)
- `idx_listings_product_id` (btree on `product_id`)
- `idx_listings_status` (partial btree on `status` WHERE `status = 'active'`)
- `idx_listings_effective_price` (btree on `effective_price_kes`)
- `idx_listings_filters` (composite btree on `color_family, storage, condition`)

**Triggers:**

- `trg_generate_sku` (BEFORE INSERT) -- auto-generates Nano-SKU
- `resolve_listing_color_trigger` (BEFORE INSERT/UPDATE) -- resolves color hex
- `trg_compute_listing_pricing` (BEFORE INSERT/UPDATE) -- computes pricing fields
- `set_listings_updated_at` (BEFORE UPDATE) -- auto-sets `updated_at`
- `trg_listings_active_change` (AFTER INSERT/UPDATE/DELETE) -- cascades to product `is_active`

---

### 4.2 Sales & Commerce Domain

#### `promotions`

Time-bound campaigns that apply automated overrides over a date range. Non-expiring daily deals rely on `discount_pct` on the `listings` table instead.

| Column                | Type        | Nullable | Default             | Constraints        | Description                        |
| --------------------- | ----------- | -------- | ------------------- | ------------------ | ---------------------------------- |
| `id`                  | uuid        | NO       | `gen_random_uuid()` | **PK**             | Unique identifier                  |
| `name`                | text        | NO       |                     | NOT NULL           | Display name ("Black Friday 2026") |
| `listing_sku`         | text        | YES      |                     | FK -> listings.sku | Target specific listing via SKU    |
| `discount_amount_kes` | numeric     | YES      |                     | CHECK >= 0         | Fixed amount discount              |
| `starts_at`           | timestamptz | NO       |                     | NOT NULL           | Promotion start                    |
| `ends_at`             | timestamptz | NO       |                     | NOT NULL           | Promotion end                      |
| `is_active`           | boolean     | NO       | `true`              | NOT NULL           | Manual kill switch                 |

**RLS:** Enabled | **Rows:** 0 | **Size:** 16 kB

---

#### `delivery_zones`

Standardized logistics pricing by geographic zone.

| Column           | Type    | Nullable | Default             | Constraints | Description              |
| ---------------- | ------- | -------- | ------------------- | ----------- | ------------------------ |
| `id`             | uuid    | NO       | `gen_random_uuid()` | **PK**      | Unique identifier        |
| `name`           | text    | NO       |                     | NOT NULL    | Zone name ("Nairobi")    |
| `fee_kes`        | numeric | NO       |                     | NOT NULL    | Delivery fee in KES      |
| `estimated_days` | text    | YES      |                     |             | Estimated delivery range |
| `is_active`      | boolean | NO       | `true`              | NOT NULL    | Availability switch      |

**RLS:** Enabled | **Rows:** 0 | **Size:** 16 kB

---

#### `orders`

Customer orders. References a delivery zone for shipping and stores an immutable snapshot of the shipping address as JSONB.

| Column               | Type           | Nullable | Default             | Constraints             | Description                   |
| -------------------- | -------------- | -------- | ------------------- | ----------------------- | ----------------------------- |
| `id`                 | uuid           | NO       | `gen_random_uuid()` | **PK**                  | Unique identifier             |
| `user_id`            | uuid           | NO       |                     | FK -> profiles.id       | Customer who placed the order |
| `status`             | order_status   | NO       | `'pending'`         | NOT NULL                | Order lifecycle state         |
| `payment_method`     | payment_method | YES      |                     |                         | Selected payment method       |
| `shipping_zone_id`   | uuid           | YES      |                     | FK -> delivery_zones.id | Delivery zone for shipping    |
| `subtotal_kes`       | numeric        | NO       |                     | NOT NULL                | Sum of line items             |
| `shipping_fee_kes`   | numeric        | YES      | `0`                 |                         | Delivery fee                  |
| `total_kes`          | numeric        | NO       |                     | NOT NULL                | Final total (subtotal + ship) |
| `deposit_amount_kes` | numeric        | YES      | `0`                 |                         | Deposit paid (preorders)      |
| `balance_due_kes`    | numeric        | YES      | `0`                 |                         | Remaining balance             |
| `shipping_address`   | jsonb          | NO       |                     | NOT NULL                | Immutable address snapshot    |
| `tracking_info`      | jsonb          | YES      |                     |                         | Courier tracking data         |
| `notes`              | text           | YES      |                     |                         | Customer notes                |
| `created_at`         | timestamptz    | YES      | `now()`             |                         | Order creation timestamp      |
| `updated_at`         | timestamptz    | YES      | `now()`             |                         | Status update timestamp       |

**RLS:** Enabled | **Rows:** 0 | **Size:** 16 kB
**Triggers:** `set_orders_updated_at` (BEFORE UPDATE)

---

#### `order_items`

Immutable line-item snapshots. Captures product name, variant summary, and pricing at checkout time so historical orders remain accurate even if listings change.

| Column            | Type        | Nullable | Default             | Constraints        | Description            |
| ----------------- | ----------- | -------- | ------------------- | ------------------ | ---------------------- |
| `id`              | uuid        | NO       | `gen_random_uuid()` | **PK**             | Unique identifier      |
| `order_id`        | uuid        | NO       |                     | FK -> orders.id    | Parent order           |
| `listing_sku`     | text        | YES      |                     | FK -> listings.sku | Source listing         |
| `product_name`    | text        | NO       |                     | NOT NULL           | Frozen product name    |
| `variant_summary` | text        | YES      |                     |                    | Frozen variant details |
| `quantity`        | integer     | NO       | `1`                 | NOT NULL           | Number of units        |
| `unit_price_kes`  | numeric     | NO       |                     | NOT NULL           | Frozen unit price      |
| `deposit_kes`     | numeric     | NO       | `0`                 | NOT NULL           | Deposit for this item  |
| `created_at`      | timestamptz | YES      | `now()`             |                    | Snapshot timestamp     |

**RLS:** Enabled | **Rows:** 0 | **Size:** 16 kB

---

#### `transactions`

Decoupled payment ledger. Handles asynchronous payment gateway webhook lifecycles (M-Pesa STK push callbacks, PayPal captures) without locking the `orders` table.

| Column                | Type               | Nullable | Default             | Constraints     | Description                      |
| --------------------- | ------------------ | -------- | ------------------- | --------------- | -------------------------------- |
| `id`                  | uuid               | NO       | `gen_random_uuid()` | **PK**          | Unique transaction identifier    |
| `order_id`            | uuid               | NO       |                     | FK -> orders.id | Target order                     |
| `payment_method`      | payment_method     | NO       |                     | NOT NULL        | 'mpesa' or 'paypal'              |
| `amount_kes`          | numeric            | NO       |                     | NOT NULL        | Paid amount                      |
| `status`              | transaction_status | NO       | `'pending'`         | NOT NULL        | 'pending', 'completed', 'failed' |
| `checkout_request_id` | text               | YES      |                     |                 | MPesa STK Push CheckoutRequestID |
| `merchant_request_id` | text               | YES      |                     |                 | MPesa STK Push MerchantRequestID |
| `receipt_number`      | text               | YES      |                     |                 | Gateway confirmation ID          |
| `gateway_response`    | jsonb              | YES      |                     |                 | Raw gateway JSON payload log     |
| `created_at`          | timestamptz        | YES      | `now()`             |                 | Transaction timestamp            |
| `updated_at`          | timestamptz        | YES      | `now()`             |                 | Status update timestamp          |

**RLS:** Enabled | **Rows:** 0 | **Size:** 16 kB
**Triggers:** `set_transactions_updated_at` (BEFORE UPDATE)

---

### 4.3 User Domain

#### `profiles`

Extends `auth.users` with app-specific data. Created automatically via the `handle_new_user` trigger on `auth.users`.

| Column          | Type        | Nullable | Default      | Constraints                 | Description                |
| --------------- | ----------- | -------- | ------------ | --------------------------- | -------------------------- |
| `id`            | uuid        | NO       |              | **PK**, FK -> auth.users.id | Maps to auth user          |
| `first_name`    | text        | YES      |              |                             | First name                 |
| `last_name`     | text        | YES      |              |                             | Last name                  |
| `avatar_url`    | text        | YES      |              |                             | Customer photo             |
| `phone`         | text        | YES      |              |                             | Contact number             |
| `address`       | jsonb       | YES      |              |                             | Default shipping addresses |
| `role`          | user_role   | NO       | `'customer'` | NOT NULL                    | Role assignment            |
| `is_active`     | boolean     | NO       | `true`       | NOT NULL                    | Status switch              |
| `last_login_at` | timestamptz | YES      |              |                             | Login tracker              |
| `created_at`    | timestamptz | YES      | `now()`      |                             | Registration timestamp     |
| `updated_at`    | timestamptz | YES      | `now()`      |                             | Profile update timestamp   |

**RLS:** Enabled | **Rows:** 3 | **Size:** 32 kB
**Triggers:**

- `check_role_immutability` (BEFORE UPDATE) -- prevents non-admin role changes
- `set_profiles_updated_at` (BEFORE UPDATE) -- auto-sets `updated_at`
- `trg_sync_profile_role` (AFTER INSERT/UPDATE) -- syncs role to `auth.users.raw_app_meta_data`

---

#### `reviews`

User reviews and star ratings. Trigger-aggregated into `products.average_rating` and `products.review_count`.

| Column              | Type        | Nullable | Default             | Constraints       | Description                |
| ------------------- | ----------- | -------- | ------------------- | ----------------- | -------------------------- |
| `id`                | uuid        | NO       | `gen_random_uuid()` | **PK**            | Unique identifier          |
| `product_id`        | uuid        | NO       |                     | FK -> products.id | Target product             |
| `user_id`           | uuid        | NO       |                     | FK -> profiles.id | Review author              |
| `rating`            | integer     | NO       |                     | NOT NULL          | Star rating (1 to 5)       |
| `title`             | text        | YES      |                     |                   | Review summary             |
| `body`              | text        | YES      |                     |                   | Detailed feedback          |
| `verified_purchase` | boolean     | YES      | `false`             |                   | Verified via order history |
| `created_at`        | timestamptz | YES      | `now()`             |                   | Review timestamp           |
| `updated_at`        | timestamptz | YES      | `now()`             |                   | Update timestamp           |

**RLS:** Enabled | **Rows:** 0 | **Size:** 16 kB
**Triggers:** `set_reviews_updated_at` (BEFORE UPDATE), `trg_update_review_stats` (AFTER INSERT/UPDATE/DELETE)

---

#### `newsletter_subscribers`

Email marketing opt-in tracking.

| Column       | Type        | Nullable | Default             | Constraints | Description                 |
| ------------ | ----------- | -------- | ------------------- | ----------- | --------------------------- |
| `id`         | uuid        | NO       | `gen_random_uuid()` | **PK**      | Unique identifier           |
| `email`      | text        | NO       |                     | UNIQUE      | Subscriber email            |
| `status`     | text        | NO       | `'subscribed'`      | NOT NULL    | 'subscribed'/'unsubscribed' |
| `created_at` | timestamptz | NO       | `now()`             | NOT NULL    | Subscription timestamp      |
| `updated_at` | timestamptz | NO       | `now()`             | NOT NULL    | Status change timestamp     |

**RLS:** Enabled | **Rows:** 0 | **Size:** 24 kB

---

### 4.4 System Domain

#### `admin_log`

Audit trail for administrative tasks, sync execution, and manual overrides. Google Sheets sync runs log results (`rows_synced`, `errors`) into the `details` JSONB column.

| Column         | Type        | Nullable | Default             | Constraints | Description                      |
| -------------- | ----------- | -------- | ------------------- | ----------- | -------------------------------- |
| `id`           | uuid        | NO       | `gen_random_uuid()` | **PK**      | Unique identifier                |
| `triggered_by` | text        | NO       | `'system'`          | NOT NULL    | Who initiated ("system"/"admin") |
| `status`       | text        | NO       | `'completed'`       | NOT NULL    | Execution status                 |
| `action`       | text        | NO       |                     | NOT NULL    | Action performed                 |
| `entity_type`  | text        | NO       |                     | NOT NULL    | Target entity type               |
| `entity_id`    | text        | YES      |                     |             | Target entity identifier         |
| `details`      | jsonb       | YES      |                     |             | Structured result data           |
| `errors`       | jsonb       | YES      |                     |             | Error details if any             |
| `created_at`   | timestamptz | YES      | `now()`             |             | Log timestamp                    |

**RLS:** Enabled | **Rows:** 0 | **Size:** 16 kB

---

#### `import_metadata`

Tracks sheet/scraper imports. Logs original source URLs, identifiers, and raw JSON row data for provenance and deduplication.

| Column        | Type        | Nullable | Default             | Constraints        | Description              |
| ------------- | ----------- | -------- | ------------------- | ------------------ | ------------------------ |
| `id`          | uuid        | NO       | `gen_random_uuid()` | **PK**             | Unique identifier        |
| `listing_sku` | text        | YES      |                     | FK -> listings.sku | Associated listing       |
| `product_id`  | uuid        | YES      |                     | FK -> products.id  | Associated product       |
| `source`      | text        | NO       |                     | NOT NULL           | Source system identifier |
| `source_id`   | text        | YES      |                     |                    | External record ID       |
| `raw_data`    | jsonb       | YES      |                     |                    | Raw imported row data    |
| `created_at`  | timestamptz | YES      | `now()`             |                    | Import timestamp         |

**RLS:** Enabled | **Rows:** 48 | **Size:** 32 kB

---

## 5. Database Functions

### 5.1 Trigger Functions

| Function                                    | Fired On             | Timing                     | Purpose                                                                                              |
| ------------------------------------------- | -------------------- | -------------------------- | ---------------------------------------------------------------------------------------------------- |
| `update_updated_at()`                       | Multiple tables      | BEFORE UPDATE              | Auto-sets `updated_at = now()` on every update                                                       |
| `handle_new_user()`                         | `auth.users`         | AFTER INSERT               | Creates a `profiles` record, parsing `first_name`/`last_name` from OAuth metadata (SECURITY DEFINER) |
| `enforce_role_immutability()`               | `profiles`           | BEFORE UPDATE              | Prevents non-admin/non-service_role from changing `role` (SECURITY DEFINER)                          |
| `sync_profile_role_to_user()`               | `profiles`           | AFTER INSERT/UPDATE        | Syncs `role` to `auth.users.raw_app_meta_data` (SECURITY DEFINER)                                    |
| `trg_generate_sku_fn()`                     | `listings`           | BEFORE INSERT              | Auto-generates a unique Nano-SKU (`sku-xxxxxxxx`) if none provided                                   |
| `resolve_listing_color_fn()`                | `listings`           | BEFORE INSERT/UPDATE       | Resolves color hex values using `color_dictionary` (Cruising/Teaching/Override modes)                |
| `compute_listing_pricing_fn()`              | `listings`           | BEFORE INSERT/UPDATE       | Computes `effective_price_kes`, `discount_pct`, `save_w_pedie_pct`, `is_sale`, `featured_deal`       |
| `update_product_fts()`                      | `products`           | BEFORE INSERT/UPDATE       | Rebuilds `fts` tsvector from brand name + product name + description                                 |
| `update_brand_fts_cascade()`                | `brands`             | AFTER UPDATE               | Touches `products.updated_at` to cascade FTS refresh when brand name changes                         |
| `update_product_review_stats()`             | `reviews`            | AFTER INSERT/UPDATE/DELETE | Re-computes `average_rating` and `review_count` on the parent product                                |
| `trg_listings_active_change_fn()`           | `listings`           | AFTER INSERT/UPDATE/DELETE | Cascades to `update_product_active_status()`                                                         |
| `trg_products_active_change_fn()`           | `products`           | AFTER INSERT/UPDATE/DELETE | Cascades to `update_brand_active_status()` and `update_category_active_status()`                     |
| `trg_product_categories_active_change_fn()` | `product_categories` | AFTER INSERT/UPDATE/DELETE | Cascades to `update_category_active_status()`                                                        |
| `trg_category_active_cascade_fn()`          | `categories`         | AFTER INSERT/UPDATE/DELETE | Cascades parent category active status                                                               |

### 5.2 Color Resolution Modes

The `resolve_listing_color_fn()` trigger supports three ingestion modes controlled by delimiter syntax in the `color` field:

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

### 5.3 Standalone Functions

| Function                                | Returns    | Purpose                                                                                  |
| --------------------------------------- | ---------- | ---------------------------------------------------------------------------------------- |
| `is_admin()`                            | boolean    | Returns true if `auth.uid()` has role `'admin'` in `profiles` (SECURITY DEFINER, STABLE) |
| `generate_short_sku()`                  | text       | Generates an 8-char alphanumeric SKU prefixed with `sku-`                                |
| `crawled_utc_date(ts)`                  | date       | Converts timestamptz to UTC date (IMMUTABLE)                                             |
| `escape_search_term(term)`              | text       | Escapes `\`, `%`, `_` for safe ILIKE queries (IMMUTABLE)                                 |
| `get_category_descendants(root_id)`     | SETOF uuid | Recursive CTE returning all descendant category UUIDs (STABLE)                           |
| `update_product_active_status(p_id)`    | void       | Sets `products.is_active` based on whether any listing is active with quantity > 0       |
| `update_brand_active_status(b_id)`      | void       | Sets `brands.is_active` based on whether any product is active                           |
| `update_category_active_status(cat_id)` | void       | Sets `categories.is_active` based on active products or active subcategories             |
| `append_listing_image(p_sku, p_url)`    | void       | Appends a URL to a listing's `images` array (SECURITY DEFINER)                           |

### 5.4 RPC Functions

#### `get_filtered_listings_json(...)`

Server-side paginated catalog query. Resolves all filters in a single round-trip and returns JSONB with nested product and brand data.

**Parameters:**

| Parameter             | Type    | Default   | Description                                     |
| --------------------- | ------- | --------- | ----------------------------------------------- |
| `p_category_slug`     | text    | NULL      | Root category slug to filter by                 |
| `p_filter_categories` | text[]  | NULL      | Subcategory slugs                               |
| `p_filter_brands`     | text[]  | NULL      | Brand slugs                                     |
| `p_filter_conditions` | text[]  | NULL      | Condition grade values                          |
| `p_filter_storages`   | text[]  | NULL      | Storage capacity values                         |
| `p_filter_colors`     | text[]  | NULL      | Color family values                             |
| `p_price_min`         | numeric | NULL      | Minimum effective price                         |
| `p_price_max`         | numeric | NULL      | Maximum effective price                         |
| `p_sort`              | text    | 'default' | Sort order: default/newest/price-asc/price-desc |
| `p_limit`             | integer | 12        | Page size (clamped 1-100)                       |
| `p_offset`            | integer | 0         | Pagination offset                               |

**Returns:** `jsonb` with shape `{ listings: [...], total: number }`

**Internal flow:**

1. Resolves category tree via recursive CTE (`target_categories`, `filter_categories`)
2. Joins `listings` -> `products` -> `brands` with all filters applied
3. Counts total matching rows
4. Paginates and sorts
5. Builds nested JSONB with product + brand objects embedded per listing

---

#### `search_catalog(search_term, p_limit, p_offset)`

Unified search across brands, categories, products, and listings. Admin users see inactive entities. SECURITY DEFINER.

**Returns:** TABLE(`entity_id`, `entity_type`, `title`, `subtitle`, `image_path`, `total_count`)

**Search strategy:**

- **Brands:** ILIKE on `name` and `slug` (must have logo)
- **Categories:** ILIKE on `name` and `slug` (must have image)
- **Products:** FTS via `plainto_tsquery` (for terms >= 2 chars) + ILIKE on `name`/`slug` (must have image)
- **Listings:** ILIKE on `sku` (must have images)

Results are ordered by entity type relevance (brand=1 > category=2 > product=3 > listing=4), then alphabetically.

---

## 6. is_active Cascade System

The `is_active` field propagates bottom-up through the entity hierarchy. This ensures the storefront never displays empty categories or brands.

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

**Rules:**

- A **product** is active if it has >= 1 listing with `status = 'active'` and `quantity > 0`
- A **brand** is active if it has >= 1 active product
- A **category** is active if it has >= 1 directly-mapped active product OR >= 1 active subcategory

---

## 7. Trigger Execution Order

Every table's trigger chain fires in alphabetical order within each timing group. The full map:

| Table                | BEFORE INSERT                                                                      | BEFORE UPDATE                                                                             | AFTER INSERT                           | AFTER UPDATE                           | AFTER DELETE                           |
| -------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- | -------------------------------------- | -------------------------------------- | -------------------------------------- |
| `brands`             |                                                                                    | `set_brands_updated_at`, `trg_brand_fts_refresh` (AFTER)                                  |                                        | `trg_brand_fts_refresh`                |                                        |
| `categories`         |                                                                                    | `set_categories_updated_at`                                                               | `trg_categories_active_change`         | `trg_categories_active_change`         | `trg_categories_active_change`         |
| `listings`           | `resolve_listing_color_trigger`, `trg_compute_listing_pricing`, `trg_generate_sku` | `resolve_listing_color_trigger`, `set_listings_updated_at`, `trg_compute_listing_pricing` | `trg_listings_active_change`           | `trg_listings_active_change`           | `trg_listings_active_change`           |
| `orders`             |                                                                                    | `set_orders_updated_at`                                                                   |                                        |                                        |                                        |
| `product_categories` |                                                                                    |                                                                                           | `trg_product_categories_active_change` | `trg_product_categories_active_change` | `trg_product_categories_active_change` |
| `products`           | `trg_product_fts`                                                                  | `set_products_updated_at`, `trg_product_fts`                                              | `trg_products_active_change`           | `trg_products_active_change`           | `trg_products_active_change`           |
| `profiles`           |                                                                                    | `check_role_immutability`, `set_profiles_updated_at`                                      | `trg_sync_profile_role`                | `trg_sync_profile_role`                |                                        |
| `reviews`            |                                                                                    | `set_reviews_updated_at`                                                                  | `trg_update_review_stats`              | `trg_update_review_stats`              | `trg_update_review_stats`              |
| `transactions`       |                                                                                    | `set_transactions_updated_at`                                                             |                                        |                                        |                                        |

---

## 8. Row-Level Security Policies

All 17 tables have RLS enabled. Policies follow a consistent pattern: public/owner read + admin full access.

| Table                    | Policy                              | Command | Roles              | USING / WITH CHECK                         |
| ------------------------ | ----------------------------------- | ------- | ------------------ | ------------------------------------------ |
| `brands`                 | `brands_public_read`                | SELECT  | public             | `true`                                     |
| `brands`                 | `brands_admin_all`                  | ALL     | public             | `is_admin()`                               |
| `categories`             | `categories_public_read`            | SELECT  | public             | `true`                                     |
| `categories`             | `categories_admin_all`              | ALL     | public             | `is_admin()`                               |
| `products`               | `products_public_read`              | SELECT  | public             | `is_active = true`                         |
| `products`               | `products_admin_all`                | ALL     | public             | `is_admin()`                               |
| `product_categories`     | `product_categories_public_read`    | SELECT  | public             | `true`                                     |
| `product_categories`     | `product_categories_admin_all`      | ALL     | public             | `is_admin()`                               |
| `listings`               | `listings_public_read`              | SELECT  | public             | `status = 'active'`                        |
| `listings`               | `listings_admin_all`                | ALL     | public             | `is_admin()`                               |
| `profiles`               | `profiles_owner_read`               | SELECT  | public             | `auth.uid() = id`                          |
| `profiles`               | `profiles_owner_update`             | UPDATE  | public             | `auth.uid() = id`                          |
| `profiles`               | `profiles_admin_all`                | ALL     | public             | `is_admin()`                               |
| `orders`                 | `orders_owner_read`                 | SELECT  | public             | `auth.uid() = user_id`                     |
| `orders`                 | `orders_owner_insert`               | INSERT  | public             | `auth.uid() = user_id`                     |
| `orders`                 | `orders_admin_all`                  | ALL     | public             | `is_admin()`                               |
| `order_items`            | `order_items_owner_read`            | SELECT  | public             | EXISTS (orders WHERE user_id = auth.uid()) |
| `order_items`            | `order_items_admin_all`             | ALL     | public             | `is_admin()`                               |
| `reviews`                | `reviews_public_read`               | SELECT  | public             | `true`                                     |
| `reviews`                | `reviews_owner_insert`              | INSERT  | public             | `auth.uid() = user_id`                     |
| `reviews`                | `reviews_owner_update`              | UPDATE  | public             | `auth.uid() = user_id`                     |
| `reviews`                | `reviews_owner_delete`              | DELETE  | public             | `auth.uid() = user_id`                     |
| `newsletter_subscribers` | `Enable insert for anonymous users` | INSERT  | anon,authenticated | `true`                                     |

---

## 9. Performance Indexes

| Index Name                           | Table                | Type / Strategy                                          | Purpose                              |
| ------------------------------------ | -------------------- | -------------------------------------------------------- | ------------------------------------ |
| `idx_listings_product_id`            | `listings`           | btree on `product_id`                                    | Fast product-to-listing joins        |
| `idx_listings_status`                | `listings`           | partial btree WHERE `status = 'active'`                  | Active inventory retrieval           |
| `idx_listings_effective_price`       | `listings`           | btree on `effective_price_kes`                           | Price filtering and sorting          |
| `idx_listings_filters`               | `listings`           | composite btree on `(color_family, storage, condition)`  | Multi-dimensional catalog filters    |
| `idx_categories_parent`              | `categories`         | btree on `parent_id`                                     | Recursive subcategory tree traversal |
| `idx_product_categories_category`    | `product_categories` | btree on `category_id`                                   | Category filter lookup               |
| `idx_product_categories_one_primary` | `product_categories` | unique partial on `product_id` WHERE `is_primary = true` | Enforce at most one primary category |
| `idx_products_fts`                   | `products`           | GIN on `fts`                                             | Full-text search                     |
| `products_brand_id_name_key`         | `products`           | unique btree on `(brand_id, name)`                       | Model name uniqueness per brand      |

---

## 10. Installed Extensions

| Extension            | Version | Schema     | Purpose                                 |
| -------------------- | ------- | ---------- | --------------------------------------- |
| `plpgsql`            | 1.0     | pg_catalog | PL/pgSQL procedural language            |
| `pg_cron`            | 1.6.4   | pg_catalog | Job scheduler for PostgreSQL            |
| `pgcrypto`           | 1.3     | extensions | Cryptographic functions                 |
| `pg_stat_statements` | 1.11    | extensions | SQL statement performance tracking      |
| `pg_net`             | 0.19.5  | extensions | Async HTTP requests from PostgreSQL     |
| `uuid-ossp`          | 1.1     | extensions | UUID generation                         |
| `index_advisor`      | 0.2.0   | extensions | Query index advisor                     |
| `hypopg`             | 1.4.1   | extensions | Hypothetical indexes for query planning |
| `supabase_vault`     | 0.3.1   | vault      | Secret management                       |

---

## 11. Migrations History

| Version          | Name                               | Date Applied |
| ---------------- | ---------------------------------- | ------------ |
| `20260531061005` | (initial schema)                   | 2026-05-31   |
| `20260601000000` | (unnamed)                          | 2026-06-01   |
| `20260602000000` | (unnamed)                          | 2026-06-02   |
| `20260602215200` | (unnamed)                          | 2026-06-02   |
| `20260603012000` | (unnamed)                          | 2026-06-03   |
| `20260603081810` | `update_search_rpc_pagination`     | 2026-06-03   |
| `20260603083509` | `harden_search_rpc_null_filtering` | 2026-06-03   |
| `20260608173651` | `admin_grid_views`                 | 2026-06-08   |

---

## 12. Table Statistics

| Table                    | Rows | RLS | Total Size |
| ------------------------ | ---: | --- | ---------: |
| `products`               |   54 | On  |     328 kB |
| `listings`               |   74 | On  |     264 kB |
| `categories`             |   46 | On  |     120 kB |
| `brands`                 |   20 | On  |      88 kB |
| `product_categories`     |   54 | On  |      56 kB |
| `import_metadata`        |   48 | On  |      32 kB |
| `color_dictionary`       |   39 | On  |      32 kB |
| `profiles`               |    3 | On  |      32 kB |
| `newsletter_subscribers` |    0 | On  |      24 kB |
| `reviews`                |    0 | On  |      16 kB |
| `order_items`            |    0 | On  |      16 kB |
| `promotions`             |    0 | On  |      16 kB |
| `delivery_zones`         |    0 | On  |      16 kB |
| `orders`                 |    0 | On  |      16 kB |
| `transactions`           |    0 | On  |      16 kB |
| `admin_log`              |    0 | On  |      16 kB |

---

## 13. Frontend Display Logic

### Pricing Display Logic

Pricing math is handled purely by PostgreSQL triggers (Fat DB architecture). The frontend reads computed fields directly.

| Database Field        | What it represents        | Visual Representation                                                   |
| --------------------- | ------------------------- | ----------------------------------------------------------------------- |
| `effective_price_kes` | The actual checkout price | Standard bold text (The Pedie Price)                                    |
| `discount_pct`        | Type A: Pedie Discount    | Red/Accent badge ("Save X%") + strikethrough `price_kes`                |
| `save_w_pedie_pct`    | Type B: Market Savings    | Green/Subtle badge ("Save X% vs New") + strikethrough `local_price_kes` |
| `featured_deal`       | Flash Sale / Spotlight    | Prominent "Flash Sale" badge, pushed to homepage grid                   |

### Pricing Computation Flow

```mermaid
flowchart TD
    A["Listing INSERT/UPDATE"] --> B{sale_price_kes set?}
    B -->|Yes| C["effective_price_kes = sale_price_kes\ndiscount_pct = round((price - sale) / price * 100)\nis_sale = TRUE"]
    B -->|No| D["effective_price_kes = price_kes\ndiscount_pct = 0\nis_sale = FALSE"]
    C --> E{local_price_kes > effective_price?}
    D --> E
    E -->|Yes| F["save_w_pedie_pct = round((local - effective) / local * 100)"]
    E -->|No| G["save_w_pedie_pct = 0"]
    F --> H{featured_override set?}
    G --> H
    H -->|Not null| I["featured_deal = featured_override"]
    H -->|Null| J{discount_pct >= 5?}
    J -->|Yes| K["featured_deal = TRUE"]
    J -->|No| L["featured_deal = FALSE"]
```

### Condition & Warranty Mapping

Warranty is not stored in the DB. It is computed dynamically via a TS utility `getWarrantyMonths(condition)`:

- New = 12mo
- Premium/Excellent = 6mo
- Good/Acceptable = 3mo
- For Parts = 0mo

---

## 14. Database Views (High-Performance Grids)

To facilitate high-performance admin list grids (supporting canvas scrolling up to 60 FPS in Glide Data Grid), the schema is augmented with non-bloated database views. These exclude heavy JSONB fields, text descriptions, and gallery images, returning pre-joined, flattened, and aggregated data directly.

### 14.1 `vw_admin_products_grid`

This view provides an optimized, pre-aggregated projection of products with their brand, primary category, listing statistics, and active pricing.

| Column            | Type        | Nullable | Description                            |
| ----------------- | ----------- | -------- | -------------------------------------- |
| `id`              | uuid        | YES      | Product unique identifier              |
| `name`            | text        | YES      | Product model name                     |
| `slug`            | text        | YES      | Product URL-safe slug                  |
| `image`           | text        | YES      | Primary product hero image             |
| `is_active`       | boolean     | YES      | Product active state                   |
| `average_rating`  | numeric     | YES      | Calculated review rating average       |
| `review_count`    | integer     | YES      | Total reviews count                    |
| `created_at`      | timestamptz | YES      | Creation timestamp                     |
| `updated_at`      | timestamptz | YES      | Update timestamp                       |
| `brand_id`        | uuid        | YES      | Brand identifier                       |
| `brand_name`      | text        | YES      | Normalized brand name                  |
| `brand_slug`      | text        | YES      | Normalized brand slug                  |
| `category_id`     | uuid        | YES      | Primary category identifier            |
| `category_name`   | text        | YES      | Primary category name                  |
| `category_slug`   | text        | YES      | Primary category slug                  |
| `total_listings`  | bigint      | YES      | Pre-aggregated total listings count    |
| `active_listings` | bigint      | YES      | Pre-aggregated active listings count   |
| `total_stock`     | bigint      | YES      | Pre-aggregated total stock count       |
| `min_price_kes`   | numeric     | YES      | Minimum active listing effective price |
| `max_price_kes`   | numeric     | YES      | Maximum active listing effective price |

### 14.2 `vw_admin_listings_grid`

This view provides a flat projection of listings with product, brand, and primary category metadata embedded directly on the listing record.

| Column                | Type            | Nullable | Description                            |
| --------------------- | --------------- | -------- | -------------------------------------- |
| `id`                  | uuid            | YES      | Listing unique identifier              |
| `sku`                 | text            | YES      | Alphanumeric Nano-SKU                  |
| `product_id`          | uuid            | YES      | Associated product identifier          |
| `product_name`        | text            | YES      | Associated product model name          |
| `product_slug`        | text            | YES      | Associated product URL slug            |
| `product_image`       | text            | YES      | Associated product hero image          |
| `brand_id`            | uuid            | YES      | Associated brand identifier            |
| `brand_name`          | text            | YES      | Associated brand name                  |
| `brand_slug`          | text            | YES      | Associated brand URL slug              |
| `category_id`         | uuid            | YES      | Associated primary category identifier |
| `category_name`       | text            | YES      | Associated primary category name       |
| `category_slug`       | text            | YES      | Associated primary category URL slug   |
| `condition`           | condition_grade | YES      | Condition grade enum                   |
| `color`               | text            | YES      | Marketing color                        |
| `color_family`        | text            | YES      | UI-friendly color group                |
| `color_hex`           | text            | YES      | Hex code styling                       |
| `storage`             | text            | YES      | Storage specification                  |
| `ram`                 | text            | YES      | RAM specification                      |
| `battery_health`      | integer         | YES      | Battery capacity percentage            |
| `cost_kes`            | numeric         | YES      | Acquisition cost                       |
| `local_price_kes`     | numeric         | YES      | Brand-new local retail price           |
| `price_kes`           | numeric         | YES      | Standard listing price                 |
| `sale_price_kes`      | numeric         | YES      | Promotional sale price override        |
| `effective_price_kes` | numeric         | YES      | Actual checkout price                  |
| `discount_pct`        | integer         | YES      | Calculated discount percentage         |
| `save_w_pedie_pct`    | integer         | YES      | Calculated market savings percentage   |
| `is_sale`             | boolean         | YES      | Sale flag                              |
| `quantity`            | integer         | YES      | Available stock quantity               |
| `listing_type`        | listing_type    | YES      | Sale channel type                      |
| `status`              | listing_status  | YES      | Listing state                          |
| `featured_deal`       | boolean         | YES      | Featured deal flag                     |
| `featured_override`   | boolean         | YES      | Featured manual switch                 |
| `admin_notes`         | text            | YES      | Internal notes                         |
| `source`              | text            | YES      | Sourcing platform                      |
| `source_url`          | text            | YES      | Sourcing record link                   |
| `images`              | text[]          | YES      | Listing-specific photo gallery         |
| `created_at`          | timestamptz     | YES      | Creation timestamp                     |
| `updated_at`          | timestamptz     | YES      | Update timestamp                       |

#### Image Resolution Hierarchy

All storefront and administrative components render listing thumbnails using a standardized resolution fallback hierarchy:

1. **Primary Asset:** The first entry in the listing's own `images` array (listing-specific photo gallery).
2. **Fallback Asset:** The parent product's `product_image` (the product's default asset) if the listing's specific image array is empty or undefined.
