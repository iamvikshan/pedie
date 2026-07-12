# Zero Aliasing

## Rule

The UI imports and uses raw, auto-generated SupaZod types directly from
`@schemas/supazod`. No wrapper types. No aliases. No re-exports.

## Enforcement

- NEVER create `types/catalog.ts`, `types/listing.ts`, or any type alias file.
- NEVER define `interface Foo { ... }` when a SupaZod type exists.
- NEVER use `.extend()` to combine database columns with UI constraints. Solve
  type coercions at the generation pipeline level.
- NEVER define string literal unions or enums in the UI. All enums are Postgres
  ENUMs, generated into SupaZod, inferred by the frontend.

## The JSON Airlock Exception

For untyped `jsonb` returns (e.g., `jsonb_agg` typed as `Json`), you MAY
validate against a composed Zod schema built from base SupaZod sub-schemas using
native composition operators (`.pick()`, `.omit()`, `.extend()`). Full custom
handwritten schemas are prohibited.
