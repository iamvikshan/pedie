-- Public cards expose merchant destinations only for external offers.
-- Keep source and source_url off direct anon/authenticated table SELECTs on
-- public.offers; vw_plp_base resolves public destinations via a narrow helper.

create or replace function public.public_offer_destination(p_offer_id uuid)
returns table(source text, source_url text)
language sql
stable
security definer
set search_path = ''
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
    when o.offer_type = 'standard'::public.offer_type
    then o.quantity::text || ' in stock'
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

-- Recreate vw_homepage_collections so its stored card.* expansion includes
-- can_purchase and availability_label from vw_offer_cards.
create or replace view public.vw_homepage_collections
with (security_invoker = true) as
select
  col.id            as collection_id,
  col.slug,
  col.title,
  col.description   as subtitle,
  col.display_order,
  col.badge_kind,
  col.badge_text,
  col.ends_at,
  (col.ends_at is not null and col.ends_at > now()) as has_timer,
  col.promo_kind,
  col.promo,
  coalesce(m.shown_count, 0) as shown_count,
  coalesce(m.total_count, 0) as total_count,
  coalesce(m.items, '[]'::jsonb) as items
from public.collections col
  left join lateral (
    select
      count(*)::integer as total_count,
      count(*) filter (where ranked.rn <= coalesce(col.max_items, 12))::integer as shown_count,
      jsonb_agg(to_jsonb(ranked) - 'rn' - 'is_representative' order by ranked.rn)
        filter (where ranked.rn <= coalesce(col.max_items, 12)) as items
    from (
      select
        card.*,
        row_number() over (order by mem.position, card.sale_price, card.offer_id) as rn
      from public.vw_collection_members mem
        join public.vw_offer_cards card on card.offer_id = mem.offer_id
      where mem.collection_id = col.id
    ) ranked
  ) m on true
where col.is_active
  and (col.starts_at is null or col.starts_at <= now())
  and (col.ends_at   is null or col.ends_at   >= now());

-- ponytail: checkout_bag (redefined upstack in 20261204171652_payment_hardening.sql) still needs oi.quantity <= off.quantity for 'standard' offers and parent products/product_variants/brands is_active checks; trigger: before merging #455
create or replace function public.add_offer_to_bag(
  p_offer_id uuid,
  p_quantity integer default 1,
  p_user_id uuid default null::uuid,
  p_session_id text default null::text
) returns jsonb
language plpgsql
security definer
set search_path = ''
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
set search_path = ''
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

-- Keep get_filtered_products aligned with vw_offer_cards (can_purchase, availability_label).
create or replace function public.get_filtered_products(
  p_category_slug     text    default null,
  p_filter_categories text[]  default null,
  p_filter_brands     text[]  default null,
  p_filter_colors     text[]  default null,
  p_conditions        text[]  default null,
  p_storage           text[]  default null,
  p_attributes        jsonb   default null,
  p_price_min         numeric default null,
  p_price_max         numeric default null,
  p_has_discount      boolean default null,
  p_sort              text    default 'newest',
  p_limit             integer default 25,
  p_offset            integer default 0,
  p_search_query      text    default null,
  p_collection_slug   text    default null
)
returns setof public.vw_offer_cards
language plpgsql
stable
security invoker
set search_path to 'public'
as $function$
begin
  if p_conditions        = '{}'::text[] then p_conditions        := null; end if;
  if p_storage           = '{}'::text[] then p_storage           := null; end if;
  if p_filter_colors     = '{}'::text[] then p_filter_colors     := null; end if;
  if p_filter_categories = '{}'::text[] then p_filter_categories := null; end if;
  if p_filter_brands     = '{}'::text[] then p_filter_brands     := null; end if;

  p_limit  := least(greatest(p_limit, 1), 100);
  p_offset := greatest(p_offset, 0);
  return query
    with matched as (
      select plp.*
      from public.vw_offer_cards plp
      where
        (p_price_min is null or plp.sale_price >= p_price_min)
        and (p_price_max is null or plp.sale_price <= p_price_max)
        and (
          p_collection_slug is null
          or plp.offer_id in (
            select m.offer_id
            from public.vw_collection_members m
              join public.collections c on c.id = m.collection_id
            where c.slug = p_collection_slug
              and c.is_active
              and (c.starts_at is null or c.starts_at <= now())
              and (c.ends_at   is null or c.ends_at   >= now())
          )
        )
        and (p_search_query is null or plp.product_id in (
            select id from public.products
            where fts @@ websearch_to_tsquery('english', p_search_query)
        ))
        and (p_conditions is null or plp.condition_grade::text = any(p_conditions))
        and (p_storage is null or plp.storage = any(p_storage))
        and (p_filter_colors is null or exists (
            select 1 from public.color_dictionary cd
            where cd.name = plp.color and cd.family = any(p_filter_colors)
        ))
        and (p_category_slug is null or plp.category_slug = p_category_slug)
        and (p_filter_categories is null or plp.category_slug = any(p_filter_categories))
        and (p_filter_brands is null or plp.brand_slug = any(p_filter_brands))
        and (
            p_has_discount is null
            or (p_has_discount = true  and plp.discount_pct is not null)
            or (p_has_discount = false and plp.discount_pct is null)
        )
        and (
            p_attributes is null
            or p_attributes = '{}'::jsonb
            or not exists (
                select 1
                from jsonb_each(p_attributes) kv
                left join public.attributes a on a.code = kv.key
                where a.id is null or not exists (
                    select 1
                    from jsonb_array_elements_text(kv.value) val
                    join public.product_attribute_values pav
                      on pav.product_id = plp.product_id
                     and pav.attribute_id = a.id
                    left join public.attribute_options ao on pav.option_id = ao.id
                    where coalesce(ao.option_value, pav.text_value) = val
                )
            )
        )
    ),
    ranked as (
      select
        m.*,
        row_number() over (
          partition by m.product_id, m.offer_type
          order by m.sale_price, m.offer_id
        ) as _match_rn
      from matched m
    )
    select
      r.product_id, r.product_name, r.product_slug, r.brand_name, r.brand_slug,
      r.category_name, r.category_slug, r.offer_type, r.offer_id, r.sku,
      r.condition_grade, r.storage, r.color, r.image_url, r.sale_price,
      r.list_price, r.discount_pct, r.msrp, r.market_saving_pct, r.quantity,
      r.source, r.source_url, r.offer_created_at, r.offer_count, r.price_min,
      r.price_max, r.is_representative, r.badge_kind, r.badge_label,
      r.can_purchase, r.availability_label
    from ranked r
    where (p_collection_slug is not null or r._match_rn = 1)
    order by
        case when p_sort = 'price-asc'  then r.sale_price end asc,
        case when p_sort = 'price-desc' then r.sale_price end desc,
        case when p_sort = 'newest'     then r.offer_created_at end desc,
        r.offer_id desc
    limit p_limit
    offset p_offset;
