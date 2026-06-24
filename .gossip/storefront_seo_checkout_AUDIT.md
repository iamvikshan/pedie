# Storefront, SEO, and Checkout Integration Blueprint

This blueprint defines the complete integration strategy for aligning the
Pedie Next.js storefront, structured data (JSON-LD), and checkout pipeline
with the new Schema.org-compliant database graph (`product_groups`, `products`,
`offers`). It covers URL routing architecture, JSON-LD injection points, and
the hybrid Zustand-to-database cart/checkout transition.

---

## 1. Routing and URL Strategy

### 1.1 The ProductGroup / Product Variant Resolution Problem

The current storefront resolves `/products/[slug]` to a single `products` row
(which, in the new schema, becomes a `ProductGroup`). All buyable variants are
resolved via query parameter `?sku=...` pointing to a specific `listings`
(future `offers`) row. This is the correct architectural pattern.

**Decision: ProductGroup slug owns the canonical route. Variants are resolved
via query parameters, not distinct URL segments.**

Rationale:
- **SEO**: Google treats query parameters on the same canonical URL as the same
  page, preventing thin content penalties from hundreds of near-identical
  variant pages. The canonical tag remains `<link rel="canonical" href=
  "https://pedie.co.ke/products/[group-slug]" />`.
- **UX**: Apple.com, Samsung.com, and all major refurbished electronics
  platforms (BackMarket, Swappa) use this pattern. The user selects variant
  dimensions (color, storage) from interactive pickers on a single PDP (Product
  Detail Page), and the URL updates reactively via shallow routing.
- **Crawlability**: Each variant combination generates a unique
  `?variant=[product-slug]` or `?sku=[offer-sku]` parameter that Google can
  discover via internal `<a>` links and JSON-LD `hasVariant` declarations.

### 1.2 New Route Map (Post-Migration)

| Route                       | Resolves To        | Data Source                                                        |
| :-------------------------- | :----------------- | :----------------------------------------------------------------- |
| `/`                         | Homepage           | `vw_storefront_offers` (featured, latest)                          |
| `/shop`                     | Catalog Grid       | `vw_storefront_offers` (paginated, filterable)                     |
| `/shop/[category-slug]`     | Category Grid      | `vw_storefront_offers` filtered by `product_group_categories`      |
| `/products/[group-slug]`    | ProductGroup PDP   | `product_groups` + `products` + `offers` (hierarchical join)       |
| `/deals`                    | Deals Grid         | `vw_storefront_offers` filtered by `is_sale = true`                |
| `/search`                   | Search Results     | `match_product_groups` RPC + `vw_storefront_offers`                |
| `/cart`                     | Cart Page (NEW)    | `carts` + `cart_items` + `offers` (DB-backed)                      |
| `/checkout`                 | Checkout (NEW)     | `carts` + `cart_addresses` + `delivery_zones`                      |
| `/checkout/success`         | Order Confirmation | `orders` + `order_items` + `order_addresses`                       |
| `/auth`                     | Auth Portal        | Supabase Auth                                                      |
| `/account`                  | Account Dashboard  | `people` + `postal_addresses`                                      |
| `/account/orders`           | Order History      | `orders` + `order_items`                                           |
| `/account/orders/[id]`      | Order Detail (NEW) | `orders` + `order_items` + `order_addresses` + `shipments`         |
| `/account/settings`         | Profile Settings   | `people` + `postal_addresses`                                      |
| `/privacy`, `/quality`, ... | Static Pages       | Static content                                                     |

### 1.3 Route-Level Changes Summary

#### 1.3.1 Routes Requiring Refactor

1. **`/products/[slug]` (PDP)**
   - **Current**: Fetches a single `products` row + its `listings` rows.
   - **Target**: Fetches a `product_groups` row, its child `products` (variant
     templates), and each variant's `offers` rows.
   - **Slug resolution**: The `[slug]` parameter resolves to
     `product_groups.slug`. The old `products.slug` column is repurposed as a
     variant-level slug on the new `products` table, used only for internal
     linking and variant identification.
   - **Query parameters**:
     - `?variant=[product-slug]` selects the active variant (Product). If
       absent, the component resolves to the variant with the lowest-priced
       active Offer (the "representative variant").
     - `?sku=[offer-sku]` deep-links to a specific Offer within the selected
       variant. If absent, the representative Offer for that variant is shown.
   - **Shallow routing**: Variant picker interactions (color/storage selectors)
     update the URL via `router.replace()` with `{ scroll: false }` to avoid
     full page reloads. The RSC page receives the new search params and
     re-renders server-side.

