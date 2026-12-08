-- Moves the "may this offer be shown" rule into ONE function, and fixes it.
--
-- Turning on `security_invoker` exposed something the previous migration could
-- not see: as `postgres`, vw_offer_cards returns 69 rows; through the anon key —
-- which is every storefront request — it returns 66. The three missing rows are
-- the zero-quantity PREORDER offers, and they are dropped by the row-level
-- policy on `offers`:
--
--   status = 'active' AND quantity > 0 AND EXISTS (…active variant and product…)
--
-- So the stock fix shipped in 20260805124652 changed nothing for real clients.
-- The view's WHERE was never the gate; the POLICY is, and it carries the same
-- defect the view had — `quantity > 0` applied to every offer type. Stock is
-- meaningless for a preorder, an affiliate listing and a WhatsApp order: those
-- are not units on a shelf. Under this policy an affiliate or offsite offer with
-- zero quantity is invisible to the entire storefront, PDP included, which is
-- the "no offsite offer will ever be sold" failure one layer below where it was
-- looked for.
--
-- The deeper problem is that the rule existed TWICE, in a policy and in a view,
-- free to disagree — and after the last migration they did. One function now
-- holds it, and both call that. It is a single-expression SQL function so the
-- planner inlines it; the policy keeps its index-friendly shape.

create or replace function public.offer_is_listable(
  p_status     public.offer_status,
  p_quantity   integer,
  p_offer_type public.offer_type
)
returns boolean
language sql
immutable
parallel safe
as $function$
    SELECT p_status = 'active'::public.offer_status
       AND (
            p_quantity > 0
            -- Only a standard offer is a unit in a box, so only a standard offer
            -- can sell out. A sold-out one drops away completely: that unit
            -- belongs to somebody else now.
            OR p_offer_type <> 'standard'::public.offer_type
       );
$function$;

comment on function public.offer_is_listable is
  'The single definition of storefront offer eligibility. Called by the offers '
  'RLS policy and by vw_plp_base so the two cannot drift.';

-- The policy, rewritten onto the shared rule. The variant/product liveness check
-- stays inline: it is a row lookup rather than part of the offer''s own
-- eligibility, and folding it in would make the function non-immutable.
drop policy if exists offers_public_read on public.offers;
create policy offers_public_read on public.offers
  for select
  using (
    public.offer_is_listable(status, quantity, offer_type)
    and exists (
      select 1
      from public.product_variants pv
        join public.products p on p.id = pv.product_id
        left join public.brands b on b.id = p.brand_id
      where pv.id = offers.variant_id
        and pv.is_active = true
        and p.is_active  = true
        and (p.brand_id is null or (b.id is not null and b.is_active))
    )
  );

-- Keep wholesale landed_cost private: storefront roles only need public offer columns.
revoke select, insert, update, delete on table public.offers from anon, authenticated;
grant select (
  id,
  sku,
  variant_id,
  condition,
  battery_health,
  list_price,
  price,
  msrp,
  images,
  quantity,
  offer_type,
  metadata,
  includes,
  source,
  source_url,
  created_at,
  updated_at,
  status
) on table public.offers to anon, authenticated;

-- Reuse the single listability definition on collection_offers as well.
drop policy if exists collection_offers_public_read on public.collection_offers;
create policy collection_offers_public_read
  on public.collection_offers for select
  using (
    exists (
      select 1
      from public.collections col
      where col.id = collection_offers.collection_id
        and col.is_active
        and (col.starts_at is null or col.starts_at <= now())
        and (col.ends_at   is null or col.ends_at   >= now())
    )
    and exists (
      select 1
      from public.offers o
        join public.product_variants pv on pv.id = o.variant_id
        join public.products p          on p.id  = pv.product_id
        left join public.brands b       on b.id  = p.brand_id
      where o.id = collection_offers.offer_id
        and public.offer_is_listable(o.status, o.quantity, o.offer_type)
        and pv.is_active = true
        and p.is_active  = true
        and (p.brand_id is null or (b.id is not null and b.is_active))
    )
  );

-- And the view drops its hand-copied predicate for the same call.
create or replace view public.vw_plp_base
with (security_invoker = true) as
select
  p.id    as product_id,
  p.name  as product_name,
  p.slug  as product_slug,
  b.name  as brand_name,
  b.slug  as brand_slug,
  c.name  as category_name,
  c.slug  as category_slug,
  o.id    as offer_id,
  o.sku,
  o.offer_type,
  o.condition as condition_grade,
  o.price,
  o.list_price,
  o.msrp,
  o.quantity,
  o.source,
  o.source_url,
  o.created_at as offer_created_at,
  pv.storage,
  pv.color,
  asset_url(coalesce(
    nullif(o.images[1],  ''::text),
    nullif(pv.images[1], ''::text),
    nullif(p.image,      ''::text),
    'products/generic/default.webp'::text
  )) as image_url,

  -- THE PRICE DERIVATIONS LIVE HERE, ONCE.
  --
  -- They were previously computed in vw_offer_cards — the discount percentage
  -- three separate times over, for the pill, for the badge label and again for
  -- the market variant — and the one-percent market-saving floor was written out
  -- a second time inside vw_collection_members. Four copies of two rules. Every
  -- consumer now reads these columns instead.
  case when o.list_price > o.price then o.list_price end as compare_at,
  nullif(
    case when o.list_price > o.price
         then round((o.list_price - o.price) / o.list_price * 100)::integer
         else 0
    end, 0
  ) as discount_pct,
  nullif(
    case when o.msrp is not null and o.msrp > o.price
         then round((o.msrp - o.price) / o.msrp * 100)::integer
         else 0
    end, 0
  ) as market_saving_pct
from public.products p
  join public.product_variants pv on pv.product_id = p.id
  join public.offers o            on o.variant_id  = pv.id
  left join public.brands b       on b.id = p.brand_id
  left join public.product_categories pc on pc.product_id = p.id and pc.is_primary = true
  left join public.categories c   on c.id = pc.category_id
where p.is_active
  and pv.is_active
  and (p.brand_id is null or (b.id is not null and b.is_active))
  and public.offer_is_listable(o.status, o.quantity, o.offer_type);
