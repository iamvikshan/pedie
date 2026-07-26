-- Staff write access to orders for /elpida fulfilment (status transitions).
-- Additive: UPDATE policies OR together, so orders_owner_update (customers/guests
-- edit only their own orders) is unchanged. authorize('orders.write') is the gate
-- (held by dispatch, ops, manager, owner). `authenticated` already holds the
-- UPDATE grant. USING gates which rows staff may target; WITH CHECK gates the
-- resulting row — both the same permission, so the write is allowed for staff.
--
-- NOTE: this is row-level, not column-level. A staff member with orders.write can
-- technically PATCH any order column via the data API, not just status. That is
-- acceptable while prod is owner-only; the hardening path (once non-owner staff
-- are seeded, or transition rules / side-effects land) is a SECURITY DEFINER
-- set_order_status(order_id, status) RPC that validates the transition and writes
-- only status, with this blanket staff UPDATE revoked. Forward-only.
drop policy if exists orders_staff_write on public.orders;
create policy orders_staff_write on public.orders
  for update to authenticated
  using ((select public.authorize('orders.write')))
  with check ((select public.authorize('orders.write')));
