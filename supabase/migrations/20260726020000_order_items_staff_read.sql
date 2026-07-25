-- Staff read access to order line items for the /elpida order detail. Additive:
-- SELECT policies OR together, so order_items_owner_read (customers/guests see
-- only their own lines) is unchanged. authorize('orders.read') is the gate — the
-- same permission that unlocks the orders list. This also unblocks the
-- security_invoker views that read order_items as the invoker (vw_order_items,
-- and the item side of any receipt read), so staff see resolved line items.
-- Forward-only.
drop policy if exists order_items_staff_read on public.order_items;
create policy order_items_staff_read on public.order_items
  for select to authenticated
  using ((select public.authorize('orders.read')));
