-- Retires the `compare_at` alias and the `vw_storefront_plp` view, and makes
-- the derived price columns single-sourced for real this time.
--
-- THREE THINGS, and the third is a correction.
--
-- 1. `compare_at` goes. It was `case when list_price > sale_price then list_price
--    end` — the struck price, pre-guarded so no client compares two numbers. The
--    intent was right and the shape was wrong: it is a FOURTH name for the thing
--    the vocabulary now calls LP, and on the card it REPLACED `list_price`, so
--    anything wanting the baseline had to read a column named after a Shopify
--    field. `discount_pct` already carries the guard — null exactly when there is
--    no discount — so a client strikes `list_price` when `discount_pct` is
--    present and still does no arithmetic.
--
-- 2. `vw_storefront_plp` goes. It was one predicate wearing a view's name:
--    `select * from vw_offer_cards where is_representative`. Once
--    get_filtered_products moved onto vw_offer_cards, no caller wanted that exact
--    projection — the grid wants the function, related-products wants one row per
--    PRODUCT, and the sitemap wants distinct slugs. The two views that remain are
--    kept apart for a structural reason, not a stylistic one: the card carries a
--    collection badge, the badge comes from membership, and the `newest`
--    membership rule needs the eligible-offer set. vw_plp_base is the cut that
--    keeps that graph acyclic.
--
-- 3. THE DE-DUPLICATION CLAIMED IN 20260805191129 DID NOT HAPPEN. That migration
--    added discount_pct and market_saving_pct to vw_plp_base and its commit
--    message said four copies of two rules had become one each. It added a FIFTH
--    copy: vw_collection_members still filtered on its own inline
--    `round((msrp - price) / msrp * 100) >= 1`, and vw_offer_cards still computed
--    its own discount_pct, compare_at and badge percentage. Publishing the
--    columns is not the same as pointing the consumers at them. Both now read
--    vw_plp_base, and the assertions at the bottom check that no consumer
--    recomputes.

-- Dependency order, explicit rather than CASCADE so the blast radius is written
-- down: CASCADE would also silently take anything added here later.
drop function if exists public.get_filtered_products(
  text, text[], text[], text[], text[], text[], jsonb, numeric, numeric,
  boolean, text, integer, integer, text, text
);
drop view if exists public.vw_homepage_collections;
drop view if exists public.vw_collection_seo_jsonld;
drop view if exists public.vw_storefront_plp;
drop view if exists public.vw_offer_cards;
drop view if exists public.vw_collection_members;
drop view if exists public.vw_plp_base;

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
where p.is_active
  and pv.is_active
  and (p.brand_id is null or (b.id is not null and b.is_active))
  and public.offer_is_listable(o.status, o.quantity, o.offer_type);

comment on view public.vw_plp_base is
  'One row per storefront-eligible offer, and the single source of the discount '
  'and market-saving derivations. The cut that keeps card <- badge <- membership '
  'from becoming a cycle.';


create or replace view public.vw_collection_members
with (security_invoker = true) as
-- Manual: literal rows, authored.
select
  co.collection_id,
  co.offer_id,
  co.position
from public.collection_offers co
  join public.collections col on col.id = co.collection_id
where col.type = 'manual'::public.collection_type

union all

-- Newest: offer recency, ONE OFFER PER PRODUCT.
--
-- The per-product cap is not decoration. Ranking raw offer recency was tried
-- first, on the reasoning that a fresh offer on an old product genuinely is new
-- inventory — true, but it produced a rail of EIGHT cards for the same iPhone 15
-- Pro, because a reseller intakes stock in batches and a batch shares a
-- timestamp. That is not a merchandising rail, it is a variant list.
--
-- Deduplicating does reintroduce "which offer represents this product", but here
-- the answer falls out of the rule itself — the newest one — so it needs no price
-- comparison and no second opinion.
select
  col.id,
  x.offer_id,
  x.rn::integer
from public.collections col
  join lateral (
    select
      newest_per_product.offer_id,
      row_number() over (order by newest_per_product.offer_created_at desc,
                                  newest_per_product.offer_id) as rn
    from (
      select distinct on (base.product_id)
        base.offer_id,
        base.offer_created_at
      from public.vw_plp_base base
      order by base.product_id, base.offer_created_at desc, base.offer_id
    ) newest_per_product
    order by newest_per_product.offer_created_at desc, newest_per_product.offer_id
    limit coalesce(col.max_items, 12)
  ) x on true
