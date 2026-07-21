# SEO Strategy

**TL;DR**: **Structured data is emitted from DB views (`vw_*_seo_jsonld`), never
hand-composed in TypeScript.** Every storefront page has a canonical URL, valid
schema.org markup, absolute CDN image URLs, and `constructMetadata()`-generated
meta tags. Content-authority pages (Phase 11a) and the Google Merchant Center
feed (Phase 6) are the next revenue-relevant deliverables; Kenya-specific
signals (`LocalBusiness`, `hreflang="en-KE"`, Google Business Profile) are
awaiting real address data.

## Live: Structured Data (schema.org)

All JSON-LD is emitted from DB views, so the app is a thin pass-through and
there is no TS-side schema drift.

- Global `@graph` — `Organization` + `WebSite` (with `SearchAction`). Source:
  `supabase/migrations/20260720120000_fix_seo_jsonld_graph_and_ratings.sql`
  (view `vw_global_seo_jsonld`). Rendered by `src/app/layout.tsx`.
- Product Detail Page — `ProductGroup` with `hasVariant`, per-variant `Offer`
  nodes, `AggregateRating` when approved reviews exist. Source view
  `vw_product_seo_jsonld`. Rendered by
  `src/app/(store)/products/[slug]/_components/product-page-layout.tsx`.
- Category page — `CollectionPage` with `BreadcrumbList` and `mainEntity`
  `ItemList`. Source view `vw_category_seo_jsonld`. Rendered by
  `src/app/(store)/shop/[slug]/page.tsx`.
- Order confirmation — schema.org `Order`. Source view `vw_order_seo_jsonld`.
  Rendered by `src/app/(checkout)/checkout/confirmation/page.tsx`.
- All image fields resolved to absolute CDN URLs by the DB helper `asset_url()`
  (Decision 51). Consumers never handle CDN prefixes in TypeScript.

## Live: Fundamentals

- `constructMetadata()` — the only path for per-page metadata (title,
  description, canonical, OpenGraph, Twitter). Source: `src/lib/seo/metadata.ts`.
- Open Graph — `type: website`, `locale: en_KE`, `siteName: Pedie`. Source:
  `src/app/layout.tsx`.
- Twitter card — `summary_large_image`.
- Sitemap — home, `/shop`, `/search`, categories (with `lastModified`),
  products. Source: `src/app/sitemap.ts`.
- robots — `index: true, follow: true` on production; staging hostnames serve
  `noindex` per Decision 50.
- Search bar — WAI-ARIA `combobox` with `aria-controls`/`aria-activedescendant`
  bound to the listbox only when open. Accessibility signal for the crawler and
  a Core Web Vitals surface for AT users.

## Batch 2b: Collection Pages As Canonical URLs

Collections become first-class destinations under `/shop/collection/[slug]`,
mirroring `/shop/[slug]` (category).

- DB view `vw_collection_seo_jsonld` — `CollectionPage` + `BreadcrumbList` +
  `mainEntity` `ItemList`, matching the category view shape.
- Per-collection metadata via `generateMetadata`, canonical
  `https://pedie.tech/shop/collection/[slug]`, OG image (from the collection
  hero or the first item image).
- Rendered dynamically like the category route (the page reads the session
  cookie). Collection slugs are enumerated for crawlers in the sitemap, not via
  `generateStaticParams`.
- Sitemap gains active collections with `lastModified` from `col.updated_at`.
  `changeFrequency` is `daily` for `flash_sale` type collections and `weekly`
  otherwise.
- The legacy `/deals` route is deleted (Decision 49 tightening — every footer
  link resolves). Its former target is the `hot-deals` collection at
  `/shop/collection/hot-deals`.

## Near-Term Roadmap

### Phase 11a — Content authority (highest SEO leverage)

- Grading system + "Refurbished vs Ex-UK vs Used" hub — owns the Kenyan buyer
  vocabulary; feeds internal linking to PDPs.
- FAQ hub — `FAQPage` schema (rich-results eligible).
- About / Contact / Shipping / Track order — kills 404 footer links and adds
  `LocalBusiness` schema to the global `@graph` (needs real Pedie address,
  phone, opening hours before it can ship).
- 50-point inspection charter + IMEI verification page — E-E-A-T differentiation.

### Phase 6 — SEO / commerce feeds cleanup (post-admin)

- Google Merchant Center feed `/api/feed/google-merchant` — Shopping ads.
- Meta Commerce catalog — consumes the GMC output.
- Individual schema.org `Review` markup per PDP (blocked on Phase 7 review
  submission).
- Canonical audit on parameterised URLs — normalise sort/filter permutations,
  `noindex` the low-value ones (e.g. `?sort=price-desc`).

### Phase 9 — Advanced storefront

- PWA manifest — mobile install signal.
- LCP image preload on PDP and PLP hero.
- Fuzzy search + typo tolerance.

### Phase 12 — Payments

- `acceptedPaymentMethod` on `Organization` — M-Pesa, PayPal, live financing
  partners.

## Kenya-Specific Signals

- `LocalBusiness` in the global `@graph` — awaiting real Pedie address, phone,
  geo, opening hours.
- Proper `hreflang="en-KE"` HTTP header (currently only via `openGraph.locale`).
- Google Business Profile — deploy-side setup, not code.
- Backlink strategy — Techweez, PC Tech Mag, Techmoran; Kenyan tech forums.

## Measurement

- Google Search Console — deploy-side.
- Vercel Speed Insights — imported in `src/app/layout.tsx` (Core Web Vitals).
- Keyword rank tracking — tool of choice (Ahrefs / Semrush / free
  alternatives).

## Blocked / Dependencies

- `LocalBusiness` details — real Pedie address, phone, opening hours.
- Individual `Review` markup — Phase 7 (review submission unlocks it).
- GMC feed — Phase 8 admin (stock and product-ID stability required).

## See also

- [architecture.md](architecture.md) — Directory boundaries, data flow, import
  map rules.
- [catalog.md](catalog.md) — Product hierarchy and Schema.org vocabulary.
- [design.md](design.md) — Design system tokens driving on-page UX signals.
- [roadmap.md](roadmap.md) — Phased milestones this strategy is anchored to.
