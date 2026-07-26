-- Tighten order fulfilment writes: replace the blanket staff UPDATE policy with a
-- column-scoped, value-validated RPC. A staff member with orders.write can now
-- change ONLY an order's status (to a permitted fulfilment target), never any
-- other column, and only through this function — closing the raw-PATCH hole the
-- row-level UPDATE policy left open.
--
-- SECURITY DEFINER so the write runs as the function owner (bypassing RLS), but
-- the first thing it does is re-check authorize('orders.write') as the caller, so
-- the permission gate is preserved. Empty search_path per hardening convention.
create or replace function public.set_order_status(
  p_order_id uuid,
  p_status public.order_status
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Gate: only staff holding orders.write may transition status.
  if not (select public.authorize('orders.write')) then
    raise log 'set_order_status denied: order=%, reason=missing orders.write', p_order_id;
    raise exception 'not authorized to change order status'
      using errcode = '42501';
  end if;

  -- Value-scoped: fulfilment operators set only these targets. Refunds are gated
  -- by orders.refund (finance) and handled elsewhere; the cart/gateway states
  -- (bag, abandoned, payment_due) are system-managed and never hand-set here.
  if p_status not in ('processing', 'fulfilled', 'cancelled') then
    raise log 'set_order_status rejected: order=%, reason=% is not a permitted transition target', p_order_id, p_status;
    raise exception 'order status % is not a permitted transition target', p_status
      using errcode = '22023';
  end if;

  update public.orders
    set status = p_status, updated_at = now()
    where id = p_order_id;

  if not found then
    raise log 'set_order_status failed: order=%, reason=order not found', p_order_id;
    raise exception 'order % not found', p_order_id using errcode = 'P0002';
  end if;
end
$$;

-- Only authenticated staff (re-checked inside) may execute; never anon/public.
revoke all on function public.set_order_status(uuid, public.order_status)
  from public, anon;
grant execute on function public.set_order_status(uuid, public.order_status)
  to authenticated, service_role;

-- Defensive: ensure no blanket staff UPDATE policy exists. The earlier
-- 20260726030000_orders_staff_write migration that introduced one was removed
-- pre-merge (it left an unsafe window where staff could PATCH arbitrary columns
-- until this migration ran), so on a fresh apply this drop is a no-op; it still
-- cleans any environment where that policy was already applied. set_order_status
-- is the only staff write path into orders; orders_owner_update and
-- orders_staff_read are untouched.
drop policy if exists orders_staff_write on public.orders;