2. **`/shop` and `/shop/[slug]` (Catalog Grids)**
   - **Current**: Queries `listings` directly with product joins.
   - **Target**: Queries `vw_storefront_offers` exclusively. The view flattens
     the 3-tier join (`offers` -> `products` -> `product_groups`) into a single
     queryable surface.
   - **Faceted filtering**: Filter parameters (`?brand=apple&storage=128gb&
     condition=excellent`) are applied as WHERE clauses on the view columns.
     The EAV `product_attribute_values` table enables dynamic filter generation
     for non-core attributes (RAM, Network Lock).

3. **`/search`**
   - **Current**: Uses `search_catalog` which queries the legacy `products.fts`
     tsvector.
   - **Target**: Two-phase search pipeline:
     1. **Lexical pass**: Query `product_groups.fts` tsvector with `plainto_
        tsquery()` for exact keyword matches.
     2. **Semantic pass**: If lexical results < threshold, invoke the
        `match_product_groups` RPC with a pre-computed embedding vector for
        approximate nearest neighbor (ANN) search.
     3. **Merge**: Combine results, deduplicate by `product_group_id`, and
        join against `vw_storefront_offers` for the final card grid.

4. **Homepage `/`**
   - **Current**: Calls `get_filtered_listings_json` and `get_category_tree`.
   - **Target**: Replace with:
     - `getFeaturedOffers()` querying `vw_storefront_offers WHERE featured_deal
       = true`.
     - `getLatestOffers()` querying `vw_storefront_offers ORDER BY created_at
       DESC`.
     - `getCategoryTree()` remains unchanged.

#### 1.3.2 New Routes

1. **`/cart` (Dedicated Cart Page)**
   - **Current**: Cart is a client-side Zustand overlay (sidebar drawer). No
     dedicated page route.
   - **Target**: A full-page `/cart` route rendering the DB-backed cart
     contents. The sidebar drawer remains for quick-add UX but links to `/cart`
     for the full editing experience. This follows the EverShop pattern where
     `/cart` is a first-class route.
   - **Route Group**: Lives under `src/app/(store)/cart/page.tsx`.
   - **Auth Requirement**: None. Guest carts are identified by session ID.

2. **`/checkout` (Unified Checkout)**
   - **Current**: Lives at `/account/checkout` inside the authenticated account
     group.
   - **Target**: Moves to `src/app/(store)/checkout/page.tsx` under the store
     layout. The checkout page reads the active DB cart by session ID or user
     ID. Authentication is encouraged but not required until payment submission
     (guest checkout support).
   - **Sub-routes**:
     - `/checkout` renders the shipping -> payment -> review steps.
     - `/checkout/success` renders the order confirmation.

3. **`/account/orders/[id]` (Order Detail)**
   - **Current**: Only `/account/orders` exists (order list).
   - **Target**: Add a detail route that renders shipment milestones, line
     items, order addresses, and transaction history.

#### 1.3.3 Routes Being Deprecated

1. **`/account/checkout`** - Moves to `/checkout` (see above).

### 1.4 Data Fetcher Refactoring Map

The fetcher layer in `src/lib/data/` must be restructured to align with the
new schema entities:

| Current Fetcher File    | Target Fetcher File          | Changes                                                 |
| :---------------------- | :--------------------------- | :------------------------------------------------------ |
| `products.ts`           | `productGroups.ts`          | Rename and refactor to query `product_groups` table.     |
| `listings.ts`           | `offers.ts`                  | Rename and refactor to query `vw_storefront_offers`.     |
| `categories.ts`         | `categories.ts` (unchanged)  | Update junction table from `product_categories` to       |
|                         |                              | `product_group_categories`.                              |
| `reviews.ts`            | `reviews.ts` (updated)       | Reviews FK shifts from `products.id` to                  |
|                         |                              | `product_groups.id`.                                     |
| `orders.ts`             | `orders.ts` (extended)       | Add `getOrderById()` for detail page, add address        |
|                         |                              | snapshot reads.                                          |
| *(new)*                 | `cart.ts`                    | Server-side cart CRUD: `getCart()`, `addToCart()`,        |
|                         |                              | `removeFromCart()`, `updateCartQty()`, `applyCoupon()`.   |
| `search.ts`             | `search.ts` (extended)       | Add semantic search fallback via `match_product_groups`.  |