end;
$function$;

grant all on function public.get_filtered_products(
  text, text[], text[], text[], text[], text[], jsonb, numeric, numeric,
  boolean, text, integer, integer, text, text
) to anon, authenticated, service_role;

-- Keep get_offer_siblings aligned with active parent/variant/brand gates and empty search_path.
create or replace function public.get_offer_siblings(
  p_offer_id uuid,
  p_session_id text default null::text,
  p_limit integer default 5
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
    v_offer_type  public.offer_type;
    v_product_id  uuid;
    v_variant_id  uuid;
    v_condition   public.condition_grade;
    v_bag_type    public.bag_type;
    v_units       jsonb;
    v_remaining   integer;
    v_more        jsonb;
begin
    select off.offer_type, pv.product_id, off.variant_id, off.condition
      into v_offer_type, v_product_id, v_variant_id, v_condition
    from public.offers off
    join public.product_variants pv on pv.id = off.variant_id
    join public.products p on p.id = pv.product_id
    left join public.brands b on b.id = p.brand_id
    where off.id = p_offer_id
      and p.is_active
      and pv.is_active
      and (p.brand_id is null or (b.id is not null and b.is_active));

    if not found then
        raise log 'get_offer_siblings: DENIED. Offer not found for offer=%', p_offer_id;
        raise exception 'Offer not found';
    end if;

    v_bag_type := case v_offer_type
        when 'standard'::public.offer_type then 'standard'::public.bag_type
        when 'preorder'::public.offer_type then 'preorder'::public.bag_type
        else null
    end;

    with candidate as (
        select
            off.id          as offer_id,
            off.sku         as sku,
            p.slug          as product_slug,
            off.sale_price  as sale_price,
            (off.variant_id = v_variant_id) as same_variant,
            (off.condition = v_condition)   as same_condition,
            abs(
                public.condition_rank(off.condition)
                - public.condition_rank(v_condition)
            ) as cond_distance,
            (
                select oi.id
                from public.order_items oi
                join public.orders o2 on o2.id = oi.order_id
                where oi.offer_id = off.id
                  and v_bag_type is not null
                  and o2.bag_type = v_bag_type
                  and o2.status in (
                    'bag'::public.order_status,
                    'payment_due'::public.order_status
                  )
                  and (
                    o2.user_id = auth.uid()
                    or (p_session_id is not null and o2.sid = p_session_id)
                  )
                limit 1
            ) as order_item_id,
            jsonb_build_object(
                'offer_id', off.id,
                'sku', off.sku,
                'condition', off.condition,
                'battery_health', off.battery_health,
                'list_price', off.list_price,
                'sale_price', off.sale_price,
                'msrp', off.msrp,
                'inventory_level', off.quantity,
                'images', public.offer_image_urls(off.images, pv.images, p.image),
                'metadata', off.metadata,
                'includes', off.includes,
                'offer_type', off.offer_type,
                'color', pv.color,
                'storage', pv.storage,
                'product_id', pv.id,
                'deposit', case
                    when off.offer_type = 'preorder'::public.offer_type
                    then round(off.sale_price * public.get_deposit_rate(off.sale_price), 2)
                    else null
                end,
                'cta', case off.offer_type
                    when 'standard'::public.offer_type then
                        jsonb_build_object('kind', 'add_to_bag', 'bag_type', 'standard', 'label', 'Add to Bag', 'url', null)
                    when 'preorder'::public.offer_type then
                        jsonb_build_object('kind', 'add_to_bag', 'bag_type', 'preorder', 'label', 'Preorder', 'url', null)
                    else null
                end
            ) as sib
        from public.offers off
        join public.product_variants pv on pv.id = off.variant_id
        join public.products p on p.id = pv.product_id
        left join public.brands b on b.id = p.brand_id
        where pv.product_id = v_product_id
          and p.is_active
          and pv.is_active
          and (p.brand_id is null or (b.id is not null and b.is_active))
          and off.offer_type = v_offer_type
          and off.status = 'active'::public.offer_status
          and (
            off.quantity > 0
            or off.offer_type <> 'standard'::public.offer_type
            or exists (
                select 1
                from public.order_items oi
                join public.orders o3 on o3.id = oi.order_id
                where oi.offer_id = off.id
                  and v_bag_type is not null
                  and o3.bag_type = v_bag_type
                  and o3.status in (
                    'bag'::public.order_status,
                    'payment_due'::public.order_status
                  )
                  and (
                    o3.user_id = auth.uid()
                    or (p_session_id is not null and o3.sid = p_session_id)
                  )
            )
          )
    ),
    ranked as (
        select
            c.offer_id, c.sku, c.product_slug, c.sale_price, c.order_item_id,
            c.sib || jsonb_build_object('order_item_id', c.order_item_id) as sib,
            (c.order_item_id is not null) as owned,
            row_number() over (
                order by c.same_variant   desc,
                         c.same_condition desc,
                         c.cond_distance  asc,
                         c.sale_price     asc
            ) as rank
        from candidate c
    ),
    counted as (
        select
            r.*,
            row_number() over (partition by r.owned order by r.rank) as rank_in_side,
            count(*) filter (where r.owned) over () as owned_total
        from ranked r
    ),
    marked as (
        select
            c.*,
            (
                c.owned
                or c.rank_in_side <= greatest(coalesce(p_limit, 5) - c.owned_total, 0)
            ) as kept
        from counted c
    )
    select
        coalesce(
            jsonb_agg(m.sib order by m.rank) filter (where m.kept),
            '[]'::jsonb
        ),
        coalesce(count(*) filter (where not m.kept), 0),
        (
            select jsonb_build_object(
                     'product_slug', dropped.product_slug,
                     'sku', dropped.sku
                   )
            from marked dropped
            where not dropped.kept
            order by dropped.rank
            limit 1
        )
      into v_units, v_remaining, v_more
    from marked m;

    return jsonb_build_object(
        'units', coalesce(v_units, '[]'::jsonb),
        'remaining', coalesce(v_remaining, 0),
        'more', v_more
    );
end;
$function$;

-- Keep get_bag_siblings anchors aligned with active parent/variant/brand gates.
create or replace function public.get_bag_siblings(
  p_order_id uuid,
  p_session_id text default null::text,
  p_limit integer default 5
) returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $function$
declare
    v_result jsonb;
begin
    if not exists (
        select 1 from public.orders ord
        where ord.id = p_order_id
          and ord.status in (
            'bag'::public.order_status,
            'payment_due'::public.order_status
          )
          and (
            ord.user_id = auth.uid()
            or (p_session_id is not null and ord.sid = p_session_id)
          )
    ) then
        raise log 'get_bag_siblings: DENIED. Bag not found or access denied for order=%, uid=%, sid_hash=%',
            p_order_id, auth.uid(), md5(coalesce(p_session_id, ''));
        raise exception 'Bag not found or access denied';
    end if;

    select jsonb_object_agg(anchors.product_id::text, anchors.group_units)
      into v_result
    from (
        select
            pv.product_id,
            public.get_offer_siblings(
                (array_agg(oi.offer_id order by oi.created_at, oi.id))[1],
                p_session_id,
                p_limit
            ) as group_units
        from public.order_items oi
        join public.offers off on off.id = oi.offer_id
        join public.product_variants pv on pv.id = off.variant_id
        join public.products p on p.id = pv.product_id
        left join public.brands b on b.id = p.brand_id
        where oi.order_id = p_order_id
          and p.is_active
          and pv.is_active
          and (p.brand_id is null or (b.id is not null and b.is_active))
        group by pv.product_id
    ) anchors;

    return coalesce(v_result, '{}'::jsonb);
end;
$function$;
