# Application Architecture and Boundaries

**TL;DR**: Pedie enforces a Fat DB, Dumb UI boundary where client components are
decoupled from raw queries, utilizing path-aliased imports, parallelized data
fetchers, and type coercion logic at the generation boundary.

## Directory and Import Boundaries

To maintain a zero-cost clean architectural boundary, a strict separation of
concerns is enforced via absolute path import constraints:

| Alias           | Target Directory   | Rules & Usage                                                            |
| :-------------- | :----------------- | :----------------------------------------------------------------------- |
| `@app-types/*`  | `types/*`          | Shared compiled types and domain schemas. Never scatter types in `src/`. |
| `@components/*` | `src/components/*` | UI elements. Organized by feature or scope.                              |
| `@lib/*`        | `src/lib/*`        | Single shared utility and helper tree. Sub-barrels grouped by domain.    |
| `@data/*`       | `src/lib/data/*`   | **Server-side data fetchers only.** Contains raw Supabase queries.       |

---

## Server Data Fetchers Directory Index

All server-side database access logic resides strictly inside `@data/*` files:

1. **Brands (`src/lib/data/brands.ts`)**: Retrieves active storefront brand
   logs.
2. **Categories (`src/lib/data/categories.ts`)**: Resolves category paths,
   sitemaps, and breadcrumbs.
3. **Offers (`src/lib/data/offers.ts`)**: Resolves PDP data
   (`getStorefrontPDP`), storefront products (`getStorefrontProducts`), related
   models, and raw query fetchers.
4. **Orders (`src/lib/data/orders.ts`)**: Retrieves order histories, transaction
   logs, and details.
5. **Reviews (`src/lib/data/reviews.ts`)**: Resolves ratings and reviews
   aggregates per product.
6. **Search (`src/lib/data/search.ts`)**: Auto-suggestions and full-page
   multi-facet queries.
7. **SEO (`src/lib/data/seo.ts`)**: Resolves JSON-LD structured schema entities.

---

## Architecture Data Flow

Storefront data flows unidirectionally down the stack:

```mermaid
graph TD
    Client[React Client Component] -->|Triggers Action| Action[Server Action / Route Handler]
    Server[React Server Component] -->|Invokes Fetcher| Fetcher[Data Fetcher in @data/*]
    Action -->|Invokes Fetcher| Fetcher
    Fetcher -->|Calls RPC / Views| Supabase[Supabase Database Client]
    Supabase -->|Returns Data| Fetcher
    Fetcher -->|Zod Parsing Output Boundary| Server
    Server -->|Renders| Client
```

---

## Image Resolution Waterfall

To guarantee a valid image is always shown, assets are resolved fallback-style
in this priority:

1. **Offer specific images** (`offers.images` / gallery - if available).
2. **Variant configuration images** (`product_variants.images` / gallery - if
   offer has no images).
3. **Parent model image** (`products.image` - if variant has no images).
4. **Default fallback placeholder** (`products/generic/default.webp` - if all
   tables returned NULL).

---

## Variant Selection & Presentation (Decision 30)

Variant configuration switches (e.g., storage, color, condition) on the product
page are designed to be completely state-based and client-side (Decision 30):

- Clicking color or storage updates local component state to switch the active
  offer view.
- It does **not** trigger page reloads, layout transitions, or browser-history
  pushes.
- The Buy Box, sticky bottom sheet, and pricing summaries update instantly,
  maintaining layout focus.

---

## Type Coercion Checkmate in `supabase.sh`

PostgreSQL returns `numeric` fields as strings in raw API payloads to prevent
rounding errors or javascript floating-point issues. To keep typescript
interfaces safe without writing manual type coercions, `scripts/supabase.sh`
injects parsing rules:

- An internal regex (`moneyRe`) scans the generated schema properties for fields
  containing `price` or `amount`.
- It replaces default Zod validation definitions with:
  `z.coerce.number().nonnegative()`.
- This guarantees all prices and transaction amounts are automatically cast and
  verified as typescript numbers upon entering the application layer.

## See also

- [database.md](database.md) - Postgres triggers, views, and sandbox
  architecture.
- [design.md](design.md) - Design system tokens, styling specifications, and
  viewport isolation.
- [logistics.md](logistics.md) - Checkout steps and payment ledgers.
