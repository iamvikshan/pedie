> [!CAUTION]
>
> STALE: DO NOT READ OR RELY ON THIS FILE.

# Logistics, Transactions and Order Fulfillment

**TL;DR**: Orders are processed via a strict status lifecycle matching
Schema.org standards, with stock restoration and promotion recovery handled
dynamically by transactional triggers on order state changes.

## Order Status Lifecycle

To maintain clean transaction tracking and customer notifications, orders follow
a strictly governed state machine lifecycle defined by the `order_status` enum
(defined in
[20260626212525_phase_1_5_orders_promotions.sql:7](file:///workspaces/pedie/supabase/migrations/20260626212525_phase_1_5_orders_promotions.sql#L7)):

1. **payment_due**: The initial state when an order is created, awaiting payment
   confirmation.
2. **processing**: Payment verification is logged, and warehouse operations are
   picking/packing inventory.
3. **in_transit**: Dispatched to the logistics carrier; tracking metadata and
   tracking numbers are bound to the shipment.
4. **delivered**: Customer receives the delivery and signs the verification
   receipt.
5. **cancelled**: Order is aborted. Triggers restore the reserved stock levels
   and decrement promotion usage counts.
6. **problem**: Flags logistics, address routing, or transactional issues
   requiring manual admin intervention.
7. **returned**: Customer returns items post-delivery. Triggers restore the
   returned items to inventory.

---

## Decoupled Transactions Ledger

To isolate payment processor quirks and preserve high-fidelity payment history,
payment logging is decoupled from the main order tracking:

- **Webhooks & Callbacks**: Payment webhook processors (for M-Pesa Daraja STK
  Push callbacks or PayPal IPN alerts) process status updates in Next.js Server
  Actions, transitioning order status from `payment_due` to `processing` upon
  confirmation.
- **Transactional Triggers**:
  - **Stock Management**: Inventory is decremented on order item placement via
    trigger `trg_reduce_stock_on_order` (defined in
    [20260627102104_phase_1_5_1_transactional_triggers.sql:48](file:///workspaces/pedie/supabase/migrations/20260627102104_phase_1_5_1_transactional_triggers.sql#L48)).
    If cancelled or returned, inventory is automatically restored via trigger
    `trg_restore_stock_on_order_cancel` (defined in
    [20260627120000_phase_1_6_1_pricing_and_lifecycle_fixes.sql:92](file:///workspaces/pedie/supabase/migrations/20260627120000_phase_1_6_1_pricing_and_lifecycle_fixes.sql#L92)).
  - **Promotions Recovery**: Promotion uses are tracked and incremented via
    trigger `trg_increment_promotion_uses_on_order` (defined in
    [20260627102104_phase_1_5_1_transactional_triggers.sql:111](file:///workspaces/pedie/supabase/migrations/20260627102104_phase_1_5_1_transactional_triggers.sql#L111)),
    and decremented back if cancelled or returned via trigger
    `trg_decrement_promotion_uses_on_order_cancel` (defined in
    [20260627120000_phase_1_6_1_pricing_and_lifecycle_fixes.sql:124](file:///workspaces/pedie/supabase/migrations/20260627120000_phase_1_6_1_pricing_and_lifecycle_fixes.sql#L124)).

---

## Address and Delivery Validation

Location-based delivery details are validated and structured using schema
constraints:

- **Kenya Landmark Addresses**: The `postal_addresses` table structures delivery
  metadata specifically optimized for last-mile logistics landmarks in Kenya
  (e.g. `county`, `city_or_town`, `estate_or_suburb`, `building_name`,
  `landmark`, `recipient_phone` - defined in
  [20260626200404_phase_1_2_catalog_logistics.sql:195](file:///workspaces/pedie/supabase/migrations/20260626200404_phase_1_2_catalog_logistics.sql#L195)).
- **Default Constraints**: The database enforces a strict default
  billing/shipping address rule per user using partial unique index
  `idx_postal_addresses_one_default` (defined in
  [20260626200404_phase_1_2_catalog_logistics.sql:228](file:///workspaces/pedie/supabase/migrations/20260626200404_phase_1_2_catalog_logistics.sql#L228)).

## See also

- [database.md](database.md) - Relational schema, views, enums, and RLS
  policies.
- [catalog.md](catalog.md) - Product variant inventory tracking and pricing
  triggers.
- [architecture.md](architecture.md) - Checkout Server Actions and session
  managers.
