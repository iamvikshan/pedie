# Database Architecture and Migration Pipeline

**TL;DR**: Database modifications are developed in a local sandbox, and remote
migrations are applied exclusively via the Supabase GitHub App on merge, with
schemas validated through generated Zod validation rules and strict typing.

## Migration and Type Compilation Flow

Database modifications are compiled bottom-up to maintain strict typing
alignment from PostgreSQL to client-side components:

1. **Migration Creation**: Use `bun db:mg <migration_name>` to write a
   UTC-stamped SQL migration file under `supabase/migrations/`.
2. **Local Sync**: Run `bun db start` (or reset using `bunx supabase db reset`)
   to start the local container stack and apply migrations, keeping the local
   sandbox schema updated.
3. **Type Generation**: Run `bun db types` to connect to the local instance,
   compile Postgres schemas into TypeScript definitions in `types/supabase.ts`,
   and automatically output corresponding Zod validation models into
   `src/schemas/supazod.ts` using `supazod`.
4. **Domain Schemas**: Compose domain validation schemas (e.g.,
   `src/schemas/offers.ts`) by extending, omitting, or picking from
   `src/schemas/supazod.ts`. Do not declare database types or columns manually.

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

## Relational Integrity & Schema Details

- **Custom Enums**: Relational values are restricted at the database level via
  custom PG enums: `user_role`, `offer_status`, `offer_type`, `condition_grade`,
  and `order_status`.
- **Order Items Total Price**: The column `total_price` in the `order_items`
  table is a generated storage column, defined as:
  `total_price NUMERIC(12, 2) GENERATED ALWAYS AS (unit_price * quantity) STORED`.
- **Attribute Access Grants**: Client/storefront filters query attribute
  dictionary tables. The database grants explicit select permissions on these
  tables to support filters:
  `GRANT SELECT ON public.attributes, public.attribute_options, public.product_attribute_values TO anon, authenticated;`

---

## Active Triggers List

The system relies on Postgres triggers to enforce business logic and transaction
integrity:

1. **`trg_protect_profiles_privileged_columns`**: Restricts editing profile
   roles/status to administrative users.
2. **`on_auth_user_created`**: Synchronizes Supabase Auth registrations directly
   to the `public.profiles` table.
3. **`trg_validate_active_order_item_stock`**: BEFORE INSERT/UPDATE on
   `order_items`; validates order is in `draft` status and clamps item quantity
   to available stock limits.
4. **`trg_reduce_stock_on_order_conversion`**: Reduces offer inventory levels
   when an order transitions from `draft` to `payment_due`.
5. **`trg_restore_stock_on_order_cancel`**: Automatically restores active stock
   quantities if an order is cancelled or items are returned.
6. **`trg_increment_discount_uses_on_order`**: Tracks discount code usage
   counters when orders are successfully converted.
7. **`trg_decrement_discount_uses_on_order_cancel`**: Recovers promotion usage
   counts back if an order is cancelled.
8. **`trg_generate_variant_slug`**: Auto-generates clean variant URL slugs based
   on brand, name, color, and storage.
9. **`trg_cascade_variant_slug_on_group_update`**: Cascades slug regenerations
   down to variants if the parent model name changes.
10. **`trg_handle_order_payment_state_transition`**: Governs transaction logging
    and order status updates on payment callback events.
11. **`trg_check_discount_expiry`**: Disables expired discounts automatically
    before queries are run.
12. **Timestamp update triggers**: Enforce automatic `updated_at` modifications
    on all primary tables.

---

## High-Performance Database Views

Relational joins and structural JSON-LD schemas are compiled at the database
layer via views:

1. **`vw_storefront_plp`**: Flattens product variant and brand metadata with
   active, in-stock offer pricing for storefront grids.
2. **`vw_homepage_collections`**: Groups featured offers and custom categories
   for the storefront homepage.
3. **`vw_storefront_active_order_items`**: Pre-joins current active order items
   with catalog descriptions and primary product photos.
4. **`vw_active_order_totals`**: Dynamic, server-invoked view aggregating active
   order financials (subtotal, shipping, discount, deposit, balance).
5. **`vw_product_reviews_stats`**: Computes average ratings and total counts per
   product model.
6. **SEO JSON-LD Views**: Pre-format Schema.org compliant JSON payloads:
   - `vw_product_seo_jsonld`
   - `vw_category_seo_jsonld`
   - `vw_order_seo_jsonld`
   - `vw_global_seo_jsonld`
7. **Admin Grid Views**:
   - `vw_admin_inventory_grid` (model aggregates and capital metrics)
   - `vw_admin_products_grid` (variant aggregate list)

---

## Row-Level Security (RLS) Rules

RLS is strictly enforced on all public tables:

- **Anonymous / Public**: Can read active offers (`vw_storefront_plp`), active
  variants, products, brands, and categories.
- **Authenticated Owners / Anonymous Sessions**: Can read and modify their own
  profile details, addresses, and order records (bound by secure HTTP session
  cookies).
- **Administrative Users**: determined by the database helper function
  `is_admin()` which queries `profiles.role = 'admin'`. Grants complete access
  across all namespaces.

---

## Performance Indexes

High-throughput indexes optimize query execution planning:

- **Full-Text & Vectors**:
  - `idx_products_embedding_hnsw`: Optimize vector cosine similarity matches on
    product embeddings.
  - `idx_products_name_trgm`: Fuzzy matching indices on product names.
- **Foreign Keys**: Index parent relations on `categories`, `product_variants`,
  `offers`, `attribute_options`, `product_attribute_values`, `orders`, and
  `order_items`.
- **Conditional Filters**:
  - `idx_offers_active_filter`: Indexes available quantities ONLY for active
    offers.
  - `idx_postal_addresses_default`: Indexes users' primary default address maps.
- **Sessions & Tracking**: Index `orders.sid` (guest session tracking) and
  orders user/status combos.

## See also

- [catalog.md](catalog.md) - Catalog triggers and schema mappings.
- [architecture.md](architecture.md) - UI decoupling from raw database rows.
- [logistics.md](logistics.md) - Order lifecycle and fulfillment documentation.
