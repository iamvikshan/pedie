# Logistics, Transactions and Order Fulfillment

TL;DR: **Orders are processed via a strict status lifecycle triggered by
delivery zone validation, and payment ledgers (M-Pesa, PayPal) are decoupled
from order tables.**

## Order Status Lifecycle

To maintain clean transaction tracking and customer notifications, orders follow
a strictly governed state machine lifecycle defined by the `order_status` enum:

1. **Pending**: The initial state when a shopping bag is converted to an order,
   awaiting payment confirmation.
2. **Confirmed**: Triggered once payment verification is successfully logged.
3. **Processing**: Warehouse operations are picking and packing the inventory
   items.
4. **Shipped**: Dispatched to the logistics carrier; tracking numbers are bound
   to the shipping metadata.
5. **Delivered**: Customer receives the delivery and signs the verification
   receipt.
6. **Cancelled**: Aborted before dispatch (restores inventory quantities).
7. **Refunded**: Transaction is reversed post-fulfillment.

---

## Decoupled Transactions Ledger

To isolate payment processor quirks and preserve high-fidelity payment history,
payment logging is completely decoupled from the main order tracking tables.

- **Callback Processing**: Payment webhooks and callbacks (such as M-Pesa Daraja
  STK Push callbacks or PayPal IPN alerts) write asynchronous logs directly to
  the `transactions` table with a status of `pending`, `completed`, or `failed`.
- **Ledger Independence**: Orders are placed with a pending state. Once a
  transaction is logged as `completed` inside the ledger, a background
  transaction processor or secure handler updates the related order's status to
  `confirmed`.
- **Security Isolation**: This decoupling ensures payment failures or formatting
  changes by payment providers do not corrupt order tables or block active
  checkout routes.

---

## Delivery Zone Validation

Location-based delivery logic calculates shipping costs and constraints at
checkout:

- **Zone Mapping**: Orders are matched against the `delivery_zones` table,
  mapping addresses to defined geographic zones.
- **Cost Calculation**: Zone matches compute exact shipping fees and logistics
  dispatch times.
- **Shipping Validation**: Before checkout can be finalized, the destination
  address must match an active delivery zone, preventing orders from being
  submitted to unserviceable regions.

## See also

- [database.md](database.md) - Relational schema, enums, and RLS policies.
- [catalog.md](catalog.md) - Product variant inventory tracking.
