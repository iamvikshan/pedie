# Fat DB, Dumb UI

## Rule

ALL business logic lives in PostgreSQL (RPCs, triggers, views, functions). The
Next.js UI is a rendering shell. It consumes data and displays it.

## Enforcement

- UI components MUST NOT contain price calculations.
- UI components MUST NOT contain stock validation.
- UI components MUST NOT contain business rule enforcement.
- UI components MUST NOT contain raw SQL or Supabase query builder calls. They
  consume RPC results only.
- Server Actions are thin pass-throughs to Supabase RPCs.
- Zustand stores hold UI state only (overlays, modals, form state). Never
  business data.

## Schema.org Standard

All e-commerce entities use globally recognized Schema.org vocabulary:

- `ProductGroup` for parent templates
- `Product` for sellable variants
- `Offer` for pricing/availability
- `Order` for purchase lifecycle (draft = cart)
- Legacy terms (`listing`, `cart`, `item`) are strictly forbidden.