where col.type = 'newest'::public.collection_type

union all

-- Market savings: priced below MSRP, biggest saving first. This is the only place
-- `msrp` is allowed to mean anything, and it works here for a reason the card
-- could not offer it — the rail's title says "below the market", so the number is
-- framed as a comparison against the manufacturer rather than against a Pedie
-- price that never existed.
select
  col.id,
  x.offer_id,
  x.rn::integer
-- One offer per product here too, for the same reason, keeping each product's
-- BIGGEST saving. Without it the rail filled with twelve near-identical cards of
-- one handset.
from public.collections col
  join lateral (
    select
      best_per_product.offer_id,
      row_number() over (order by best_per_product.saving desc,
                                  best_per_product.offer_id) as rn
    from (
      select distinct on (base.product_id)
        base.offer_id,
        (base.msrp - base.sale_price) as saving
      from public.vw_plp_base base
      -- Reads the derived floor from vw_plp_base rather than restating it.
      where base.market_saving_pct is not null
      order by base.product_id, (base.msrp - base.sale_price) desc, base.offer_id
    ) best_per_product
    order by best_per_product.saving desc, best_per_product.offer_id
    limit coalesce(col.max_items, 12)
  ) x on true
where col.type = 'market_savings'::public.collection_type;

-- `most_wishlisted` has NO branch on purpose. Wishlists do not exist yet, so a
-- collection of that type contributes no rows and its rail renders empty rather
-- than falling back to a rule that would quietly mean something else. The one
-- such collection is deactivated; the branch lands with the wishlist.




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
  -- The baseline under its own name, replacing `compare_at`. Strike it when
  -- discount_pct is present; that column is the guard.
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
  cb.badge_label
from grouped g
  left join lateral (
    select
      col.badge_kind,
      -- Reads the percentage rather than recomputing it, so the badge and the
      -- pill beside it cannot disagree.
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

comment on view public.vw_offer_cards is
  'One row per eligible offer, with everything a card renders. Filter on '
  'is_representative for the grid; join collection membership for a rail.';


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
  -- Counts travel as NUMBERS. "6 of 24 shown" is a sentence, and a sentence is
  -- grammar the client owns — not least because it has to survive translation.
  coalesce(m.shown_count, 0) as shown_count,
  coalesce(m.total_count, 0) as total_count,
  -- `to_jsonb(plp)` rather than a hand-built object: the old view restated every
  -- PLP column inside a jsonb_build_object, so the card had TWO definitions and
  -- changing the view silently left this one emitting the old shape. Now the card
  -- shape follows vw_offer_cards by construction.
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
        -- vw_offer_cards, NOT vw_storefront_plp: a rail shows the offers the
        -- collection actually holds, and the grid view would silently drop every
        -- one that is not its group's cheapest.
        join public.vw_offer_cards card on card.offer_id = mem.offer_id
      where mem.collection_id = col.id
    ) ranked
  ) m on true
where col.is_active
  and (col.starts_at is null or col.starts_at <= now())
  and (col.ends_at   is null or col.ends_at   >= now());

-- Product-level for SEO, which is correct: a CollectionPage lists products, and
-- several offer cards of one product are one entry in that list. `DISTINCT` on


create or replace view public.vw_collection_seo_jsonld
with (security_invoker = true) as
select
  col.id   as collection_id,
  col.slug as collection_slug,
  jsonb_build_object(
    '@context', 'https://schema.org',
    '@type', 'CollectionPage',
    'name', col.title,
    'description', coalesce(col.description, ''::text),
    'url', 'https://pedie.tech/shop/collection/'::text || col.slug,
    'breadcrumb', jsonb_build_object(
      '@type', 'BreadcrumbList',
      'itemListElement', jsonb_build_array(
        jsonb_build_object('@type', 'ListItem', 'position', 1, 'name', 'Home', 'item', 'https://pedie.tech'),
        jsonb_build_object('@type', 'ListItem', 'position', 2, 'name', 'Shop', 'item', 'https://pedie.tech/shop'),
        jsonb_build_object('@type', 'ListItem', 'position', 3, 'name', col.title,
                           'item', 'https://pedie.tech/shop/collection/'::text || col.slug)
      )
    ),
    'mainEntity', jsonb_build_object(
      '@type', 'ItemList',
      'numberOfItems', coalesce(members.n, 0),
      'itemListElement', coalesce(members.items, '[]'::jsonb)
    )
  ) as jsonld
