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

Pedie has three clients — Next.js, Flutter, WhatsApp — reading one database. The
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

## Numerics arrive as strings, and the fix is not a word list

PostgREST serialises `numeric` as a **string**, to avoid the precision loss of
an IEEE double. `numeric(12,2)` reaches the client as `"80499.00"`.

The generator used to fix this with a name heuristic — any field matching
`price` or `amount` became `z.coerce.number()`. That is guessing, and it failed:
`msrp` is money, matched nothing, and stayed `z.number()`. There are **44
`numeric` columns** in `public` and the heuristic covered a fraction of them.

The failure mode is what makes this severe. A wrong schema does not throw
somewhere visible; `.parse()` fails, the fetcher's `catch` returns `[]`, and the
page renders **empty with a console line**. It looks exactly like a broken view.
`msrp` was one migration away from doing that to the whole PLP, because the
offer card had just promoted it to a card-facing column.

**So coercion no longer asks what a column is called.** Every generated
`z.number()` becomes `z.coerce.number()`:

- coercing a number that is already a number is a no-op;
- coercing the string PostgREST actually sends is the entire point;
- `.nullable()` and `.optional()` wrap the coercion, so `null` and `undefined`
  still short-circuit rather than becoming `0` and `NaN`.

The name list survives for one narrower job: adding `.nonnegative()` to fields
that are money. That is a **constraint**, not a conversion, and it is additive —
so a name the list misses is now merely less constrained, never unparseable.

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

That last row is a security property, not a style preference. A composite
embedding `public.offers[]` ships all **19** of that table's columns, including
`landed_cost` — the margin. Nothing exposes it today, and a rowtype would start
the moment anyone adds a cost column, silently. A view lists its columns, so
adding one to a table cannot leak it.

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

## Stages

1. **Numeric coercion by shape, not by name.** ← shipped with this document
2. Regenerate types and schemas; work the errors outward from `lib/data/`.
3. `validatedRpcEffect` on ONE fetcher as a reviewed template, then migrate.
4. Codify in `AGENTS.md` and enforce with an oxlint rule: a schema in
   `src/schemas/` must be generated or registered as a declared exception.

Each RPC converted to `SETOF <view>` deletes a hand-written schema. That is the
measure of progress — not the elegance of the generator, but how few exceptions
remain and whether each one is still justified.
