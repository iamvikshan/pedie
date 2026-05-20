# Product Architecture Reference (V2)

How products, listings, and cards are structured and displayed across Pedie.

---

## Data Model

### Product (Family)

A **product** is a unique brand + model combination (e.g., "Samsung Galaxy S24"). It groups multiple listings that share the same device but differ in storage, color, condition, or price.

| Field            | Type       | Description                                                       |
| ---------------- | ---------- | ----------------------------------------------------------------- |
| `id`             | `uuid`     | Primary key                                                       |
| `brand_id`       | `uuid`     | FK -> brands (normalized brand reference)                         |
| `name`           | `text`     | Model name (Galaxy S24, iPhone 15)                                |
| `slug`           | `text`     | URL-safe identifier (`samsung-galaxy-s24`)                        |
| `description`    | `text`     | Marketing description                                             |
| `key_features`   | `text[]`   | Bullet-point feature list                                         |
| `image`          | `text`     | Single hero marketing image for the product                       |
| `specs`          | `jsonb`    | Technical specifications                                          |
| `average_rating` | `numeric`  | Auto-aggregated average of all reviews                            |
| `review_count`   | `integer`  | Auto-aggregated count of all reviews                              |
| `is_active`      | `boolean`  | Manual kill switch. (App level also requires > 0 active listings) |
| `fts`            | `tsvector` | Full-text search (brand + name + desc)                            |

- Products reference brands via `brand_id` FK. Categories are assigned via the `product_categories` junction table.
- Galaxy S24 and Galaxy S24 Ultra would be two separate products, each with their own listings.

### Brand

Normalized brand registry. All products FK here.

| Field       | Type      | Description                               |
| ----------- | --------- | ----------------------------------------- |
| `id`        | `uuid`    | Primary key                               |
| `name`      | `text`    | Display name ("Apple", "Samsung")         |
| `slug`      | `text`    | URL-safe, unique                          |
| `logo`      | `text`    | Brand logo image URL                      |
| `website`   | `text`    | Official brand website                    |
| `is_active` | `boolean` | Manual kill switch. (UI hides if 0 stock) |

### ProductCategories (Junction)

Many-to-many between products and categories.

| Field         | Type      | Description                            |
| ------------- | --------- | -------------------------------------- |
| `product_id`  | `uuid`    | FK -> products                         |
| `category_id` | `uuid`    | FK -> categories                       |
| `is_primary`  | `boolean` | Canonical category for breadcrumbs/nav |

Every product must have exactly one row with `is_primary = true`.

### Listing (Variant)

A **listing** is a specific purchasable item -- one variant of a product with a defined condition, storage, color, and price.

| Field             | Type              | Description                                                       |
| ----------------- | ----------------- | ----------------------------------------------------------------- |
| `id`              | `uuid`            | Primary key (internal)                                            |
| `sku`             | `text`            | Auto-generated unique Nano-SKU (e.g., `sku-7x9p2m4a`)             |
| `product_id`      | `uuid`            | FK -> products                                                    |
| `condition`       | `condition_grade` | `new`, `premium`, `excellent`, `good`, `acceptable`, `for_parts`  |
| `color`           | `text`            | Manufacturer specific color ("Phantom Black")                     |
| `color_family`    | `text`            | Normalized grouping for UI filters ("Black")                      |
| `storage`         | `text`            | e.g., "128GB"                                                     |
| `ram`             | `text`            | e.g., "8GB"                                                       |
| `battery_health`  | `integer`         | Battery percentage (0-100)                                        |
| `cost_kes`        | `numeric`         | What Pedie paid (internal, never shown)                           |
| `local_price_kes` | `numeric`         | Brand-new retail price at local competitors (used for comparison) |
| `price_kes`       | `numeric`         | Pedie's standard refurbished price                                |
| `sale_price_kes`  | `numeric`         | Temporary promotional price (if discounted)                       |
| `images`          | `text[]`          | Listing-specific photo gallery (showing actual unit)              |
| `quantity`        | `integer`         | Stock count (usually 1 for refurbished)                           |
| `listing_type`    | `listing_type`    | `standard`, `preorder`, `affiliate`, `referral`                   |
| `status`          | `listing_status`  | `draft`, `active`, `reserved`, `sold`, `returned`, `archived`     |
| `promo_type`      | `text`            | Standard promo identifier (`deal`, `flash_sale`, `clearance`)     |
| `is_featured`     | `boolean`         | Featured on homepage                                              |
| `admin_notes`     | `text`            | Internal notes (not user-facing)                                  |
| `notes`           | `text[]`          | User-facing notes ("Minor scratch on back")                       |
| `includes`        | `text[]`          | What comes with it ("Charger", "Original box")                    |
| `source`          | `text`            | Where acquired (SWP, REB, PED, etc.)                              |
| `source_url`      | `text`            | Original listing URL                                              |

**SKU** is an 8-character URL-safe Nano-SKU generated by a DB trigger: `sku-xxxxxxxx`.
**Warranty** is handled dynamically at the application level based on the `condition` enum (e.g., New = 12mo, Good = 3mo).