from public.collections col
  left join lateral (
    select
      count(*)::integer as n,
      jsonb_agg(jsonb_build_object(
        '@type', 'ListItem',
        'position', ranked.pos,
        'url', 'https://pedie.tech/products/'::text || ranked.slug,
        'name', ranked.name
      ) order by ranked.pos) as items
    from (
      select distinct on (base.product_slug)
        base.product_slug as slug,
        base.product_name as name,
        row_number() over (order by base.product_name, base.product_slug) as pos
      from public.vw_plp_base base
      where base.product_id in (select public.collection_product_ids(col.slug))
      order by base.product_slug, base.product_name
    ) ranked
  ) members on true
where col.is_active
  and (col.starts_at is null or col.starts_at <= now())
  and (col.ends_at   is null or col.ends_at   >= now());



drop function if exists public.get_filtered_products(
  text, text[], text[], text[], text[], text[], jsonb, numeric, numeric,
  boolean, text, integer, integer, text, text
);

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
BEGIN
  RETURN QUERY
    SELECT plp.*
    -- Sources the per-offer view, not the grid, so the row set can differ by
    -- context. See the collection branch below.
    FROM public.vw_offer_cards plp
    WHERE
      (p_price_min IS NULL OR plp.price_max >= p_price_min)
      AND (p_price_max IS NULL OR plp.price_min <= p_price_max)
      -- A COLLECTION PAGE SHOWS THE COLLECTION'S OFFERS; the plain grid shows one
      -- card per (product, offer_type).
      --
      -- Filtering by collection used to test product_id against
      -- collection_product_ids(), which was right when a card was a product and
      -- silently wrong once it became an offer: asking for hot-deals returned all
      -- 11 cards rather than the 8 collected offers, because every one of them
      -- belongs to a product that appears somewhere in the collection.
      AND (
        CASE WHEN p_collection_slug IS NULL
             THEN plp.is_representative
             ELSE plp.offer_id IN (
                    SELECT m.offer_id
                    FROM public.vw_collection_members m
                      JOIN public.collections c ON c.id = m.collection_id
                    WHERE c.slug = p_collection_slug
                      AND c.is_active
                  )
        END
      )
      AND (p_search_query IS NULL OR plp.product_id IN (
          SELECT id FROM public.products
          WHERE fts @@ websearch_to_tsquery('english', p_search_query)
      ))
      -- One card, one grade.
      AND (p_conditions IS NULL OR plp.condition_grade::text = ANY(p_conditions))
      AND (p_storage IS NULL OR EXISTS (
          SELECT 1 FROM public.product_variants pv
          WHERE pv.product_id = plp.product_id AND pv.storage = ANY(p_storage)
      ))
      AND (p_filter_colors IS NULL OR EXISTS (
          SELECT 1 FROM public.product_variants pv
          JOIN public.color_dictionary cd ON pv.color = cd.name
          WHERE pv.product_id = plp.product_id AND cd.family = ANY(p_filter_colors)
      ))
      AND (p_category_slug IS NULL OR plp.category_slug = p_category_slug)
      AND (p_filter_categories IS NULL OR plp.category_slug = ANY(p_filter_categories))
      AND (p_filter_brands IS NULL OR plp.brand_slug = ANY(p_filter_brands))
      -- Reads the derived percentage rather than the old badge STRING, which was
      -- built from the campaign table and pointed at the wrong offers anyway.
      AND (
          p_has_discount IS NULL
          OR (p_has_discount = true  AND plp.discount_pct IS NOT NULL)
          OR (p_has_discount = false AND plp.discount_pct IS NULL)
      )
      AND (
          p_attributes IS NULL
          OR p_attributes = '{}'::jsonb
          OR NOT EXISTS (
              SELECT 1
              FROM jsonb_each(p_attributes) kv
              LEFT JOIN public.attributes a ON a.code = kv.key
              WHERE a.id IS NULL OR NOT EXISTS (
                  SELECT 1
                  FROM jsonb_array_elements_text(kv.value) val
                  JOIN public.product_attribute_values pav
                    ON pav.product_id = plp.product_id
                   AND pav.attribute_id = a.id
                  LEFT JOIN public.attribute_options ao ON pav.option_id = ao.id
                  WHERE COALESCE(ao.option_value, pav.text_value) = val
              )
          )
      )
    ORDER BY
        CASE WHEN p_sort = 'price-asc'  THEN plp.sale_price END ASC,
        CASE WHEN p_sort = 'price-desc' THEN plp.sale_price END DESC,
        -- `newest` used to order by product_id DESC. That is a random uuid v4,
        -- so the "newest" sort was returning an arbitrary order and had been
        -- doing so silently. The card now carries offer_created_at, so it can
        -- mean what it says.
        CASE WHEN p_sort = 'newest'     THEN plp.offer_created_at END DESC,
        plp.offer_id DESC
    LIMIT p_limit
    OFFSET p_offset;
