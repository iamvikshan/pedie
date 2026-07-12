# Naming Conventions

| Context          | Convention             | Example                     |
| ---------------- | ---------------------- | --------------------------- |
| `.ts` files      | camelCase              | `getOffers.ts`              |
| `.tsx` files     | kebab-case             | `offer-card.tsx`            |
| Functions        | camelCase, verbNoun    | `getOffers`, `createOrder`  |
| Constants        | UPPER_SNAKE_CASE       | `MAX_PAGINATION_LIMIT`      |
| Database objects | snake_case             | `vw_storefront_pdp`         |
| Git commits      | lowercase conventional | `fix: resolve rate limiter` |
| PR titles        | lowercase              | `feat: add order pipeline`  |

## Enforcement

- Names MUST be as short and declarative as possible.
- NEVER use verbose names like `getFilteredListingsJson`.
- NEVER use `fetch` prefix for server-side data accessors. Use `get` or `list`.
