---
type: Reference
title: The type boundary — how database facts become typed client data
description:
  Where schemas come from, why hand-written ones are the exception rather than
  the rule, how numerics survive PostgREST, and why a parse failure must be
  loud. The rules that keep three clients agreeing with one database.
tags: [types, schemas, supazod, zod, effect, rpc, boundary, database]
---

# The type boundary

**Status:** blueprint agreed 2026-08-06, executed in stages. Stage 1 (numeric
coercion) shipped with this document.

Pedie has three clients — Next.js, KMP, WhatsApp — reading one database. The
database is the only place a fact is allowed to live, so the interesting
question is not "what type is this in TypeScript" but **"at what point does a
row stop being unknown bytes and start being a fact the client may trust."**
That point is the parse, and everything here is about making it trustworthy.

## The pipeline

```
PostgreSQL              RPCs return SETOF <view>; numerics are numeric(12,2)
   │
   ▼  Supabase MCP / CLI
types/supabase.ts       the Database type. RPC returns are honest only when the
   │                    function returns a view or composite; `json` lands as Json
   ▼  bun scripts/db/supazod.ts
src/schemas/supazod.ts  generated Zod row + RPC schemas, numerics coerced
   │
   ▼  the data layer
a parse                 THE boundary. Past here the data is typed and trusted.
```

TypeScript is not what makes the data safe — the generated types describe what
the database _claims_. The **parse** is what makes it true, which is why a
schema that is subtly wrong is more dangerous than no schema at all.

## Numerics across the JSON boundary, and why the fix is not a word list

PostgREST 14.5 uses PostgreSQL JSON aggregation for ordinary responses, emitting
`numeric` values as **JSON numbers** rather than precision-preserving strings.
However, `numeric` fields can still arrive as strings from custom JSON payloads
or RPC shapes.

The generator used to fix this with a name heuristic — any field matching
`price` or `amount` became `z.coerce.number()`. That is guessing, and it failed:
`msrp` is money, matched nothing, and stayed `z.number()`. There are **44
`numeric` columns** in `public` and the heuristic covered a fraction of them.

The failure mode is what makes this severe. A wrong schema does not throw
somewhere visible; `.parse()` fails, the fetcher's `catch` returns `[]`, and the
page renders **empty with a console line**. It looks exactly like a broken view.
`msrp` was one migration away from doing that to the whole PLP, because the
offer card had just promoted it to a card-facing column.

**So coercion no longer asks what a column is called.** Every top-level
`field: z.number()` line in the generated schemas becomes `pgNumber()` (or
`pgNonnegativeNumber()` for money-named fields):

- `coerceNumericString` converts only non-empty trimmed strings via `Number(v)`
  before `z.number()` — unlike `z.coerce.number()`, which silently turns `""`,
  `"   "`, and `false` into `0` and `true` into `1`, `pgNumber()` rejects
  blanks, booleans, `NaN`, and `"1e309"` (`Infinity`);
- coercing a number that is already a number is a no-op;
- coercing a string when a payload or RPC sends one provides boundary tolerance
  without claiming precision preservation;
- `.nullable()` and `.optional()` wrap `pgNumber()` / `pgNonnegativeNumber()`,
  so `null` and `undefined` still short-circuit;
- the regex transform targets indented `field: z.number()` lines regardless of
  nesting depth (including fields inside generated RPC return arrays), leaving
  only inline/same-line expressions untouched.

The substring heuristic (`price|amount|msrp|cost|fee|margin|subtotal|value`,
excluding `*id*`) survives for one narrower job: adding `.nonnegative()` to
fields that are money. That is a **constraint**, not a conversion, and it is
additive — so a name the list misses is now merely less constrained, never
unparseable.

> Long term, `.nonnegative()` belongs in the database as a `CHECK`, where
> `offers_sale_price_check` already puts it. A client re-asserting a constraint
> the database already enforces is duplication; a client inventing one the
> database does not enforce is a lie. Neither is worth much — the conversion is
> the part that had to be right.

## Where schemas come from

**Generated is the default. Hand-written is a declared exception.**

An RPC that returns `SETOF <view>` gets a fully typed schema for free, because
the view's row type is real to Postgres and therefore real to codegen.
`get_filtered_products` already works this way and needs no hand-written schema.

### Prefer synthetic VIEWS to composite TYPES

Both make an RPC return typed, and views win on every axis that matters:

|                 | view                      | composite type                                 |
| --------------- | ------------------------- | ---------------------------------------------- |
| Add a column    | `CREATE OR REPLACE`       | drop the type **and every dependent function** |
| RLS             | `security_invoker = true` | none                                           |
| Column exposure | enumerated explicitly     | a rowtype is a wildcard                        |

<!-- coderabbit-ai-generated:v1 -->

<!-- coderabbit-ai-generated-section:v1:943581ec798f4402219298ebdc20ff5563c3a86ddfe0cbbd7e287c23f2a3be91 -->

A composite embedding `public.offers[]` includes every column of the table,
including `landed_cost`. Public readers can already select `landed_cost`
directly from `public.offers` on rows allowed by the public read policy.
Row-level security filters rows, while column access is governed by grants. A
view with an explicit column list avoids adding new table columns to its own
output automatically.

<!-- /coderabbit-ai-generated:v1 -->