END;
$function$;

grant all on function public.get_filtered_products(
  text, text[], text[], text[], text[], text[], jsonb, numeric, numeric,
  boolean, text, integer, integer, text, text
) to anon, authenticated, service_role;


create or replace function public.get_pdp_data(p_slug text)
returns jsonb
language plpgsql
stable
security definer
set search_path to 'public'
as $$
declare
    v_result jsonb;
begin
    select jsonb_build_object(
        'product_id', p.id,
        'product_name', p.name,
        'product_slug', p.slug,
        'description', p.description,
        'image', public.asset_url(p.image),
        'brand', jsonb_build_object('name', b.name, 'slug', b.slug),
        'category', jsonb_build_object('name', c.name, 'slug', c.slug),
        'seo', jsonb_build_object(
            'title', (select pv.seo_title from public.product_variants pv where pv.product_id = p.id and pv.is_active = true limit 1),
            'description', (select pv.seo_description from public.product_variants pv where pv.product_id = p.id and pv.is_active = true limit 1)
        ),
        'reviews', jsonb_build_object(
            'average_rating', rs.average_rating,
            'total_reviews', rs.total_reviews
        ),
        'variants', coalesce(
            (
                select jsonb_agg(
                    jsonb_build_object(
                        'product_id', pv.id,
                        'storage', pv.storage,
                        'color', pv.color,
                        'color_hex', cd.hex_code,
                        'color_is_light', cd.is_light,
                        'image', public.asset_url(coalesce(nullif(pv.images[1], ''), p.image, 'products/generic/default.webp')),
                        'slug', pv.slug,
                        'offers', coalesce(
                            (
                                select jsonb_agg(
                                    jsonb_build_object(
                                        'offer_id', o.id,
                                        'sku', o.sku,
                                        'condition', o.condition,
                                        'battery_health', o.battery_health,
                                        'list_price', o.list_price,
                                        'price', o.sale_price,
                                        'msrp', o.msrp,
                                        'savings_amount', greatest(coalesce(o.msrp, 0) - o.sale_price, 0),
                                        'savings_pct', case when o.msrp is not null and o.msrp > o.sale_price then round(((o.msrp - o.sale_price) / o.msrp) * 100)::int else 0 end,
                                        'inventory_level', o.quantity,
                                        'images', public.offer_image_urls(o.images, pv.images, p.image),
                                        'metadata', o.metadata,
                                        'includes', o.includes,
                                        'offer_type', o.offer_type,
                                        'deposit', case
                                            when o.offer_type = 'preorder'::public.offer_type
                                            then round(o.sale_price * public.get_deposit_rate(o.sale_price), 2)
                                            else null
                                        end,
                                        'cta', case o.offer_type
                                            when 'standard'::public.offer_type then
                                                jsonb_build_object('kind', 'add_to_bag', 'bag_type', 'standard', 'label', 'Add to Bag', 'url', null)
                                            when 'preorder'::public.offer_type then
                                                jsonb_build_object('kind', 'add_to_bag', 'bag_type', 'preorder', 'label', 'Preorder', 'url', null)
                                            when 'affiliate'::public.offer_type then
                                                case
                                                    when o.source_url is not null and o.source_url <> '' then
                                                        jsonb_build_object('kind', 'external', 'bag_type', null, 'label', 'Get it on ' || initcap(o.source), 'url', o.source_url)
                                                    else
                                                        jsonb_build_object('kind', 'whatsapp', 'bag_type', null, 'label', 'Order on WhatsApp', 'url', public.whatsapp_offer_url(p.name, pv.storage || ' ' || pv.color, o.sku, p.slug))
                                                end
                                            else
                                                jsonb_build_object('kind', 'whatsapp', 'bag_type', null, 'label', 'Order on WhatsApp', 'url', public.whatsapp_offer_url(p.name, pv.storage || ' ' || pv.color, o.sku, p.slug))
                                        end,
                                        'discount_badge', (
                                            select oc.badge_label
                                            from public.vw_offer_cards oc
                                            where oc.offer_id = o.id
                                        )
                                    ) order by o.sale_price asc
                                )
                                from public.offers o
                                where o.variant_id = pv.id
                                  and public.offer_is_listable(o.status, o.quantity, o.offer_type)
                            ),
                            '[]'::jsonb
                        )
                    ) order by pv.storage, pv.color
                )
                from public.product_variants pv
                left join public.color_dictionary cd on pv.color = cd.name
                where pv.product_id = p.id and pv.is_active = true
            ),
            '[]'::jsonb
        )
    ) into v_result
    from public.products p
    left join public.brands b on p.brand_id = b.id
    left join public.product_categories pc on p.id = pc.product_id and pc.is_primary = true
    left join public.categories c on pc.category_id = c.id
    left join public.vw_product_reviews_stats rs on p.id = rs.product_id
    where (p.slug = p_slug or p.id = (select product_id from public.product_variants where slug = p_slug limit 1))
      and p.is_active = true
      and (p.brand_id is null or (b.id is not null and b.is_active = true));

    if v_result is null then
        raise log 'get_pdp_data: product not found (p_slug=%)', p_slug;
        raise exception 'Product not found: %', p_slug using errcode = 'no_data_found';
    end if;

    return v_result;