### 1.5 Key Fetcher: `getProductGroupFamily()`

The primary PDP fetcher replaces `getFamilyBySlug()`:

```typescript
// src/lib/data/productGroups.ts

export async function getProductGroupFamily(
  groupSlug: string,
): Promise<ProductGroupFamily | null> {
  const supabase = await createClient()

  // 1. Fetch the ProductGroup
  const { data: group } = await supabase
    .from("product_groups")
    .select("*, brand:brands!inner(*)")
    .eq("slug", groupSlug)
    .eq("is_active", true)
    .single()

  if (!group) return null

  // 2. Fetch all variant Products under this group
  const { data: variants } = await supabase
    .from("products")
    .select("*")
    .eq("product_group_id", group.id)
    .eq("is_active", true)
    .order("color", { ascending: true })

  if (!variants) return null

  // 3. Fetch all active Offers across all variants
  const variantIds = variants.map(v => v.id)
  const { data: offers } = await supabase
    .from("offers")
    .select("*")
    .in("product_id", variantIds)
    .eq("status", "active")
    .order("checkout_price", { ascending: true })

  if (!offers) return null

  // 4. Structure the hierarchical family
  const variantFamilies = variants.map(variant => ({
    variant,
    offers: offers.filter(o => o.product_id === variant.id),
    representative: selectRepresentativeOffer(
      offers.filter(o => o.product_id === variant.id)
    ),
  }))

  const allOffers = variantFamilies.flatMap(vf => vf.offers)
  const representativeVariant = variantFamilies.find(
    vf => vf.representative !== null
  ) ?? variantFamilies[0]

  return {
    group,
    variants: variantFamilies,
    representativeVariant,
    totalOfferCount: allOffers.length,
    priceRange: {
      min: Math.min(...allOffers.map(o => o.checkout_price)),
      max: Math.max(...allOffers.map(o => o.checkout_price)),
    },
  }
}
```

---

## 2. JSON-LD Schema.org Injection Plan

### 2.1 Current State Assessment

The existing structured data module at `src/lib/seo/structuredData.ts` emits:
- `Product` JSON-LD on the PDP (`/products/[slug]`), treating a single
  Offer row as the Product.
- `Organization` JSON-LD on the root layout.
- `BreadcrumbList` JSON-LD on PDP and category pages.
- `CollectionPage` JSON-LD on category pages.

**Critical gap**: The current `productJsonLd()` function emits a flat
`Product` with a single `Offer`. It does not emit `ProductGroup` or
`hasVariant` declarations, meaning Google cannot discover variant
relationships. This is a significant SEO deficiency for a refurbished
electronics store where variant discovery drives conversions.

### 2.2 Target JSON-LD Architecture

After the Schema.org migration, the structured data output must match the
official Schema.org `ProductGroup` -> `Product` -> `Offer` hierarchy.

#### 2.2.1 PDP Route: `/products/[group-slug]`

The PDP must emit a single `ProductGroup` JSON-LD block containing nested
`hasVariant` Product entries, each with their own `Offer` entries:

