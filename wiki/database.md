# Database Architecture and Migration Pipeline

TL;DR: **Database modifications are developed in a local sandbox, and remote
migrations are applied exclusively via the Supabase GitHub App on merge, with
schemas validated through generated Zod validation rules and strict typing.**

## Migration and Type Compilation Flow

Database modifications are compiled bottom-up to maintain strict typing
alignment from PostgreSQL to client-side components:

1. **Migration Creation**: Write a UTC-stamped SQL migration file under
   `supabase/migrations/`.
2. **Local Sync**: Run `bun db sync` or start the local container stack via
   `supabase start` to update the sandbox schema.
3. **Type Generation**: Run `bun db types` to connect to the local instance,
   compile Postgres schemas into TypeScript definitions in `types/supabase.ts`,
   and automatically output corresponding Zod validation models into
   `types/supazod.ts` using `supazod`.
4. **Domain Schemas**: Compose domain validation schemas in domain types files
   (e.g., `types/inventory.ts`, `types/crm.ts`) by extending, omitting, or
   picking from `types/supazod.ts`. Do not declare database types or columns
   manually.

---

## Local Sandbox First

All database schema modifications, seed tasks, and migration tests must occur
strictly against the local Supabase container stack.

- **Push Forbidden**: Using `supabase db push` to push local migrations directly
  to staging or production remote database refs is strictly forbidden.
- **CI/CD Integration**: Remote staging and production database migrations are
  applied exclusively via the Supabase GitHub App integration when code is
  merged into the main branch.

---

## Custom Database Enums

Relational integrity is guarded at the schema level using the following custom
database enums:

- `condition_grade`: `new`, `premium`, `excellent`, `good`, `acceptable`,
  `for_parts`
- `listing_status`: `draft`, `active`, `reserved`, `sold`, `returned`,
  `archived`
- `listing_type`: `standard`, `preorder`, `affiliate`, `referral`
- `order_status`: `pending`, `confirmed`, `processing`, `shipped`, `delivered`,
  `cancelled`, `refunded`
- `transaction_status`: `pending`, `completed`, `failed`
- `payment_method`: `mpesa`, `paypal`
- `promotion_type`: `flash_sale`, `deal`, `clearance`, `featured`, `seasonal`
- `user_role`: `customer`, `admin`, `editor`, `support`

---

## Active State Cascade

To prevent empty categories or brands from rendering on the storefront and
breaking the shopping experience, active state propagates bottom-up. When a
listing is modified, triggers propagate updates up the relational tree:

```
listings (status = 'active' AND quantity > 0)
   ↓ (trg_listings_active_change → update_product_active_status())
products (is_active)
   ↓ (trg_products_active_change → update_brand_active_status() & update_category_active_status())
brands & categories (is_active)
```

- **Product Active Rule**: A product is active if it has at least one active,
  in-stock (`quantity > 0`) listing.
- **Brand Active Rule**: A brand is active if it has at least one active
  product.
- **Category Active Rule**: A category is active if it contains at least one
  active product or has active child subcategories.

---

## Color Resolution PIM

The `resolve_listing_color_fn` trigger on `listings` acts as a self-learning PIM
to map text color names to exact hex values:

1. **Override Mode** (`Space Black :: #403e3d`): Sets `color_hex` to `#403e3d`
   directly without modifying `color_dictionary`.
2. **Teaching Mode** (`Space Black : #403e3d`): Sets `color_hex` and upserts the
   name-to-hex mapping into `color_dictionary`.
3. **Cruising Mode** (`Space Black`): Looks up `color_dictionary` by name-key.
   If found, sets `color_hex`. If not found, sets `color_hex` to NULL so
   administrators can resolve it in the Triage UI.

---

## High-Performance Database Views

We avoid slow client-side parsing of nested JSONB fields or deep relational
mapping by utilizing flattened database views:

1. `vw_admin_products_grid`: Aggregates parent brand, primary category, and
   total/active inventory stock metrics.
2. `vw_admin_listings_grid`: Pre-joins and flattens listings with parent brand,
   category, resolved colors, and trigger-calculated profit margins.

### Image Resolution Fallback Hierarchy

All storefront and admin grid views resolve images using the following sequence:

1. **Primary Asset**: First entry in the listing's own `images` array
   (listing-specific photo gallery).
2. **Fallback Asset**: Parent product's `product_image` (the product's default
   asset) if the listing's specific image array is empty or undefined.

---

## Row-Level Security Rules

Row-Level Security (RLS) is strictly enabled across all tables:

- **Anonymous/Public Users**: Can read active listings, active products, brands,
  and categories.
- **Authenticated Owners**: Can read and insert their own profile data, orders,
  reviews, and transaction status.
- **Administrative Users**: Determined by checking `profiles.role = 'admin'` via
  the database-level helper function `is_admin()`. Bypasses all active filters
  and possesses full read/write capabilities across all domains.

## See also

- [catalog.md](catalog.md) - Catalog triggers and schema mappings.
- [architecture.md](architecture.md) - UI decoupling from raw database rows.