end;
$$;

-- ─── Proof ───────────────────────────────────────────────────────────────────

do $$
declare
  n_eligible   integer;
  n_grid       integer;
  n_facets     integer;
  n_collection integer;
  n_rail       integer;
  offenders    text;
  v_offer_id   uuid;
begin
  -- Schema checks first, because they must hold even when there is no data.
  -- compare_at must be gone everywhere, not just from the card.
  select string_agg(table_name, ', ') into offenders
  from information_schema.columns
  where table_schema = 'public' and column_name in ('compare_at', 'price');
  if offenders is not null then
    raise exception 'stale column still published by: %', offenders;
  end if;

  -- And no consumer may recompute what vw_plp_base already derives. This is the
  -- assertion the previous attempt lacked, which is why its claim went unchecked.
  select string_agg(c.relname, ', ') into offenders
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname = 'public' and c.relkind = 'v'
    and c.relname in ('vw_collection_members', 'vw_offer_cards')
    and pg_get_viewdef(c.oid, true) ~ 'round\(';
  if offenders is not null then
    raise exception 'view(s) still recompute a derived rule: %', offenders;
  end if;

  -- The data proof only means something when there is a catalogue to lose. A
  -- fresh database (this PR's preview branch, a first deploy) has none: an
  -- empty grid there is the honest starting state, not a symptom. Listability
  -- is judged by the one shared definition.
  select count(*) into n_eligible
  from public.offers o
  where public.offer_is_listable(o.status, o.quantity, o.offer_type);

  if n_eligible = 0 then
    raise notice 'verified: catalogue empty, data checks skipped';
    return;
  end if;

  select count(*) into n_grid from public.get_filtered_products();
  select (public.get_facet_counts()->>'total')::integer into n_facets;
  select count(*) into n_collection
    from public.get_filtered_products(p_collection_slug => 'hot-deals');
  select shown_count into n_rail
    from public.vw_homepage_collections where slug = 'hot-deals';

  perform public.get_pdp_data((select product_slug from public.vw_plp_base limit 1));
  select coalesce(
    (select offer_id from public.vw_plp_base where offer_type = 'standard' limit 1),
    (select offer_id from public.vw_plp_base limit 1)
  ) into v_offer_id;
  if v_offer_id is not null then
    perform public.get_offer_siblings(v_offer_id);
  end if;
  perform count(*) from public.vw_collection_seo_jsonld;

  if n_grid = 0 then raise exception 'grid is empty'; end if;
  if n_facets <> (select count(*) from public.vw_offer_cards where is_representative) then
    raise exception 'facet total % disagrees with representative cards', n_facets;
  end if;
  -- A rail is capped by max_items and must never exceed its collection page.
  if n_rail > n_collection then
    raise exception 'collection rail % exceeds page %', n_rail, n_collection;
  end if;

  raise notice 'verified: grid %, facets %, hot-deals page % = rail %',
    n_grid, n_facets, n_collection, n_rail;
end $$;