```json
{
  "@context": "https://schema.org",
  "@type": "ProductGroup",
  "name": "iPhone 13 Pro",
  "description": "Apple iPhone 13 Pro with ProMotion display...",
  "brand": {
    "@type": "Brand",
    "name": "Apple"
  },
  "image": "https://pedie.co.ke/images/iphone-13-pro.webp",
  "url": "https://pedie.co.ke/products/iphone-13-pro",
  "productGroupID": "pg_abc123",
  "vpiID": ["storage", "color"],
  "aggregateRating": {
    "@type": "AggregateRating",
    "ratingValue": 4.6,
    "reviewCount": 23
  },
  "hasVariant": [
    {
      "@type": "Product",
      "name": "iPhone 13 Pro (128GB, Graphite)",
      "sku": "iphone-13-pro-128gb-graphite",
      "color": "Graphite",
      "storage": "128GB",
      "url": "https://pedie.co.ke/products/iphone-13-pro?variant=iphone-13-pro-128gb-graphite",
      "image": "https://pedie.co.ke/images/iphone-13-pro-graphite.webp",
      "offers": [
        {
          "@type": "Offer",
          "sku": "PDI-IP13P-128-GR-EXC-001",
          "url": "https://pedie.co.ke/products/iphone-13-pro?variant=iphone-13-pro-128gb-graphite&sku=PDI-IP13P-128-GR-EXC-001",
          "priceCurrency": "KES",
          "price": 54999,
          "availability": "https://schema.org/InStock",
          "itemCondition": "https://schema.org/RefurbishedCondition",
          "seller": {
            "@type": "Organization",
            "name": "Pedie"
          }
        },
        {
          "@type": "Offer",
          "sku": "PDI-IP13P-128-GR-GOOD-002",
          "url": "https://pedie.co.ke/products/iphone-13-pro?variant=iphone-13-pro-128gb-graphite&sku=PDI-IP13P-128-GR-GOOD-002",
          "priceCurrency": "KES",
          "price": 49999,
          "availability": "https://schema.org/InStock",
          "itemCondition": "https://schema.org/RefurbishedCondition"
        }
      ]
    },
    {
      "@type": "Product",
      "name": "iPhone 13 Pro (256GB, Sierra Blue)",
      "sku": "iphone-13-pro-256gb-sierra-blue",
      "color": "Sierra Blue",
      "storage": "256GB",
      "offers": []
    }
  ]
}
```

**Key Schema.org properties used**:
- `ProductGroup.vpiID` (Variant Property Identifying IDs): Declares which
  properties define the variant axes. For Pedie, this is always `["storage",
  "color"]` since those are the core variant dimensions on the `products` table.
- `ProductGroup.hasVariant`: Contains an array of `Product` entries.
- `ProductGroup.productGroupID`: The internal group UUID for debugging.
- `Product.offers`: An array of `Offer` entries for that specific variant.

#### 2.2.2 Injection Point Map

| Route                     | JSON-LD Type(s)                              | Data Source                               |
| :------------------------ | :------------------------------------------- | :---------------------------------------- |
| Root Layout               | `Organization`, `WebSite`                    | Static constants from `src/config.ts`     |
| `/products/[group-slug]`  | `ProductGroup` + `BreadcrumbList`            | `getProductGroupFamily()` result          |
| `/shop/[category-slug]`   | `CollectionPage` + `BreadcrumbList`          | Category + paginated offer count          |
| `/shop`                   | `CollectionPage`                             | Total active offer count                  |
| `/deals`                  | `CollectionPage` (offerCatalog)              | Deals-filtered offer count                |
| `/search`                 | `SearchResultsPage`                          | Query string + result count               |
| `/checkout/success`       | `Order` (optional, for merchant tracking)    | Order snapshot                            |

#### 2.2.3 `WebSite` JSON-LD with SearchAction (Root Layout)

Add a `WebSite` JSON-LD block alongside the existing `Organization` block on
the root layout. This enables Google Sitelinks Searchbox:

```json
{
  "@context": "https://schema.org",
  "@type": "WebSite",
  "name": "Pedie",
  "url": "https://pedie.co.ke",
  "potentialAction": {
    "@type": "SearchAction",
    "target": {
      "@type": "EntryPoint",
      "urlTemplate": "https://pedie.co.ke/search?q={search_term_string}"
    },
    "query-input": "required name=search_term_string"
  }
}
```

### 2.3 Updated `structuredData.ts` Function Signatures

The SEO module must be refactored to emit the new hierarchy:

```typescript
// src/lib/seo/structuredData.ts

/** Emits the full ProductGroup + hasVariant + Offer hierarchy for PDP. */
export function productGroupJsonLd(
  group: ProductGroupWithBrand,
  variants: VariantFamily[],
): Record<string, unknown>

/** Emits a single Product with Offers (used inside hasVariant array). */
function variantProductJsonLd(
  groupSlug: string,
  variant: ProductVariant,
  offers: Offer[],
): Record<string, unknown>

/** Emits a single Offer (used inside Product.offers array). */
function offerJsonLd(
  groupSlug: string,
  variantSlug: string,
  offer: Offer,
): Record<string, unknown>

/** Maps internal condition_grade enum to Schema.org ItemCondition URL. */
export function mapConditionToSchemaOrg(
  condition: ConditionGrade,
): string

/** Emits CollectionPage for category and deals grids. */
export function collectionJsonLd(
  category: Category,
  itemCount: number,
): Record<string, unknown>

/** Emits WebSite with SearchAction for sitelinks searchbox. */
export function websiteJsonLd(): Record<string, unknown>

/** Existing: Organization, BreadcrumbList, safeJsonLd remain. */
```

