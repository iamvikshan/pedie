# Logistics, Transactions and Order Fulfillment

**TL;DR**: Orders follow a strict lifecycle matching Schema.org standards. Saved
address configurations are snapshot-frozen in JSONB to protect order history,
with checkout stages strictly defined and guest carts merged securely upon user
authenticated transitions.

## Order Status Lifecycle

To maintain clean transaction tracking and customer notifications, orders follow
a strictly governed state machine lifecycle:

1. **`draft`**: The initial shopping status where items are still being compiled
   and updated (corresponds to the active cart).
2. **`payment_due`**: The order is placed, awaiting STK push confirmation or
   PayPal transaction clearance.
3. **`processing`**: Payment verification is confirmed; order details are sent
   to fulfillment for picking/packing.
4. **`in_transit`**: Package dispatched to carrier; tracking reference codes are
   bound to the shipment.
5. **`delivered`**: Order is received by the customer.
6. **`cancelled`**: Transaction aborted. System triggers automatically restore
   stock levels and return promotion counts.
7. **`returned`**: Customer returns item post-delivery; items are restored back
   to inventory.

---

## Order Address Snapshotting

To protect the integrity of order audits, shipping addresses are never
referenced by foreign keys:

- The customer's selected shipping details are fully verified via Zod validation
  (`shippingAddressSchema`).
- The entire address object is serialized and snapshotted directly into the
  `shipping_address` JSONB field on the `orders` table.
- Subsequent updates to the customer's default profile addresses will never
  alter historic delivery destinations.

---

## Payment Flow Mechanics

Pedie supports two distinct payment triggers:

- **M-Pesa STK Push (Mobile Money)**: Invokes STK Push requests to the
  customer's phone. Payment callback endpoints process responses asynchronously,
  transitioning orders to `processing` status.
- **PayPal (Card/Wallet)**: Generates a PayPal order and redirects the user to
  the approval URL. Upon approval, transaction tokens are captured and validated
  at the backend.

---

## Checkout Pipeline Stages

The checkout journey is divided into five distinct stages:

1. **Contact Information**: Customer enters email and phone. Anonymous guest
   sessions are initialized if not authenticated.
2. **Shipping Address**: Captures physical last-mile landmark locations in
   Kenya.
3. **Review Order**: Summarizes line items, coupons, and pricing balances
   (Deposit Due vs. Balance on Delivery).
4. **Payment Processing**: STK push window or PayPal modal execution.
5. **Confirmation**: Redirects to the transaction receipt page displaying order
   status and delivery tracking.

---

## Guest Session & PKCE Cart Merging

If a user compiles an order as an anonymous guest before signing in:

- The items are bound to a guest session token stored in local cookies.
- Upon successful login (via Google OAuth or PKCE Email Sign In), the client
  triggers the `merge_guest_order` RPC.
- This merges all guest line items into the authenticated user's active order,
  ensuring a seamless checkout transition.

## See also

- [database.md](database.md) - Relational schema, views, enums, and RLS
  policies.
- [catalog.md](catalog.md) - Product variant inventory tracking and pricing
  triggers.
- [architecture.md](architecture.md) - Checkout Server Actions and session
  managers.
