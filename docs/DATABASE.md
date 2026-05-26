# Pedie Master Architecture Reference (V2.1)

The ultimate blueprint for [pedie.tech](https://pedie.tech) -- a refurbished electronics e-commerce store targeting Kenya.

**Database:** Supabase (PostgreSQL) with RLS + SSR client
**Administration:** Custom Bun/Next.js Admin Dashboard (Domain-Driven API) + generalized Google Sheets data import pipeline
**Auth:** Supabase Auth (email+password, Google OAuth, username lookup)
**Payments:** Decoupled M-Pesa Daraja & PayPal integrations via a dedicated `transactions` ledger

---

## 1. Glossary

| Term              | What It Is                                                                                    | Example                                                   |
| ----------------- | --------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| **Product**       | The CONCEPT of an item. A name, brand, description, specs (JSONB), and single hero image.     | "iPhone 15 Pro"                                           |
| **Listing**       | A SPECIFIC buyable unit. Has its own Nano-SKU, price, condition, color, and photo gallery.    | "This iPhone 15 Pro, 128GB, Black, Excellent, KES 85,000" |
| **Nano-SKU**      | URL-safe 8-character auto-generated unique identifier for a listing.                          | `sku-7x9p2m4a`                                            |
| **ProductFamily** | Runtime aggregation: one product + all its active listings. Used to group variants on the UI. | iPhone 15 Pro with 12 listings                            |

---

## 2. Enums

```sql
-- Item condition grading
CREATE TYPE condition_grade AS ENUM (
  'new', 'premium', 'excellent', 'good', 'acceptable', 'for_parts'
);

-- Listing availability state
CREATE TYPE listing_status AS ENUM (
  'draft', 'active', 'reserved', 'sold', 'returned', 'archived'
);

-- How this listing is sold / sourced
CREATE TYPE listing_type AS ENUM (
  'standard', 'preorder', 'affiliate', 'referral'
);

-- Order & Transaction lifecycles
CREATE TYPE order_status AS ENUM (
  'pending', 'confirmed', 'processing', 'shipped', 'delivered', 'cancelled', 'refunded'
);
CREATE TYPE transaction_status AS ENUM (
  'pending', 'completed', 'failed'
);

CREATE TYPE payment_method AS ENUM ('mpesa', 'paypal');
CREATE TYPE user_role AS ENUM ('customer', 'admin');
```

---

## 3. Core Catalog Tables

### `color_dictionary`

Self-learning Product Information Management (PIM) lookup table. Maps marketing color names to UI styling hex codes.

| Column     | Type | Constraints | Description                              |
| ---------- | ---- | ----------- | ---------------------------------------- |
| `name_key` | text | PK          | Lowercase marketing name ("space black") |
| `hex_code` | text | NOT NULL    | UI display color ("#403e3d")             |

### `brands`

Normalized brand registry. All products FK here.

| Column       | Type        | Constraints                     | Description                       |
| ------------ | ----------- | ------------------------------- | --------------------------------- |
| `id`         | uuid        | PK, default `gen_random_uuid()` | Unique identifier                 |
| `name`       | text        | NOT NULL                        | Display name ("Apple", "Samsung") |
| `slug`       | text        | NOT NULL, UNIQUE                | URL-safe ("apple", "samsung")     |
| `logo`       | text        | nullable                        | Brand logo image URL              |
| `website`    | text        | nullable                        | Official brand website            |
| `is_active`  | boolean     | NOT NULL, default true          | Admin kill switch                 |
| `sort_order` | integer     | NOT NULL, default 0             | Display ordering                  |
| `created_at` | timestamptz | NOT NULL                        | Creation timestamp                |
| `updated_at` | timestamptz | NOT NULL                        | Update timestamp                  |

### `categories`

Single-parent tree. Each category has exactly one parent (or null for root).

| Column        | Type        | Constraints                     | Description                    |
| ------------- | ----------- | ------------------------------- | ------------------------------ |
| `id`          | uuid        | PK, default `gen_random_uuid()` | Unique identifier              |
| `name`        | text        | NOT NULL                        | Display name ("Smartphones")   |
| `slug`        | text        | NOT NULL, UNIQUE                | URL-safe ("smartphones")       |
| `description` | text        | nullable                        | Category description           |
| `image`       | text        | nullable                        | Category image URL             |
| `parent_id`   | uuid        | nullable, FK -> categories.id   | null = root category           |
| `is_active`   | boolean     | NOT NULL, default true          | Show in navigation             |
| `sort_order`  | integer     | NOT NULL, default 0             | Display ordering within parent |
| `created_at`  | timestamptz | nullable                        | Creation timestamp             |
| `updated_at`  | timestamptz | nullable                        | Update timestamp               |

### `products` (Concepts)

Represents the conceptual model, storing aggregated ratings, metadata specifications, and the hero image.

| Column           | Type        | Constraints                     | Description                           |
| ---------------- | ----------- | ------------------------------- | ------------------------------------- |
| `id`             | uuid        | PK, default `gen_random_uuid()` | Unique identifier                     |
| `brand_id`       | uuid        | NOT NULL, FK -> brands.id       | Normalized brand reference            |
| `name`           | text        | NOT NULL                        | Model name ("Galaxy S24 Ultra")       |
| `slug`           | text        | NOT NULL, UNIQUE                | URL-safe ("samsung-galaxy-s24-ultra") |
| `description`    | text        | nullable                        | Marketing description                 |
| `specs`          | jsonb       | default '{}'                    | Technical specifications and features |
| `is_active`      | boolean     | NOT NULL, default true          | Admin kill switch                     |
| `fts`            | tsvector    | nullable                        | Full-text search vector               |
| `created_at`     | timestamptz | nullable                        | Creation timestamp                    |
| `updated_at`     | timestamptz | nullable                        | Update timestamp                      |
| `image`          | text        | nullable                        | Single hero string URL for UI grids   |
| `average_rating` | numeric     | default 0                       | Auto-aggregated by trigger            |
| `review_count`   | integer     | default 0                       | Auto-aggregated by trigger            |

_Junction:_ `product_categories` maps `product_id` to `category_id` with an `is_primary` boolean flag.

### `listings` (Physical Inventory)

A specific buyable unit. Contains individual variant pricing, condition, and gallery. Features computed columns for pricing math to enable DB-level sorting and filtering.

| Column                | Type            | Constraints                     | Description                                            |
| --------------------- | --------------- | ------------------------------- | ------------------------------------------------------ |
| `id`                  | uuid            | PK, default `gen_random_uuid()` | Internal ID                                            |
| `sku`                 | text            | NOT NULL, UNIQUE                | Auto-generated Nano-SKU (`sku-xxxxxxxx`)               |
| `product_id`          | uuid            | NOT NULL, FK -> products.id     | Parent product                                         |
| `condition`           | condition_grade | NOT NULL, default 'good'        | Item condition                                         |
| `color`               | text            | nullable                        | Manufacturer color ("Phantom Black")                   |
| `color_family`        | text            | nullable                        | Filter-friendly UI color ("Black")                     |
| `storage`             | text            | nullable                        | Storage capacity ("128GB", "1TB")                      |
| `ram`                 | text            | nullable                        | RAM ("8GB", "16GB")                                    |
| `battery_health`      | integer         | nullable, CHECK 0-100           | Battery percentage                                     |
| `cost_kes`            | numeric         | nullable                        | What Pedie paid for it (internal)                      |
| `local_price_kes`     | numeric         | nullable                        | Brand-new retail price locally                         |
| `price_kes`           | numeric         | NOT NULL                        | Pedie's standard refurbished price                     |
| `sale_price_kes`      | numeric         | nullable                        | Promotional sale price override                        |
| `images`              | text[]          | nullable                        | Listing-specific photo gallery                         |
| `quantity`            | integer         | NOT NULL, default 1             | Stock count (usually 1 for refurbished)                |
| `listing_type`        | listing_type    | NOT NULL, default 'standard'    | How this item is sold                                  |
| `status`              | listing_status  | NOT NULL, default 'draft'       | Availability state                                     |
| `admin_notes`         | text            | nullable                        | Internal administrative notes                          |
| `notes`               | text[]          | default '{}'                    | User-facing notes ("Minor scratch")                    |
| `includes`            | text[]          | default '{}'                    | What comes with it ("Charger")                         |
| `source`              | text            | nullable                        | Sourcing platform (SWP, REB, etc.)                     |
| `source_url`          | text            | nullable                        | Original listing URL                                   |
| `created_at`          | timestamptz     | nullable                        | Creation timestamp                                     |
| `updated_at`          | timestamptz     | nullable                        | Update timestamp                                       |
| `effective_price_kes` | numeric         | NOT NULL                        | COMPUTED price sent to checkout                        |
| `discount_pct`        | integer         | NOT NULL, default 0             | Discount % against `price_kes`                         |
| `save_w_pedie_pct`    | integer         | NOT NULL, default 0             | COMPUTED: Market savings against `local_price`         |
| `is_sale`             | boolean         | NOT NULL, default false         | COMPUTED: true if `discount_pct > 0`                   |
| `featured_deal`       | boolean         | NOT NULL, default false         | COMPUTED: true if `discount_pct >= 5` OR overriden     |
| `featured_override`   | boolean         | nullable                        | Admin manual switch to force/revoke "Flash Sale" badge |
| `color_hex`           | text            | nullable                        | COMPUTED via trigger. The UI styling hex code.         |

---

## 4. Sales & User Tables

### `promotions` (Time-Bound Campaigns)

Strictly for managing time-bound campaigns that apply automated overrides over a date range. Non-expiring daily deals rely entirely on `discount_pct` on the `listings` table.

| Column                | Type        | Constraints                     | Description                        |
| --------------------- | ----------- | ------------------------------- | ---------------------------------- |
| `id`                  | uuid        | PK, default `gen_random_uuid()` | Unique identifier                  |
| `name`                | text        | NOT NULL                        | Display name ("Black Friday 2026") |
| `listing_sku`         | text        | nullable                        | Target specific listing via SKU    |
| `discount_amount_kes` | numeric     | nullable, CHECK >= 0            | Fixed amount discount              |
| `starts_at`           | timestamptz | NOT NULL                        | Promotion start                    |
| `ends_at`             | timestamptz | NOT NULL                        | Promotion end                      |
| `is_active`           | boolean     | NOT NULL, default true          | Manual kill switch                 |

### `profiles`

Extends `auth.users` with app-specific data. Usernames are rigidly validated (`^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$`).

| Column          | Type        | Constraints | Description                |
| --------------- | ----------- | ----------- | -------------------------- |
| `id`            | uuid        | PK          | Maps to `auth.users.id`    |
| `username`      | text        | nullable    | Unique URL handle          |
| `full_name`     | text        | nullable    | Customer name              |
| `avatar_url`    | text        | nullable    | Customer photo             |
| `phone`         | text        | nullable    | Contact number             |
| `address`       | jsonb       | nullable    | Default shipping addresses |
| `role`          | user_role   | NOT NULL    | 'customer' or 'admin'      |
| `is_active`     | boolean     | NOT NULL    | Status switch              |
| `last_login_at` | timestamptz | nullable    | Login tracker              |
| `created_at`    | timestamptz | nullable    | Registration timestamp     |
| `updated_at`    | timestamptz | nullable    | Profile update timestamp   |

### `wishlist`

Tracks user likes to calculate product popularity and handle user saves.

- **Constraints:** `UNIQUE(user_id, product_id)` to prevent duplicate saves.

### `newsletter_subscribers`

Tracks email marketing opt-ins.

- **Columns:** `email` (UNIQUE), `status` (text: 'subscribed', 'unsubscribed').

### `delivery_zones`

Standardized logistics pricing. Includes `fee_kes` and `estimated_days`.

### `orders` & `order_items`

- `orders`: Tracks `subtotal_kes`, `shipping_fee_kes`, `total_kes`, and `shipping_zone_id`.
- `order_items`: Maps `order_id` to `listing_sku` and takes an immutable snapshot of `product_name`, `variant_summary`, `unit_price_kes`, and `deposit_kes` at checkout.

### `transactions` (Decoupled Payment Ledger)

Handles asynchronous payment gateway webhook lifecycles (e.g., M-Pesa STK push callbacks or PayPal captures) without locking the `orders` table.

| Column                | Type               | Constraints                 | Description                         |
| --------------------- | ------------------ | --------------------------- | ----------------------------------- |
| `id`                  | uuid               | PK                          | Unique transaction identifier       |
| `order_id`            | uuid               | NOT NULL, FK -> orders.id   | Target order                        |
| `payment_method`      | payment_method     | NOT NULL                    | 'mpesa' or 'paypal'                 |
| `amount_kes`          | numeric            | NOT NULL                    | Paid amount                         |
| `status`              | transaction_status | NOT NULL, default 'pending' | 'pending', 'completed', 'failed'    |
| `checkout_request_id` | text               | nullable                    | MPesa STK Push CheckoutRequestID    |
| `merchant_request_id` | text               | nullable                    | MPesa STK Push MerchantRequestID    |
| `receipt_number`      | text               | nullable                    | Gateway transaction confirmation ID |
| `gateway_response`    | jsonb              | nullable                    | Raw gateway JSON payload log        |
| `created_at`          | timestamptz        | nullable                    | Transaction timestamp               |
| `updated_at`          | timestamptz        | nullable                    | Status update timestamp             |

### `reviews`

Reviews and product star aggregations.

| Column              | Type        | Constraints | Description                 |
| ------------------- | ----------- | ----------- | --------------------------- |
| `id`                | uuid        | PK          | Unique identifier           |
| `product_id`        | uuid        | NOT NULL    | Target product              |
| `user_id`           | uuid        | NOT NULL    | Review author               |
| `rating`            | integer     | NOT NULL    | Star rating (1 to 5)        |
| `title`             | text        | nullable    | Review summary              |
| `body`              | text        | nullable    | Detailed feedback           |
| `verified_purchase` | boolean     | nullable    | Did they order it on Pedie? |
| `created_at`        | timestamptz | nullable    | Review timestamp            |
| `updated_at`        | timestamptz | nullable    | Update timestamp            |

### `admin_log`

Audit trail logs for administrative tasks, sync execution, and manual overrides.

### `import_metadata`

Keeps track of sheet imports. Logs original source URLs, identifiers, and raw JSON row data.

---

## 5. System Operations & Architecture

- **`admin_log`**: The universal audit trail for administrative operations and system jobs.
  - _Sync Ledger:_ Google Sheets sync runs log results (`rows_synced`, `errors`) natively into the `admin_log.details` JSONB column.

- **Database Functions & Triggers**:
  - `handle_new_user()` (Trigger function): Fired by trigger `on_auth_user_created` AFTER INSERT on `auth.users`. Inserts a new record in `public.profiles` mapping `id`, `username`, `full_name`, and `avatar_url`.
  - `enforce_role_immutability()` (Trigger function): Enforces that user roles cannot be changed by non-admins.
  - `is_admin()` (Function): Returns true if the active `auth.uid()` has an admin role in `public.profiles`.
  - `resolve_username(input_username)` (Function): Returns the associated email address for a given profile username.
  - `crawled_utc_date(ts)` (Function): Returns the timestamp converted to UTC date.
  - `get_category_descendants(root_id)` (Function): Hierarchical recursive CTE query returning all category descendant UUIDs.
  - `update_updated_at()` (Trigger function): Automatically sets the `updated_at` column BEFORE UPDATE on all tables.
  - `trg_generate_sku_fn()` (Trigger function): Fired by trigger `trg_generate_sku` BEFORE INSERT on `listings`. Auto-generates a unique Nano-SKU (`sku-xxxxxxxx`).
  - `update_product_review_stats()` (Trigger function): Fired by trigger `trg_update_review_stats` AFTER INSERT/UPDATE/DELETE on `reviews`. Re-computes `average_rating` and `review_count` on the corresponding product.
  - `compute_listing_pricing_fn()` (Trigger function): Fired by trigger `trg_compute_listing_pricing` BEFORE INSERT/UPDATE on `listings`. Automatically calculates `effective_price_kes`, `discount_pct`, `save_w_pedie_pct`, `is_sale`, and `featured_deal`.
  - `resolve_listing_color_fn()` (Trigger function): Fired by trigger `resolve_listing_color_trigger` BEFORE INSERT/UPDATE on `listings`. Auto-resolves color hex values using the `color_dictionary`:
    - **Cruising Mode:** `Space Black` -> Looks up `name_key` and computes `color_hex`.
    - **Teaching Mode:** `Space Black : #403e3d` -> Inserts the hex code into `color_dictionary` for future use.
    - **Override Mode:** `Blue :: #cedce9` -> Directly sets `color_hex` without updating color dictionary.
  - `update_product_fts()` (Trigger function): Fired by trigger `trg_product_fts` BEFORE INSERT/UPDATE on `products` to keep the search tsvector `fts` index updated.
  - `update_brand_fts_cascade()` (Trigger function): Fired by trigger `trg_brand_fts_refresh` AFTER UPDATE on `brands`. Propagates name changes to refresh products' `fts` index.
  - `get_filtered_listings_json(...)` (Stored RPC Function): Resolves category, subcategory, brand, condition, storage, color, and price range filters, returning paginated list results and total count in a single round-trip.
  - Cascading `is_active` updates:
    - `update_product_active_status(p_id)` / `trg_listings_active_change` trigger on `listings`: Updates product active state based on active listings.
    - `update_brand_active_status(b_id)` / `trg_products_active_change` trigger on `products`: Cascades active state changes to brand records.
    - `update_category_active_status(cat_id)` / `trg_product_categories_active_change` trigger on `product_categories` and `trg_categories_active_change` on `categories`: Propagates active state changes through the categories tree.

- **Performance Indexes**:
  - `idx_listings_product_id`: Index on `listings.product_id` for fast product joins.
  - `idx_listings_status`: Partial index on `listings.status` WHERE `status = 'active'` for active inventory retrieval.
  - `idx_listings_effective_price`: Index on `listings.effective_price_kes` for price filtering and sorting.
  - `idx_listings_filters`: Composite index on `listings(color_family, storage, condition)` for multi-dimensional catalog filters.
  - `idx_categories_parent`: Index on `categories.parent_id` for recursive subcategory tree traversal.
  - `idx_product_categories_category`: Index on `product_categories.category_id` for category filter lookup.
  - `idx_product_categories_one_primary`: Unique partial index on `product_categories.product_id` WHERE `is_primary = true` to enforce at most one primary category per product.
  - `idx_products_fts`: GIN index on `products.fts` for fast full-text searching.
  - `products_brand_id_name_key`: Unique index on `products(brand_id, name)` to enforce model name uniqueness per brand.
  - `wishlist_user_id_product_id_key`: Unique index on `wishlist(user_id, product_id)` to enforce unique saves per user.

---

## 6. Frontend Display Logic

### Pricing Display Logic

Pricing math is handled purely by the PostgreSQL database via triggers to ensure the `listings` table acts as the single source of truth. The frontend React components simply read these computed fields.

| Database Field        | What it represents        | Visual Representation                                                   |
| --------------------- | ------------------------- | ----------------------------------------------------------------------- |
| `effective_price_kes` | The actual checkout price | Standard bold text (The Pedie Price)                                    |
| `discount_pct`        | Type A: Pedie Discount    | Red/Accent badge ("Save X%") + strikethrough `price_kes`                |
| `save_w_pedie_pct`    | Type B: Market Savings    | Green/Subtle badge ("Save X% vs New") + strikethrough `local_price_kes` |
| `featured_deal`       | Flash Sale / Spotlight    | Prominent "Flash Sale" badge, pushed to homepage grid                   |

### Condition & Warranty Mapping

Warranty is not stored in the DB to prevent stale data. It is computed dynamically via a TS utility `getWarrantyMonths(condition)`:

- New = 12mo
- Premium/Excellent = 6mo
- Good/Acceptable = 3mo
- For Parts = 0mo