### 2.4 Condition Grade Mapping (Standardized)

| Internal `condition_grade` | Schema.org `itemCondition`                           |
| :------------------------- | :--------------------------------------------------- |
| `new`                      | `https://schema.org/NewCondition`                    |
| `premium`                  | `https://schema.org/RefurbishedCondition`            |
| `excellent`                | `https://schema.org/RefurbishedCondition`            |
| `good`                     | `https://schema.org/RefurbishedCondition`            |
| `acceptable`               | `https://schema.org/UsedCondition`                   |
| `for_parts`                | `https://schema.org/DamagedCondition`                |

---

## 3. Cart and Checkout Transition Plan

### 3.1 Current Architecture (Client-Only)

The current checkout pipeline is entirely client-side:

1. **Bag Store** (`src/lib/bag/store.ts`): A Zustand store persisted to
   `localStorage` via `zustand/middleware/persist`. Stores full Offer row
   snapshots (checkout_price, sku, images, product data) in the client.
2. **Checkout Page** (`src/app/(account)/account/checkout/page.tsx`): A `"use
   client"` page that reads the Zustand store, collects shipping info via local
   state, creates an order via `POST /api/orders`, and initiates payment.
3. **No Guest Support**: The checkout page redirects unauthenticated users to
   `/auth`, making guest checkout impossible.

**Critical vulnerabilities**:
- **Price tampering**: The client sends `checkout_price` values from
  localStorage. A malicious user can modify these values in DevTools before
  submitting the order.
- **Stale inventory**: Between adding an Offer to the bag and submitting
  checkout, the Offer may have been sold. There is no server-side stock
  validation before order creation.
- **Session loss**: Clearing browser storage or switching devices loses the
  entire cart.
- **No coupon support**: The Zustand store has no mechanism for server-side
  coupon validation or discount application.

### 3.2 Target Architecture (Hybrid: Zustand Optimistic + DB Persistent)

The target architecture maintains the responsive UX of client-side state while
enforcing server-side integrity through a database-backed cart.

#### 3.2.1 Architectural Layers

```
Layer 1: Client (Zustand Store)
  - Optimistic UI updates (instant add/remove animations)
  - Local item count badge on the header bag icon
  - Quick-add sidebar drawer

Layer 2: Server Actions (Sync Bridge)
  - addToCart(offerId, qty) -> validates stock, writes to DB
  - removeFromCart(cartItemId) -> deletes from DB
  - updateCartItemQty(cartItemId, qty) -> validates stock, updates DB
  - applyCoupon(code) -> validates coupon, applies discount server-side
  - getCart() -> returns the authoritative cart state from DB

Layer 3: Database (Source of Truth)
  - carts table: session/user-linked cart with computed totals
  - cart_items table: line items referencing offers.id
  - cart_addresses table: checkout-scoped address entries
  - Postgres triggers: auto-compute subtotal, apply coupon discount, 
    validate stock on cart_item INSERT
```

#### 3.2.2 Sync Protocol

The sync protocol ensures the Zustand store and the database cart converge
without blocking the user:

1. **Add to Cart (Optimistic)**:
   - User clicks "Add to Bag" on a storefront card.
   - The Zustand store immediately adds the item (optimistic update).
   - A Server Action `addToCart(offerId, qty)` fires asynchronously.
   - The Server Action validates:
     - Offer exists and `status = 'active'`.
     - Offer `quantity > 0`.
     - No duplicate cart item exists.
   - On success: No client update needed (already optimistic).
   - On failure (sold out, invalid): The Zustand store rolls back the item
     and displays a toast notification ("This item is no longer available").

2. **Page Load (Hydration Reconciliation)**:
   - On the `/cart` or `/checkout` page load (server component), the cart is
     fetched from the database via `getCart()`.
   - The server-rendered cart is the source of truth. The client Zustand store
     rehydrates from the server-provided data, discarding any stale local items.
   - This ensures that if a user opens the store on a different device, they
     see the same cart.

