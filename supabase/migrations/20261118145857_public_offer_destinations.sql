-- Public cards expose merchant destinations only for external offers.
-- Keep source and source_url off direct anon/authenticated table SELECTs on
-- public.offers; vw_plp_base resolves public destinations via a narrow helper.

create or replace function public.public_offer_destination(p_offer_id uuid)
returns table(source text, source_url text)
language sql
stable
security definer
set search_path to 'public'
as $function$
  select
    case when o.offer_type = 'affiliate'::public.offer_type then o.source end as source,
    case o.offer_type
      when 'affiliate'::public.offer_type then coalesce(
        nullif(o.source_url, ''),
        public.whatsapp_offer_url(p.name, concat_ws(' ', pv.storage, pv.color), o.sku, p.slug)
      )
      when 'offsite'::public.offer_type then
        public.whatsapp_offer_url(p.name, concat_ws(' ', pv.storage, pv.color), o.sku, p.slug)
      else null
    end as source_url
  from public.offers o
    join public.product_variants pv on pv.id = o.variant_id
    join public.products p          on p.id  = pv.product_id
    left join public.brands b       on b.id  = p.brand_id
  where o.id = p_offer_id
    and p.is_active
    and pv.is_active
    and (p.brand_id is null or (b.id is not null and b.is_active))
    and public.offer_is_listable(o.status, o.quantity, o.offer_type);
$function$;

revoke all on function public.public_offer_destination(uuid) from public;
grant execute on function public.public_offer_destination(uuid)
  to anon, authenticated, service_role;

revoke select, insert, update, delete on table public.offers from public;
revoke select, insert, update, delete on table public.offers from anon, authenticated;
revoke select (source, source_url) on table public.offers from anon, authenticated;
grant select (
  id,
  sku,
  variant_id,
  condition,
  battery_health,
  list_price,
  sale_price,
  msrp,
  images,
  quantity,
  offer_type,
  metadata,
  includes,
  created_at,
  updated_at,
  status
) on table public.offers to anon, authenticated;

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
  o.sale_price,
  o.list_price,
  o.msrp,
  o.quantity,
  dest.source,
  dest.source_url,
  o.created_at as offer_created_at,
  pv.storage,
  pv.color,
  asset_url(coalesce(
    nullif(o.images[1],  ''::text),
    nullif(pv.images[1], ''::text),
    nullif(p.image,      ''::text),
    'products/generic/default.webp'::text
  )) as image_url,
  -- THE ONLY DEFINITION OF EITHER RULE. Null when there is nothing to show, so
  -- every consumer tests for null instead of comparing prices.
  nullif(
    case when o.list_price > o.sale_price
         then round((o.list_price - o.sale_price) / o.list_price * 100)::integer
         else 0
    end, 0
  ) as discount_pct,
  -- Below one percent is not a saving worth printing, and rounding would show
  -- "0%". MSRP is never the struck price: it exceeds sale_price on 49 of 88
  -- offers, so striking it would invent a discount on most of the catalogue.
  nullif(
    case when o.msrp is not null and o.msrp > o.sale_price
         then round((o.msrp - o.sale_price) / o.msrp * 100)::integer
         else 0
    end, 0
  ) as market_saving_pct,
  o.offer_type in ('standard'::public.offer_type, 'preorder'::public.offer_type)
    and public.offer_is_listable(o.status, o.quantity, o.offer_type) as can_purchase,
  case
    when o.offer_type = 'standard'::public.offer_type then
      case
        when o.quantity is null or o.quantity <= 0 then 'sold out'
        else o.quantity::text || ' in stock'
      end
    else null
  end as availability_label
from public.products p
  join public.product_variants pv on pv.product_id = p.id
  join public.offers o            on o.variant_id  = pv.id
  left join public.brands b       on b.id = p.brand_id
  left join public.product_categories pc on pc.product_id = p.id and pc.is_primary = true
  left join public.categories c   on c.id = pc.category_id
  left join lateral public.public_offer_destination(o.id) dest on true
where p.is_active
  and pv.is_active
  and (p.brand_id is null or (b.id is not null and b.is_active))
  and public.offer_is_listable(o.status, o.quantity, o.offer_type);

create or replace view public.vw_offer_cards
with (security_invoker = true) as
with grouped as (
  select
    base.*,
    row_number() over (partition by base.product_id, base.offer_type
                       order by base.sale_price, base.offer_id) as rn,
    count(*)             over (partition by base.product_id, base.offer_type) as offer_count,
    min(base.sale_price) over (partition by base.product_id, base.offer_type) as price_min,
    max(base.sale_price) over (partition by base.product_id, base.offer_type) as price_max
  from public.vw_plp_base base
)
select
  g.product_id,
  g.product_name,
  g.product_slug,
  g.brand_name,
  g.brand_slug,
  g.category_name,
  g.category_slug,
  g.offer_type,
  g.offer_id,
  g.sku,
  g.condition_grade,
  g.storage,
  g.color,
  g.image_url,
  g.sale_price,
  g.list_price,
  g.discount_pct,
  g.msrp,
  g.market_saving_pct,
  g.quantity,
  g.source,
  g.source_url,
  g.offer_created_at,
  g.offer_count,
  g.price_min,
  g.price_max,
  (g.rn = 1) as is_representative,
  cb.badge_kind,
  cb.badge_label,
  g.can_purchase,
  g.availability_label
