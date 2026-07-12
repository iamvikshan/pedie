# Schema.org Everywhere

## Rule

All e-commerce entities use Schema.org vocabulary at the database and
application levels.

## Mapping

| SQL Entity        | Schema.org Type                                |
| ----------------- | ---------------------------------------------- |
| orders (draft)    | Order (orderStatus: OrderDraft)                |
| orders (pending+) | Order (orderStatus: Processing/Confirmed/etc.) |
| order_items       | Order.acceptedOffer[] (Offer)                  |
| offers            | Offer (price, availableQuantity, availability) |
| promotions        | PriceSpecification (discount)                  |
| orders.currency   | totalPaymentDue.priceCurrency                  |
| orders.total      | totalPaymentDue.price                          |

## Enforcement

- The term "cart" is BANNED. A cart is an `Order` with `status = 'draft'`.
- The term "listing" is BANNED. Use `Offer` or `Product` per Schema.org.
- All RPCs returning order data MUST return valid Schema.org JSON-LD.
- All monetary fields MUST pair amount with currency (ISO 4217).
- Currency MUST NOT be embedded in column names (no `_kes` suffixes).
- Column names map to Schema.org properties in the output layer. SQL clarity
  takes precedence in the schema (e.g., `unit_price` not `price` on
  order_items).