### The exceptions, and why they are real

"Zero hand-written schemas" is not reachable, and pretending otherwise just
hides which ones are load-bearing. A payload needs a hand-written schema when it
is **not tabular**:

- **`get_facet_counts`** returns a map keyed by dynamic values — brand slugs,
  colour families. No view or composite can express "object with arbitrary
  keys", and it is parameterised by the active filters, so it cannot be a view
  at all.
- **`get_pdp_data`** is a tree: product → variants → offers. `SETOF` would
  flatten it and push reassembly into the client, which is the client-side logic
  this architecture exists to prevent.
- **`get_offer_siblings`** (`offerSiblingSchema` in `src/schemas/offers.ts`)
  returns an object (`{ units, remaining, more }`) where each unit is a flat
  offer enriched with variant fields (`color`, `storage`, `specs`) rather than a
  tabular `SETOF <view>`.
- **`collections.promo`** (`promoPayloadSchema` in
  `src/app/(store)/_components/promo-card.tsx`, consumed by
  `collection-rail-section.tsx`) is an **interim declared exception** while
  `collections.promo` remains a `jsonb` column enforced by
  `collections_promo_shape` and `collections_promo_kind_paired` in SQL. The
  follow-up SQL migration will replace those two constraints with typed columns
  (preserving the `update_collections_updated_at` trigger, `security_invoker` on
  `vw_homepage_collections` and `vw_storefront_collections`, and regenerating
  `select("*")` types/schemas) so the hand-written promo schema can be deleted.

Every such schema must compose from generated pieces
(`publicOffersRowSchema.shape.x`) rather than restating primitives, and must be
registered so the exception is countable.

## A parse failure is an incident, not an empty list

Today a fetcher does:

```ts
try { return schema.parse(data) } catch { console.error(...); return [] }
```

An empty array is indistinguishable from "no results". The shopper sees an empty
grid, the page returns 200, and nothing pages anyone. **A schema mismatch means
the database and the client disagree about reality** — that is not a state to
render, it is a state to fail on.

The replacement is a validating Effect boundary: parse inside the pipeline and
fail with a `ValidationError` carrying the RPC name, the schema name and the
offending payload, logged with structured context (Principle 13).

One correctness note for whoever writes it: type the schema parameter as
`z.ZodType` and return `z.infer<S>`. A signature like
`S extends { parse: (d: unknown) => unknown }` returning
`ReturnType<S["parse"]>` infers `unknown` at every call site, which erases the
typing the abstraction exists to provide.

## Stage 2 decisions (settled 2026-08-06)

The regen left 29 type errors. Three of them were the compiler surfacing a
product question nobody had answered, so they were decided rather than typed
around. Recorded here because "make the error go away" would have invented
different answers silently.

### `fetchStorefrontProducts` is deleted; the grid goes through the RPC

It selected `vw_storefront_plp` directly and re-implemented filtering that
`get_filtered_products` already does — but without the pagination clamps, the
collection publication window, or offer-level membership. Two filter
implementations drifting apart is precisely how `collection_product_ids` ended
up carrying a duplicate copy of a broken `OR` chain.

One consequence to carry: the RPC clamps `p_limit` to 100. Any caller wanting
more must page, which is the correct answer anyway.

### `getAllStorefrontProductSlugs` needs a view, not client dedupe

The sitemap wants one URL per product; the card view now yields one row per
`(product, offer_type)`, so it emitted 11 rows for 5 products. Deduplicating in
the client would put a `DISTINCT` in TypeScript, and PostgREST cannot express
one.

A small `vw_sitemap_products` — products having at least one LISTABLE offer —
solves both that and a second bug: a product whose every offer is sold out
(Galaxy A17 4G/5G today) is currently sitemapped to a PDP with nothing to buy.

### `getRelatedStorefrontProducts`: one card per product, cheapest offer

The engine behind "related" does not exist yet — it is
`same category, not this product, limit 4`, and it stays that way. The only real
constraint is that per- offer cards must not turn it into four cards of two
products, and that fixing that must not become a query per product.

`DISTINCT ON (product_id)` over `vw_offer_cards` ordered by `sale_price` gives
one card per product in a single query. Cheapest of any type, because with no
ranking signal the lowest price is the only defensible ordering — not because it
is right, but because it is honest about being arbitrary.

### The rename finishes here

`get_pdp_data`'s jsonb `price` key and `get_offer_siblings`' output column are
the last of the old vocabulary. They were deferred because renaming an output
contract without its consumers breaks them instantly — and this pass touches
every consumer, so the reason to defer has expired. Half-renamed vocabulary is
what caused the original confusion; leaving two survivors would reproduce it.

## Stages

1. **Numeric coercion by shape, not by name.** ← shipped with this document
2. Regenerate types and schemas; work the errors outward from `lib/data/`.
   Codegen done; the four decisions above are the remaining work.
3. `validatedRpcEffect` on ONE fetcher as a reviewed template, then migrate.
4. Codify in `AGENTS.md` and enforce with an oxlint rule: a schema in
   `src/schemas/` must be generated or registered as a declared exception.

Each RPC converted to `SETOF <view>` deletes a hand-written schema. That is the
measure of progress — not the elegance of the generator, but how few exceptions
remain and whether each one is still justified.
