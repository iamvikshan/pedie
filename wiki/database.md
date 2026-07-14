> [!CAUTION]
>
> STALE: DO NOT READ OR RELY ON THIS FILE.

# Database Architecture and Migration Pipeline

**TL;DR**: Database modifications are developed in a local sandbox, and remote
migrations are applied exclusively via the Supabase GitHub App on merge, with
schemas validated through generated Zod validation rules and strict typing.

## Migration and Type Compilation Flow

Database modifications are compiled bottom-up to maintain strict typing
alignment from PostgreSQL to client-side components:

1. **Migration Creation**: use `bun db:mg <migration_name>` to write a
   UTC-stamped SQL migration file under `supabase/migrations/`.
2. **Local Sync**: Run `bun db start` (or reset using `bun db:reset`) to start
   the local container stack and apply migrations, keeping the local sandbox
   schema updated.
3. **Type Generation**: Run `bun db types` to connect to the local instance,
   compile Postgres schemas into TypeScript definitions in `types/supabase.ts`,
   and automatically output corresponding Zod validation models into
   `src/schemas/supazod.ts` using `supazod`.
4. **Domain Schemas**: Compose domain validation schemas in domain schemas files
   (e.g., `src/schemas/offers.ts`) by extending, omitting, or picking from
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

## Custom Database Enums

Relational integrity is guarded at the schema level using the following custom
database enums:

- `user_role`: `customer`, `admin`, `editor`, `support` (defined in
  [20260707103445_04_tables.sql:9](file:///workspaces/pedie/supabase/migrations/20260707103445_04_tables.sql#L9))
- `offer_status`: `draft`, `active`, `reserved`, `sold`, `returned`, `archived`
  (defined in
  [20260707103445_04_tables.sql:7](file:///workspaces/pedie/supabase/migrations/20260707103445_04_tables.sql#L7))
- `offer_type`: `standard`, `preorder`, `consignment` (defined in
  [20260707103445_04_tables.sql:12](file:///workspaces/pedie/supabase/migrations/20260707103445_04_tables.sql#L12))
- `condition_grade`: `new`, `premium`, `excellent`, `good`, `acceptable`,
  `for_parts` (defined in
  [20260707103445_04_tables.sql:17](file:///workspaces/pedie/supabase/migrations/20260707103445_04_tables.sql#L17))
- `cart_status`: `active`, `converted`, `abandoned` (defined in
  [20260707103445_04_tables.sql:22](file:///workspaces/pedie/supabase/migrations/20260707103445_04_tables.sql#L22))
- `order_status`: `payment_due`, `processing`, `in_transit`, `delivered`,
  `cancelled`, `problem`, `returned` (defined in
  [20260707103445_04_tables.sql:27](file:///workspaces/pedie/supabase/migrations/20260707103445_04_tables.sql#L27))

---

## Storefront Visibility and Active Filtering

To prevent empty categories, deactivated brands, or unavailable variants from
rendering on the storefront and breaking the shopping experience, active state
filters are enforced dynamically at the query and RLS policy layers instead of
propagating bottom-up via triggers.

- **Storefront PLP View (`vw_storefront_plp`)**: Filters out any products where:
  - The offer status is not `active` or quantity is 0 or less.
  - The parent product variant `is_active` is false.
  - The associated brand `is_active` is false (if a brand is assigned).
- **Row-Level Security (RLS) policies**: Enforce similar constraints:
  - `product_variants`: Public can select variants ONLY IF `is_active = true`
    AND the parent `products.is_active = true` (defined in
    [20260707103448_05_policies.sql](file:///workspaces/pedie/supabase/migrations/20260707103448_05_policies.sql)).
  - `offers`: Public can select offers ONLY IF `status = 'active'`,
    `quantity > 0`, and both parent product_variants and grandparent products
    are active (defined in
    [20260707103448_05_policies.sql](file:///workspaces/pedie/supabase/migrations/20260707103448_05_policies.sql)).

---

## Image Resolution Fallback Hierarchy

The image fallback logic resides at the application utility layer in
[asset.ts](file:///workspaces/pedie/src/lib/utils/asset.ts) (specifically the
`resolveItemImages()` function), which resolves images sequentially:

1. **Primary Asset**: First entry in the offer's own `images` array
   (offer-specific photo gallery).
2. **Fallback Asset**: Parent product's `images` if the offer's specific image
   array is empty or undefined.

---

## High-Performance Database Views

We avoid slow client-side parsing of nested JSONB fields or deep relational
mapping by utilizing flattened database views:

1. `vw_storefront_plp`: Pre-joins and flattens active, in-stock offers with
   parent variant details, products, and brands (defined in
   [20260707103455_07_views.sql](file:///workspaces/pedie/supabase/migrations/20260707103455_07_views.sql)).
2. `vw_admin_inventory_grid`: Product-level aggregate exposing total variants,
   active offers, physical stock levels, and capital investment metrics (defined
   in
   [20260707103455_07_views.sql](file:///workspaces/pedie/supabase/migrations/20260707103455_07_views.sql)).
3. `vw_admin_products_grid`: Product variant-level aggregate exposing stock
   levels and checkout price spreads (defined in
   [20260707103455_07_views.sql](file:///workspaces/pedie/supabase/migrations/20260707103455_07_views.sql)).

---

## Row-Level Security Rules

Row-Level Security (RLS) is strictly enabled across all tables:

- **Anonymous/Public Users**: Can read active offers (`vw_storefront_plp`),
  active product variants, products, brands, and categories.
- **Authenticated Owners / Anonymous Session Holders**: Can read and modify
  their own profile data, address book, and shopping carts (using secure HTTP
  session IDs parsed from request headers).
- **Administrative Users**: Determined by checking `profiles.role = 'admin'` via
  the database-level helper function `is_admin()` (defined in
  [20260707103445_04_tables.sql](file:///workspaces/pedie/supabase/migrations/20260707103445_04_tables.sql)).
  Bypasses all active filters and possesses full read/write capabilities across
  all domains.

## See also

- [catalog.md](catalog.md) - Catalog triggers and schema mappings.
- [architecture.md](architecture.md) - UI decoupling from raw database rows.
- [logistics.md](logistics.md) - Order lifecycle and fulfillment documentation.
