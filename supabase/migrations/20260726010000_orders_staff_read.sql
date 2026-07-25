-- Staff read access to all orders for the /elpida admin. Additive: SELECT
-- policies OR together, so orders_owner_read (customers/guests see only their
-- own) is unchanged. authorize('orders.read') is the gate; `authenticated`
-- already holds the SELECT grant (the storefront reads orders). Forward-only.
drop policy if exists orders_staff_read on public.orders;
create policy orders_staff_read on public.orders
  for select to authenticated
  using ((select public.authorize('orders.read')));