3. **Session Identification**:
   - **Authenticated users**: Cart is linked via `carts.person_id = auth.uid()`.
   - **Guest users**: Cart is linked via `carts.sid`, a UUID stored in an
     HTTP-only cookie (`pedie-sid`) set on the first `addToCart` call.
   - **Session merge on login**: When a guest user authenticates, the Server
     Action merges their session-based cart into their user-based cart.
     Duplicate offers are deduplicated (higher quantity wins).

#### 3.2.3 Cart Server Actions

All cart mutations are implemented as Next.js Server Actions in
`src/lib/actions/cart.ts`:

```typescript
"use server"

export async function addToCart(offerId: string, qty: number = 1) {
  const supabase = await createClient()
  const sessionId = await getOrCreateSessionId()
  const userId = await getAuthenticatedUserId() // nullable

  // 1. Validate offer availability
  const { data: offer } = await supabase
    .from("offers")
    .select("id, checkout_price, quantity, status")
    .eq("id", offerId)
    .eq("status", "active")
    .gt("quantity", 0)
    .single()

  if (!offer) throw new Error("OFFER_UNAVAILABLE")

  // 2. Find or create the cart
  let cart = await findActiveCart(supabase, sessionId, userId)
  if (!cart) {
    cart = await createCart(supabase, sessionId, userId)
  }

  // 3. Insert the cart item (upsert on offer_id)
  const { error } = await supabase
    .from("cart_items")
    .upsert({
      cart_id: cart.id,
      offer_id: offerId,
      qty,
      price: offer.checkout_price,
    }, { onConflict: "cart_id,offer_id" })

  if (error) throw new Error("CART_WRITE_FAILED")

  // 4. Recompute cart totals
  await recomputeCartTotals(supabase, cart.id)

  revalidatePath("/cart")
}
```

#### 3.2.4 Stock Validation Trigger

A database trigger on `cart_items` INSERT/UPDATE ensures real-time stock
validation:

```sql
CREATE OR REPLACE FUNCTION public.trg_validate_cart_item_stock()
RETURNS TRIGGER AS $$
DECLARE
  available_qty integer;
BEGIN
  SELECT quantity INTO available_qty
  FROM public.offers
  WHERE id = NEW.offer_id AND status = 'active';

  IF available_qty IS NULL THEN
    RAISE EXCEPTION 'Offer % is no longer available', NEW.offer_id;
  END IF;

  IF NEW.qty > available_qty THEN
    RAISE EXCEPTION 'Requested quantity % exceeds available stock %',
      NEW.qty, available_qty;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER validate_cart_stock
  BEFORE INSERT OR UPDATE ON public.cart_items
  FOR EACH ROW EXECUTE FUNCTION public.trg_validate_cart_item_stock();
```

#### 3.2.5 Cart Totals Recomputation

Cart totals are recomputed server-side after every cart mutation:

```sql
CREATE OR REPLACE FUNCTION public.recompute_cart_totals(p_cart_id uuid)
RETURNS void AS $$
DECLARE
  v_subtotal numeric;
  v_discount numeric := 0;
  v_shipping_fee numeric;
  v_coupon_code text;
BEGIN
  -- Sum line item prices
  SELECT COALESCE(SUM(ci.price * ci.qty), 0)
  INTO v_subtotal
  FROM public.cart_items ci
  WHERE ci.cart_id = p_cart_id;

  -- Look up coupon discount if applied
  SELECT c.coupon_code INTO v_coupon_code
  FROM public.carts c WHERE c.id = p_cart_id;

  IF v_coupon_code IS NOT NULL THEN
    SELECT
      CASE
        WHEN cp.discount_type = 'percentage'
          THEN ROUND(v_subtotal * (cp.discount_amount / 100), 2)
        WHEN cp.discount_type = 'fixed'
          THEN LEAST(cp.discount_amount, v_subtotal)
        ELSE 0
      END
    INTO v_discount
    FROM public.coupons cp
    WHERE cp.code = v_coupon_code
      AND cp.status = true
      AND (cp.starts_at IS NULL OR cp.starts_at <= now())
      AND (cp.ends_at IS NULL OR cp.ends_at > now());
  END IF;

  -- Look up shipping fee
  SELECT COALESCE(dz.fee_kes, 0)
  INTO v_shipping_fee
  FROM public.carts c
  LEFT JOIN public.delivery_zones dz ON dz.id = c.shipping_zone_id
  WHERE c.id = p_cart_id;

  -- Update the cart
  UPDATE public.carts SET
    subtotal = v_subtotal,
    discount_amount = v_discount,
    shipping_fee = COALESCE(v_shipping_fee, 0),
    grand_total = v_subtotal - v_discount + COALESCE(v_shipping_fee, 0),
    updated_at = now()
  WHERE id = p_cart_id;
END;
$$ LANGUAGE plpgsql;
```