from grouped g
  left join lateral (
    select
      col.badge_kind,
      case
        when col.badge_kind = 'sale'::public.collection_badge_kind
             and g.discount_pct is not null
        then '-' || g.discount_pct || '% ' || col.badge_text
        else col.badge_text
      end as badge_label
    from public.vw_collection_members m
      join public.collections col on col.id = m.collection_id
    where m.offer_id = g.offer_id
      and col.is_active
      and col.badge_kind is not null
      and (col.starts_at is null or col.starts_at <= now())
      and (col.ends_at   is null or col.ends_at   >= now())
    order by col.display_order, col.id
    limit 1
  ) cb on true;

-- ponytail: checkout_bag (redefined upstack in 20261204171652_payment_hardening.sql) still needs oi.quantity <= off.quantity for 'standard' offers and parent products/product_variants/brands is_active checks; trigger: before merging #455
create or replace function public.add_offer_to_bag(
  p_offer_id uuid,
  p_quantity integer default 1,
  p_user_id uuid default null::uuid,
  p_session_id text default null::text
) returns jsonb
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_offer_type public.offer_type;
  v_bag_type public.bag_type;
  v_order_id uuid;
begin
  select o.offer_type into v_offer_type
  from public.offers o
  join public.product_variants pv on pv.id = o.variant_id
  join public.products p on p.id = pv.product_id
  left join public.brands b on b.id = p.brand_id
  where o.id = p_offer_id
    and p.is_active
    and pv.is_active
    and (p.brand_id is null or (b.id is not null and b.is_active))
    and public.offer_is_listable(o.status, o.quantity, o.offer_type);

  if not found then
    raise log 'add_offer_to_bag: offer % not found or unavailable', p_offer_id;
    raise exception 'Offer not found or unavailable';
  end if;

  v_bag_type := case v_offer_type
    when 'standard'::public.offer_type then 'standard'::public.bag_type
    when 'preorder'::public.offer_type then 'preorder'::public.bag_type
    else null
  end;

  if v_bag_type is null then
    raise log 'add_offer_to_bag: offer % has non-bag type %', p_offer_id, v_offer_type;
    raise exception 'This offer is fulfilled off-platform and cannot be added to a bag';
  end if;

  select order_id into v_order_id
  from public.get_or_create_bag(p_user_id, p_session_id, v_bag_type);

  perform public.add_to_bag(v_order_id, p_offer_id, p_quantity, p_session_id);

  return jsonb_build_object('order_id', v_order_id, 'bag_type', v_bag_type::text);
end;
$$;

create or replace function public.add_to_bag(
  p_order_id uuid,
  p_offer_id uuid,
  p_quantity integer default 1,
  p_session_id text default null::text
) returns void
language plpgsql
security definer
set search_path to 'public'
as $$
declare
  v_status public.order_status;
  v_bag_type public.bag_type;
  v_offer_type public.offer_type;
  v_required_bag public.bag_type;
begin
  raise log 'add_to_bag: order=%, offer=%, qty=%', p_order_id, p_offer_id, p_quantity;

  if p_quantity <= 0 then
    raise exception 'Quantity must be positive' using errcode = 'check_violation';
  end if;

  select status, bag_type into v_status, v_bag_type
  from public.orders
  where id = p_order_id and (user_id = auth.uid() or sid = p_session_id)
  for update;

  if not found then
    raise log 'add_to_bag: order % not found or access denied', p_order_id;
    raise exception 'Order not found or access denied';
  end if;

  if v_status is distinct from 'bag'::public.order_status then
    raise log 'add_to_bag: order % has status % (expected bag)', p_order_id, v_status;
    raise exception 'Order is not a bag';
  end if;

  select o.offer_type into v_offer_type
  from public.offers o
  join public.product_variants pv on pv.id = o.variant_id
  join public.products p on p.id = pv.product_id
  left join public.brands b on b.id = p.brand_id
  where o.id = p_offer_id
    and p.is_active
    and pv.is_active
    and (p.brand_id is null or (b.id is not null and b.is_active))
    and public.offer_is_listable(o.status, o.quantity, o.offer_type);

  if not found then
    raise log 'add_to_bag: offer % not found or unavailable', p_offer_id;
    raise exception 'Offer not found or unavailable';
  end if;

  v_required_bag := case v_offer_type
    when 'standard'::public.offer_type then 'standard'::public.bag_type
    when 'preorder'::public.offer_type then 'preorder'::public.bag_type
    else null
  end;

  if v_required_bag is null then
    raise log 'add_to_bag: offer % has non-bag type %', p_offer_id, v_offer_type;
    raise exception 'This offer is fulfilled off-platform and cannot be added to a bag';
  end if;

  if v_required_bag is distinct from v_bag_type then
    raise log 'add_to_bag: offer % type % does not match bag %', p_offer_id, v_offer_type, v_bag_type;
    raise exception 'Offer type % does not belong in a % bag', v_offer_type, v_bag_type
      using errcode = 'check_violation';
  end if;

  insert into public.order_items (order_id, offer_id, quantity)
  values (p_order_id, p_offer_id, p_quantity)
  on conflict (order_id, offer_id) do nothing;
end;
$$;