### Promotions (Time-Bound Campaigns)

This table is strictly for managing **time-bound** promotional events (e.g., "Black Friday"). Standard non-expiring deals just use the `promo_type` column directly on the `listings` table.

| Field                 | Type             | Description                                     |
| --------------------- | ---------------- | ----------------------------------------------- |
| `id`                  | `uuid`           | Primary key                                     |
| `name`                | `text`           | Display name ("Flash Sale Friday")              |
| `type`                | `promotion_type` | flash_sale, deal, clearance, featured, seasonal |
| `listing_id`          | `uuid`           | Target specific listing                         |
| `discount_amount_kes` | `numeric`        | Fixed amount discount applied automatically     |
| `starts_at`           | `timestamptz`    | Promotion start                                 |
| `ends_at`             | `timestamptz`    | Promotion end                                   |

### ProductFamily (Aggregation)

The `ProductFamily` type is the runtime aggregation used by the UI:

```ts
interface ProductFamily {
  product: ProductWithBrand
  listings: Listing[]
  representative: Listing // The cheapest/best listing to represent the family
  variantCount: number
}
```

---

## Listing Types

| Type        | Behavior                                     | Cart   | Card Badge                     |
| ----------- | -------------------------------------------- | ------ | ------------------------------ |
| `standard`  | Normal purchase flow                         | ✅ Yes | _(none)_                       |
| `preorder`  | Deposit-based, shows estimated delivery date | ✅ Yes | "Pre-order"                    |
| `affiliate` | Links out to external partner site           | ❌ No  | "Partner" + `TbExternalLink`   |
| `referral`  | WhatsApp CTA, no direct purchase             | ❌ No  | "Referral" + `TbBrandWhatsapp` |

---

## Card Components & Pricing Display

### 1. ProductCard (formerly ProductFamilyCard)

| Data type | `ProductFamily`                                         |
| --------- | ------------------------------------------------------- |
| Links to  | `/products/{product.slug}`                              |
| Shows     | Representative listing's price, condition, product name |
| Used by   | CustomerFavorites, CategoryShowcase, ProductGrid        |

### 2. ListingCard (formerly ProductCard)

| Data type | `ListingWithProduct`                                         |
| --------- | ------------------------------------------------------------ |
| Links to  | `/listings/{listing.sku}` (or external URL for affiliate)    |
| Shows     | Individual listing's exact variant details, specific gallery |
| Used by   | HotDeals, SimilarListings, DealsPage, Search Results         |

### Pricing Display Logic (Frontend)

Pricing math and "% Off" generation is handled entirely by the frontend React components to reduce DB strain.

| Variable          | Example     | Visual Representation                       |
| ----------------- | ----------- | ------------------------------------------- |
| `local_price_kes` | KES 180,000 | Strikethrough gray text (Market comparison) |
| `price_kes`       | KES 120,000 | Standard text (Pedie price)                 |
| `sale_price_kes`  | KES 110,000 | Highlighted Red/Accent text (Active promo)  |

**Calculated Badges:**

- If `sale_price_kes` exists: `((price_kes - sale_price_kes) / price_kes) * 100` = "Save X% on Pedie!"
- If comparing to market: `((local_price_kes - effective_price) / local_price_kes) * 100` = "Save X% vs New!"

---

## Category Hierarchy

### Structure

Categories use a parent/child hierarchy with `parent_id` FK:

```
Electronics (root, hidden from nav)
  +-- Smartphones
  +-- Laptops
  +-- Tablets
  +-- Accessories
  +-- Wearables
  +-- Audio
  |     +-- Earphones
  |     +-- Headphones
  |     +-- Speakers
  +-- Gaming
```

"Electronics" is a root category that is **not** shown in navigation — its direct children are the top-level nav items. The `getTopLevelCategories()` function returns only direct children of Electronics.

### Descendant ID Resolution

`getCategoryAndDescendantIds(categoryId)` in `src/lib/data/categories.ts` performs a BFS traversal to collect a parent category and all its descendants. This is used by:

- `getProductFamiliesByCategory()` — fetch products in a category + all subcategories
- `getListings()` — filter listings by category tree (`.in()` operator, not `.eq()`)
- `getDealsListings()` — category-filtered deals

The `.in()` fix (replacing `.eq()`) resolved a bug where collection pages for parent categories (e.g., Audio) showed no products because they only checked the parent ID, not descendants.

### Category Tree Building

`getCategoryTree()` builds a `CategoryWithChildren[]` tree used by the mega-menu and sidebar. It groups categories by `parent_id` and recursively constructs the hierarchy.

---

## Data Flow Summary

```
Product (brand_id -> brands.name + product.name)
  +-- ProductFamily (aggregation with representative + variants)
       +-- -> ProductCard (homepage favorites, category showcase)
       |     links to /products/[slug]
       +-- listings[]
            +-- -> ListingCard (deals, grids, similar listings)
            |     links to /listings/[sku] or external URL
            +-- -> VariantSelector (on product/listing detail pages)
                  client-side state, no network calls

```