### 3.3 Checkout Flow (Post-Migration)

The checkout flow transitions from a client-only, auth-gated process to a
server-validated, guest-compatible pipeline:

```
[1] /cart (Review Cart)
  -> Server renders DB cart contents
  -> User reviews items, applies coupon code
  -> "Proceed to Checkout" button

[2] /checkout (Shipping + Payment)
  -> Step 1: Shipping Address
     - Authenticated: Pre-fill from postal_addresses (default address)
     - Guest: Empty form, writes to cart_addresses
  -> Step 2: Delivery Zone Selection
     - Server validates selected zone against cart_addresses.address_region
     - Updates carts.shipping_zone_id and recomputes totals
  -> Step 3: Payment Method Selection
     - M-Pesa STK Push or PayPal
  -> Step 4: Order Review & Confirmation
     - Server Action: createOrderFromCart(cartId)
       1. Validates all cart items are still in stock
       2. Reserves stock (UPDATE offers SET quantity = quantity - qty)
       3. Snapshots cart_addresses -> order_addresses
       4. Snapshots cart_items -> order_items (with offer_snapshot JSONB)
       5. Creates orders row with computed totals
       6. Marks cart as completed (status = false)
       7. Returns order ID
  -> Step 5: Payment Execution
     - Initiates M-Pesa STK push or PayPal transaction
     - On success: redirect to /checkout/success?orderId=...

[3] /checkout/success
  -> Displays order confirmation receipt
  -> Clears client-side Zustand bag state
```

### 3.4 Zustand Store Migration

The Zustand bag store transitions from a full data store to a thin
synchronization layer:

| Property        | Current (Full Snapshot)             | Target (Sync Layer)                      |
| :-------------- | :---------------------------------- | :--------------------------------------- |
| `items`         | Full Offer row objects              | `{ offerId, qty }[]` (minimal refs)      |
| `addListing()`  | Pushes full object to array         | Calls `addToCart()` Server Action         |
| `removeListing` | Filters array by ID                 | Calls `removeFromCart()` Server Action    |
| `clearBag()`    | Sets items to `[]`                  | Calls `clearCart()` Server Action         |
| `getTotal()`    | Sums client `checkout_price`        | Reads `cart.grand_total` from server      |
| `isOpen`        | Controls sidebar drawer             | Unchanged (pure UI state)                |
| Persistence     | `localStorage` via `zustand/persist`| HTTP-only `pedie-sid` cookie + DB        |

### 3.5 Guest Session Management

```typescript
// src/lib/session.ts

import { cookies } from "next/headers"
import { randomUUID } from "crypto"

const SESSION_COOKIE = "pedie-sid"
const SESSION_MAX_AGE = 60 * 60 * 24 * 30 // 30 days

export async function getOrCreateSessionId(): Promise<string> {
  const cookieStore = await cookies()
  let sid = cookieStore.get(SESSION_COOKIE)?.value

  if (!sid) {
    sid = randomUUID()
    cookieStore.set(SESSION_COOKIE, sid, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: SESSION_MAX_AGE,
      path: "/",
    })
  }

  return sid
}
```

### 3.6 Cart Merge on Authentication

When a guest user logs in, their session cart must be merged into their
authenticated cart:

