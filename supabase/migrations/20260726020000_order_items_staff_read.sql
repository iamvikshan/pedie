-- Staff read access to order line items for the /elpida order detail. Additive:
-- SELECT policies OR together, so order_items_owner_read (customers/guests see
-- only their own lines) is unchanged. authorize('orders.read') is the gate — the
-- same permission that unlocks the orders list. This also unblocks the
-- security_invoker views that read order_items as the invoker (vw_order_items,
-- and the item side of any receipt read), so staff see resolved line items.
-- Forward-only.
--
-- Why read on order_items alone is sufficient (re: PR #137 review): vw_order_items
-- also left-joins offers/product_variants/products, which staff cannot read once
-- an offer is delisted (offers_public_read requires status='active' AND
-- quantity>0). But migration 20260724180000 makes the view COALESCE the immutable
-- per-line snapshot (order_items.product_name / listing_sku) BEFORE the live
-- catalog, so product_name + sku resolve from the snapshot regardless of catalog
-- RLS. Verified on eph: across 18 delisted-offer line items, 0 generic-fallback
-- names and 0 null skus for a staff reader. The only join-only column is
-- offer_images, which is null for delisted offers and is not rendered by the
-- /elpida order detail (see openwiki/architecture/admin.md §Deferments).
drop policy if exists order_items_staff_read on public.order_items;
create policy order_items_staff_read on public.order_items
  for select to authenticated
  using ((select public.authorize('orders.read')));
