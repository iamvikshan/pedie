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

grant execute on function public.public_offer_destination(uuid)
  to anon, authenticated, service_role;

revoke select, insert, update, delete on table public.offers from anon, authenticated;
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
  ) as market_saving_pct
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