```typescript
// Called inside the auth callback handler
export async function mergeGuestCart(userId: string) {
  const supabase = await createClient()
  const sid = await getSessionId()
  if (!sid) return

  // Find guest cart
  const { data: guestCart } = await supabase
    .from("carts")
    .select("id")
    .eq("sid", sid)
    .is("person_id", null)
    .eq("status", true)
    .single()

  if (!guestCart) return

  // Find or create user cart
  let userCart = await findCartByUserId(supabase, userId)
  if (!userCart) {
    // Simply claim the guest cart
    await supabase
      .from("carts")
      .update({ person_id: userId })
      .eq("id", guestCart.id)
    return
  }

  // Merge: move guest cart items into user cart (skip duplicates)
  const { data: guestItems } = await supabase
    .from("cart_items")
    .select("offer_id, qty")
    .eq("cart_id", guestCart.id)

  for (const item of guestItems ?? []) {
    await supabase
      .from("cart_items")
      .upsert({
        cart_id: userCart.id,
        offer_id: item.offer_id,
        qty: item.qty,
        price: 0, // will be recomputed
      }, { onConflict: "cart_id,offer_id" })
  }

  // Delete the guest cart
  await supabase.from("carts").delete().eq("id", guestCart.id)

  // Recompute user cart totals
  await recomputeCartTotals(supabase, userCart.id)
}
```

---

## 4. Implementation Priority and Dependency Graph

The following execution order respects data dependencies:

```
Phase 1: Database Migration (prerequisite for all)
  [1.1] Create product_groups table + migrate products data
  [1.2] Create new products (variants) table + populate from listings
  [1.3] Create offers table + migrate listings data
  [1.4] Create cart tables (carts, cart_items, cart_addresses)
  [1.5] Create coupons table
  [1.6] Create order_addresses table
  [1.7] Create vw_storefront_offers view
  [1.8] Create vw_admin_inventory_grid view
  [1.9] Install triggers (pricing, stock validation, cart totals)
  [1.10] Run bun db types to regenerate TypeScript definitions

Phase 2: Type System and Fetcher Layer
  [2.1] Update types/inventory.ts with new Zod schemas
  [2.2] Create src/lib/data/productGroups.ts
  [2.3] Rename/refactor src/lib/data/listings.ts -> offers.ts
  [2.4] Create src/lib/data/cart.ts
  [2.5] Create src/lib/actions/cart.ts (Server Actions)
  [2.6] Create src/lib/session.ts (guest session management)
  [2.7] Update src/lib/data/search.ts (semantic search)

Phase 3: SEO Layer
  [3.1] Refactor src/lib/seo/structuredData.ts
  [3.2] Add productGroupJsonLd(), websiteJsonLd()
  [3.3] Update PDP page to emit ProductGroup JSON-LD
  [3.4] Add WebSite JSON-LD to root layout

Phase 4: Storefront Routes
  [4.1] Refactor /products/[slug] PDP for 3-tier data model
  [4.2] Refactor /shop and /shop/[slug] to use vw_storefront_offers
  [4.3] Refactor homepage fetchers
  [4.4] Refactor /deals to use offers view
  [4.5] Create /cart route
  [4.6] Move /account/checkout -> /checkout
  [4.7] Create /account/orders/[id] detail route

Phase 5: Cart and Checkout Migration
  [5.1] Refactor Zustand bag store to thin sync layer
  [5.2] Implement cart sidebar drawer -> Server Action bridge
  [5.3] Implement /checkout server-validated flow
  [5.4] Implement guest session management
  [5.5] Implement cart merge on authentication
  [5.6] Update /api/orders to create orders from DB cart
```

---

## 5. Risk Assessment

| Risk                                      | Severity | Mitigation                                              |
| :---------------------------------------- | :------- | :------------------------------------------------------ |
| Data loss during product -> product_group  | Critical | Run migration in a transaction with rollback on failure. |
| migration                                 |          | Test on local sandbox before remote deployment.          |
| Broken SEO rankings from URL changes      | High     | Canonical URLs remain `/products/[slug]` - unchanged.    |
|                                           |          | Only query parameters change. No 301 redirects needed.   |
| Cart sync race conditions                 | Medium   | Database-level stock validation trigger prevents over-   |
|                                           |          | selling. Optimistic UI rolls back on Server Action fail. |
| Guest cart accumulation (abandoned carts)  | Low      | pg_cron job to purge carts where `updated_at < now() -   |
|                                           |          | interval '30 days'` and `status = true`.                 |
| Zustand hydration mismatch during SSR     | Medium   | Continue using `skipHydration: true` pattern. The cart    |
|                                           |          | page is server-rendered from DB; Zustand is secondary.   |
