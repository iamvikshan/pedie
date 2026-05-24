# Pedie Master Architecture Reference (V2.1)

The ultimate blueprint for [pedie.tech](https://pedie.tech) -- a refurbished electronics e-commerce store targeting Kenya.

**Database:** Supabase (PostgreSQL) with RLS + SSR client
**Administration:** Custom Bun/Next.js Admin Dashboard (Domain-Driven API) + generalized Google Sheets data import pipeline
**Auth:** Supabase Auth (email+password, Google OAuth, username lookup)
**Payments:** Decoupled M-Pesa Daraja & PayPal integrations via a dedicated `transactions` ledger

---

## 1. Glossary

| Term              | What It Is                                                                                           | Example                                                   |
| ----------------- | ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------- |
| **Product**       | The CONCEPT of an item. A name, brand, description, and single hero image. Not directly purchasable. | "iPhone 15 Pro"                                           |
| **Listing**       | A SPECIFIC buyable unit. Has its own Nano-SKU, price, condition, color, and photo gallery.           | "This iPhone 15 Pro, 128GB, Black, Excellent, KES 85,000" |
| **Nano-SKU**      | URL-safe 8-character auto-generated unique identifier for a listing.                                 | `sku-7x9p2m4a`                                            |
| **ProductFamily** | Runtime aggregation: one product + all its active listings. Used to group variants on the UI.        | iPhone 15 Pro with 12 listings                            |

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

| Column       | Type    | Constraints                     | Description                       |
| ------------ | ------- | ------------------------------- | --------------------------------- |
| `id`         | uuid    | PK, default `gen_random_uuid()` |                                   |
| `name`       | text    | NOT NULL                        | Display name ("Apple", "Samsung") |
| `slug`       | text    | NOT NULL, UNIQUE                | URL-safe ("apple", "samsung")     |
| `logo`       | text    | nullable                        | Brand logo image URL              |
| `website`    | text    | nullable                        | Official brand website            |
| `is_active`  | boolean | NOT NULL, default true          | Admin kill switch                 |
| `sort_order` | integer | NOT NULL, default 0             | Display ordering                  |

### `categories`

Single-parent tree. Each category has exactly one parent (or null for root).

| Column        | Type    | Constraints                     | Description                    |
| ------------- | ------- | ------------------------------- | ------------------------------ |
| `id`          | uuid    | PK, default `gen_random_uuid()` |                                |
| `name`        | text    | NOT NULL                        | Display name ("Smartphones")   |
| `slug`        | text    | NOT NULL, UNIQUE                | URL-safe ("smartphones")       |
| `description` | text    | nullable                        | Category description           |
| `image`       | text    | nullable                        | Category image                 |
| `parent_id`   | uuid    | nullable, FK -> categories.id   | null = root category           |
| `is_active`   | boolean | NOT NULL, default true          | Show in navigation             |
| `sort_order`  | integer | NOT NULL, default 0             | Display ordering within parent |

### `products` (Concepts)

Represents the conceptual model, storing aggregated ratings and the hero image.

| Column           | Type     | Constraints                     | Description                           |
| ---------------- | -------- | ------------------------------- | ------------------------------------- |
| `id`             | uuid     | PK, default `gen_random_uuid()` |                                       |
| `brand_id`       | uuid     | NOT NULL, FK -> brands.id       | Normalized brand reference            |
| `name`           | text     | NOT NULL                        | Model name ("Galaxy S24 Ultra")       |
| `slug`           | text     | NOT NULL, UNIQUE                | URL-safe ("samsung-galaxy-s24-ultra") |
| `description`    | text     | nullable                        | Marketing description                 |
| `key_features`   | text[]   | default '{}'                    | Bullet-point features                 |
| `image`          | text     | nullable                        | Single hero string URL for UI grids   |
| `specs`          | jsonb    | default '{}'                    | Technical specifications              |
| `average_rating` | numeric  | default 0, CHECK 0-5            | Auto-aggregated by trigger            |
| `review_count`   | integer  | default 0                       | Auto-aggregated by trigger            |
| `is_active`      | boolean  | NOT NULL, default true          | Admin kill switch                     |
| `fts`            | tsvector | GENERATED/trigger               | FTS (brand + name + desc)             |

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
| `effective_price_kes` | numeric         | NOT NULL                        | COMPUTED price sent to checkout                        |
| `discount_pct`        | integer         | NOT NULL, default 0             | Discount % against `price_kes`                         |
| `save_w_pedie_pct`    | integer         | NOT NULL, default 0             | COMPUTED: Market savings against `local_price`         |
| `is_sale`             | boolean         | NOT NULL, default false         | COMPUTED: true if `discount_pct > 0`                   |
| `featured_deal`       | boolean         | NOT NULL, default false         | COMPUTED: true if `discount_pct >= 5` OR overriden     |
| `featured_override`   | boolean         | nullable                        | Admin manual switch to force/revoke "Flash Sale" badge |
| `images`              | text[]          | default '{}'                    | Listing-specific photo gallery                         |
| `quantity`            | integer         | NOT NULL, default 1             | Stock count (usually 1 for refurbished)                |
| `listing_type`        | listing_type    | NOT NULL, default 'standard'    | How this item is sold                                  |
| `status`              | listing_status  | NOT NULL, default 'draft'       | Availability state                                     |
| `notes`               | text[]          | default '{}'                    | User-facing notes ("Minor scratch")                    |
| `includes`            | text[]          | default '{}'                    | What comes with it ("Charger")                         |
| `source`              | text            | nullable                        | Where acquired (SWP, REB, PED, etc.)                   |
| `source_url`          | text            | nullable                        | Original listing URL                                   |
| `color_hex`           | text            | nullable                        | COMPUTED via trigger. The UI styling hex code.         |

---

## 4. Sales & User Tables

### `promotions` (Time-Bound Campaigns)

Strictly for managing time-bound campaigns that apply automated overrides over a date range. Non-expiring daily deals rely entirely on `discount_pct` on the `listings` table.

| Column                | Type        | Constraints                     | Description                        |
| --------------------- | ----------- | ------------------------------- | ---------------------------------- |
| `id`                  | uuid        | PK, default `gen_random_uuid()` |                                    |
| `name`                | text        | NOT NULL                        | Display name ("Black Friday 2026") |
| `listing_sku`         | text        | nullable, FK -> listings.sku    | Target specific listing via SKU    |
| `discount_amount_kes` | numeric     | nullable, CHECK >= 0            | Fixed amount discount              |
| `starts_at`           | timestamptz | NOT NULL                        | Promotion start                    |
| `ends_at`             | timestamptz | NOT NULL                        | Promotion end                      |
| `is_active`           | boolean     | NOT NULL, default true          | Manual kill switch                 |

### `profiles`

Extends `auth.users` with app-specific data. Usernames are rigidly validated (`^[a-z][a-z0-9]*(?:_[a-z0-9]+)*$`). Phones are validated to E.164 (`^\+[1-9]\d{1,14}$`).

### `wishlist`

Tracks user likes to calculate product popularity and handle user saves.

- **Constraints:** `UNIQUE(user_id, product_id)` to prevent duplicate likes.

### `newsletter_subscribers`

Tracks email marketing opt-ins without losing historical data on unsubscription.

- **Columns:** `email` (UNIQUE), `status` (Enum: 'subscribed', 'unsubscribed').

### `delivery_zones`

Standardized logistics pricing to replace generic jsonb shipping addresses calculation. Includes `fee_kes` and `estimated_days`.

### `orders` & `order_items`

- `orders`: Tracks `subtotal_kes`, `shipping_fee_kes`, `total_kes`, and `shipping_zone_id`. Does **not** store payment gateway references.
- `order_items`: Maps `order_id` to `listing_sku` and takes an immutable snapshot of `product_name`, `variant_summary`, and `unit_price_kes` at checkout.

### `transactions` (Decoupled Payment Ledger)

Handles asynchronous lifecycles and retries (e.g., failed STK Pushes or delayed PayPal captures) without cluttering the `orders` table.

| Column                | Type               | Constraints                 | Description                         |
| --------------------- | ------------------ | --------------------------- | ----------------------------------- |
| `id`                  | uuid               | PK                          |                                     |
| `order_id`            | uuid               | NOT NULL, FK -> orders.id   |                                     |
| `checkout_request_id` | text               | NOT NULL, UNIQUE            | Primary lookup from gateway webhook |
| `receipt_number`      | text               | nullable                    | Gateway confirmed transaction ID    |
| `amount_kes`          | numeric            | NOT NULL                    | Strict enforcement of paid amount   |
| `payment_method`      | payment_method     | NOT NULL                    | 'mpesa' or 'paypal'                 |
| `status`              | transaction_status | NOT NULL, default 'pending' | 'pending', 'completed', 'failed'    |

---

## 5. System Operations & Architecture

- **Domain-Driven Admin (`src/lib/data/admin/`)**: The monolithic admin API was split into strictly typed domains:
- `dashboard.ts`: Analytics and revenue.
- `orders.ts`: Order lifecycles and fulfillment.
- `inventory.ts`: Core catalog (Products, Listings, Categories) CRUD.
- `customers.ts`: CRM, Profiles, and Reviews.
- `system.ts`: Newsletter logs and sync execution.

- **`admin_log`**: The universal audit trail for administrative operations and system jobs.
- _Sync Ledger:_ Replaces `sync_metadata`. Google Sheets sync runs log their results (`rows_synced`, `errors`) natively into the `admin_log.details` JSONB column.

- **Database Functions**:
- `generate_short_sku()`: Triggers on listing insert to create `sku-xxxxxxxx`.
- `update_product_review_stats()`: Triggers on review insert/delete to keep product star ratings synced.
- `compute_listing_pricing()`: Triggers on listing insert/update to automatically calculate `effective_price_kes`, `discount_pct`, `save_w_pedie_pct`, `is_sale`, and `featured_deal`.

* `resolve_listing_color_fn()`: Triggers on listing insert/update. Automatically parses Google Sheet input for colors.
  - **Cruising Mode:** `Space Black` -> Looks up `name_key` in `color_dictionary` and computes `color_hex`.
  - **Teaching Mode:** `Space Black : #403e3d` -> Learns the new color into the dictionary, then computes `color_hex`.
  - **Override Mode:** `Blue :: #cedce9` -> Bypasses the dictionary to apply a product-specific one-off hex to `color_hex`.

---

## 6. Frontend Display Logic

### Component Nomenclature

- **`ProductCard`**: Renders the conceptual product family (e.g., in "Category Showcase"). Groups variants, displaying the lowest available listing price and the aggregated star ratings directly from the `products` table. Links to `/products/[slug]`.
- **`ListingCard`**: Renders a specific physical inventory item (e.g., in "Hot Deals"), showing the specific variant condition, gallery, and computed price math. Links to `/listings/[sku]`.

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
