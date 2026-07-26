-- Enforce the SOURCE state in set_order_status, not just the target.
--
-- The prior version validated only p_status, so a staff caller holding
-- orders.write could call the RPC directly and mark an unpaid order
-- (bag / payment_due) as fulfilled — the /elpida UI hides those source states,
-- but the RPC is the write boundary, so the rule has to live in the DB. Fat DB,
-- dumb UI: the client must never be the thing that keeps an unpaid order from
-- being fulfilled.
--
-- Allowed fulfilment transitions (staff, orders.write):
--   processing -> fulfilled | cancelled | processing
--   fulfilled  -> cancelled | fulfilled          (mis-click recovery)
--   cancelled  -> processing | cancelled         (reinstate a cancelled order)
-- Everything else is rejected:
--   * bag / abandoned / payment_due are system/gateway-owned source states —
--     an order reaches processing only when payment attaches
--     (handle_order_payment_state_transition), so staff cannot shortcut payment.
--   * refunded (source or target) belongs to orders.refund (finance), a later
--     slice; it is never reachable from here.
-- Same-status calls stay permitted (harmless no-op; the from->to state machine
-- proper is still deferred — see openwiki/architecture/admin.md §Deferments).
--
-- Idempotent: CREATE OR REPLACE with an unchanged signature. Forward-only.
create or replace function public.set_order_status(
  p_order_id uuid,
  p_status public.order_status
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_current public.order_status;
begin
  -- Gate: only staff holding orders.write may transition status.
  if not (select public.authorize('orders.write')) then
    raise log 'set_order_status denied: order=%, reason=missing orders.write', p_order_id;
    raise exception 'not authorized to change order status'
      using errcode = '42501';
  end if;

  -- Target must be a hand-settable fulfilment state. Refunds are gated by
  -- orders.refund (finance); cart/gateway states are system-managed.
  if p_status not in ('processing', 'fulfilled', 'cancelled') then
    raise log 'set_order_status rejected: order=%, reason=% is not a permitted transition target', p_order_id, p_status;
    raise exception 'order status % is not a permitted transition target', p_status
      using errcode = '22023';
  end if;

  -- Read the current state under the definer's rights (RLS-independent) and lock
  -- the row so a concurrent transition cannot race this check.
  select o.status into v_current
    from public.orders o
   where o.id = p_order_id
     for update;

  if v_current is null then
    raise log 'set_order_status failed: order=%, reason=order not found', p_order_id;
    raise exception 'order % not found', p_order_id using errcode = 'P0002';
  end if;

  -- Source must already be a paid/fulfilment-owned state. This is the guard that
  -- stops an unpaid bag/payment_due order being marked fulfilled.
  if v_current not in ('processing', 'fulfilled', 'cancelled') then
    raise log 'set_order_status rejected: order=%, reason=source status % is not staff-transitionable', p_order_id, v_current;
    raise exception 'order status % cannot be changed by fulfilment staff', v_current
      using errcode = '42501';
  end if;

  -- Disallowed pairs within the staff-owned set: a fulfilled order cannot be
  -- pushed back to processing (that is a returns/RMA concern, not fulfilment).
  if v_current = 'fulfilled' and p_status = 'processing' then
    raise log 'set_order_status rejected: order=%, reason=% -> % is not an allowed transition', p_order_id, v_current, p_status;
    raise exception 'order status % cannot move to %', v_current, p_status
      using errcode = '22023';
  end if;

  update public.orders
    set status = p_status, updated_at = now()
    where id = p_order_id;
end
$$;

revoke all on function public.set_order_status(uuid, public.order_status)
  from public, anon;
grant execute on function public.set_order_status(uuid, public.order_status)
  to authenticated, service_role;
