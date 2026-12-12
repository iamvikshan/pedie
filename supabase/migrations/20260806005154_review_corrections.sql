-- Corrections from review of PR #168. Each was reported by a reviewer, and each
-- was checked against the pre-rewrite original before being accepted.
--
-- Two of these are regressions I introduced and then argued were non-issues. The
-- original get_filtered_products opened with empty-array normalisation for five
-- parameters and with LEAST/GREATEST pagination clamps; rewriting the function
-- onto the per-offer card dropped both. I guessed they had never existed and was
-- wrong — they are at lines 1286-1297 of the squashed baseline. Reading the
-- original beats reasoning about it.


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

  -- An empty array means "nothing selected", NOT "match nothing". The original
  -- function normalised these and the rewrite dropped it, so a caller sending
  -- [] for an untouched facet — which the filter UI does — got an empty grid.
  IF p_conditions        = '{}'::text[] THEN p_conditions        := NULL; END IF;
  IF p_storage           = '{}'::text[] THEN p_storage           := NULL; END IF;
  IF p_filter_colors     = '{}'::text[] THEN p_filter_colors     := NULL; END IF;
  IF p_filter_categories = '{}'::text[] THEN p_filter_categories := NULL; END IF;
  IF p_filter_brands     = '{}'::text[] THEN p_filter_brands     := NULL; END IF;

  -- Also dropped by the rewrite. Without these a public caller can ask for an
  -- unbounded result set, or a negative OFFSET, which errors.
  p_limit  := LEAST(GREATEST(p_limit, 1), 100);
  p_offset := GREATEST(p_offset, 0);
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
                      AND (c.starts_at IS NULL OR c.starts_at <= now())
                      AND (c.ends_at   IS NULL OR c.ends_at   >= now())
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


create or replace function public.get_facet_counts(
  p_category_slug     text    default null,
  p_filter_categories text[]  default null,
  p_filter_brands     text[]  default null,
  p_filter_colors     text[]  default null,
  p_conditions        text[]  default null,
  p_storage           text[]  default null,
  p_attributes        jsonb   default null,
  p_price_min         numeric default null,
  p_price_max         numeric default null,
  p_search_query      text    default null,
  p_has_discount      boolean default null,
  p_collection_slug   text    default null
)
returns json
language plpgsql
stable
security invoker
set search_path to 'public'
as $function$
BEGIN

  -- An empty array means "nothing selected", NOT "match nothing". The original
  -- function normalised these and the rewrite dropped it, so a caller sending
  -- [] for an untouched facet — which the filter UI does — got an empty grid.
  IF p_conditions        = '{}'::text[] THEN p_conditions        := NULL; END IF;
  IF p_storage           = '{}'::text[] THEN p_storage           := NULL; END IF;
  IF p_filter_colors     = '{}'::text[] THEN p_filter_colors     := NULL; END IF;
  IF p_filter_categories = '{}'::text[] THEN p_filter_categories := NULL; END IF;
  IF p_filter_brands     = '{}'::text[] THEN p_filter_brands     := NULL; END IF;
  RETURN (
    WITH
    filtered AS (
        -- Must count exactly the set get_filtered_products returns, or the facet
        -- numbers describe a different page than the one below them.
        SELECT plp.*
        FROM public.vw_offer_cards plp
        WHERE
          (p_price_min IS NULL OR plp.price_max >= p_price_min)
          AND (p_price_max IS NULL OR plp.price_min <= p_price_max)
          AND (
            CASE WHEN p_collection_slug IS NULL
                 THEN plp.is_representative
                 ELSE plp.offer_id IN (
                        SELECT m.offer_id
                        FROM public.vw_collection_members m
                          JOIN public.collections c ON c.id = m.collection_id
                        WHERE c.slug = p_collection_slug
                      AND c.is_active
                      AND (c.starts_at IS NULL OR c.starts_at <= now())
                      AND (c.ends_at   IS NULL OR c.ends_at   >= now())
                      )
            END
          )
          AND (p_search_query IS NULL OR plp.product_id IN (
              SELECT id FROM public.products
              WHERE fts @@ websearch_to_tsquery('english', p_search_query)
          ))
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
          AND (
              p_has_discount IS NULL
              OR (p_has_discount = true  AND plp.discount_pct IS NOT NULL)
              OR (p_has_discount = false AND plp.discount_pct IS NULL)
          )
          AND (
              p_attributes IS NULL OR p_attributes = '{}'::jsonb
              OR NOT EXISTS (
                  SELECT 1 FROM jsonb_each(p_attributes) kv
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
    ),
    condition_counts AS (
        SELECT f.condition_grade::text AS val, count(*)::int AS cnt
        FROM filtered f
        GROUP BY f.condition_grade
    ),
    storage_counts AS (
        SELECT pv.storage AS val, count(DISTINCT f.offer_id)::int AS cnt
        FROM filtered f
        JOIN public.product_variants pv ON pv.product_id = f.product_id
        GROUP BY pv.storage
    ),
    color_family_counts AS (
        SELECT cd.family AS val,
               count(DISTINCT f.offer_id)::int AS cnt,
               (array_agg(cd.hex_code ORDER BY cd.hex_code))[1] AS hex_code,
               (array_agg(cd.is_light ORDER BY cd.hex_code))[1] AS is_light
        FROM filtered f
        JOIN public.product_variants pv ON pv.product_id = f.product_id
        JOIN public.color_dictionary cd ON pv.color = cd.name
        GROUP BY cd.family
    ),
    brand_counts AS (
        SELECT f.brand_slug AS val, f.brand_name, count(*)::int AS cnt
        FROM filtered f
        WHERE f.brand_slug IS NOT NULL
        GROUP BY f.brand_slug, f.brand_name
    ),
    category_counts AS (
        SELECT f.category_slug AS val, f.category_name AS cat_name, count(*)::int AS cnt
        FROM filtered f
        WHERE f.category_slug IS NOT NULL
        GROUP BY f.category_slug, f.category_name
    ),
    attribute_counts AS (
        SELECT a.code AS attr_code,
               COALESCE(ao.option_value, pav.text_value) AS attr_value,
               count(DISTINCT f.offer_id)::int AS cnt
        FROM filtered f
        JOIN public.product_attribute_values pav ON pav.product_id = f.product_id
        JOIN public.attributes a ON pav.attribute_id = a.id AND a.is_filterable = true
        LEFT JOIN public.attribute_options ao ON pav.option_id = ao.id
        GROUP BY a.code, COALESCE(ao.option_value, pav.text_value)
    ),
    discount_status_counts AS (
        SELECT CASE WHEN f.discount_pct IS NOT NULL THEN 'true' ELSE 'false' END AS val,
               count(*)::int AS cnt
        FROM filtered f
        GROUP BY val
    ),
    price_stats AS (
        SELECT COALESCE(MIN(f.price_min), 0) AS min_price,
               COALESCE(MAX(f.price_max), 0) AS max_price
        FROM filtered f
    ),
    total_count AS (
        SELECT count(*)::int AS cnt FROM filtered f
    ),
    agg_conditions AS (
        SELECT COALESCE(jsonb_object_agg(val, cnt), '{}'::jsonb) AS j FROM condition_counts
    ),
    agg_storages AS (
        SELECT COALESCE(jsonb_object_agg(val, cnt), '{}'::jsonb) AS j FROM storage_counts
    ),
    agg_colors AS (
        SELECT COALESCE(
            jsonb_object_agg(val, jsonb_build_object('count', cnt, 'hex_code', hex_code, 'is_light', is_light)),
            '{}'::jsonb
        ) AS j FROM color_family_counts
    ),
    agg_brands AS (
        SELECT COALESCE(
            jsonb_object_agg(val, jsonb_build_object('name', brand_name, 'count', cnt)),
            '{}'::jsonb
        ) AS j FROM brand_counts
    ),
    agg_categories AS (
        SELECT COALESCE(
            jsonb_object_agg(val, jsonb_build_object('name', cat_name, 'count', cnt)),
            '{}'::jsonb
        ) AS j FROM category_counts
    ),
    agg_attributes AS (
        SELECT COALESCE(jsonb_object_agg(attr_code, facet_vals), '{}'::jsonb) AS j
        FROM (
            SELECT attr_code, jsonb_object_agg(attr_value, cnt) AS facet_vals
            FROM attribute_counts
            GROUP BY attr_code
        ) t
    ),
    agg_discount_status AS (
        SELECT COALESCE(jsonb_object_agg(val, cnt), '{}'::jsonb) AS j FROM discount_status_counts
    )
    SELECT json_build_object(
        'conditions',      (SELECT j FROM agg_conditions),
        'storages',        (SELECT j FROM agg_storages),
        'colors',          (SELECT j FROM agg_colors),
        'brands',          (SELECT j FROM agg_brands),
        'categories',      (SELECT j FROM agg_categories),
        'attributes',      (SELECT j FROM agg_attributes),
        'discount_status', (SELECT j FROM agg_discount_status),
        'price_range',     (SELECT jsonb_build_object('min', min_price, 'max', max_price) FROM price_stats),
        'total',           (SELECT cnt FROM total_count)
    )
  );
END;
$function$;

grant all on function public.get_facet_counts(
  text, text[], text[], text[], text[], text[], jsonb, numeric, numeric,
  text, boolean, text
) to anon, authenticated, service_role;


-- Rebuilt only to renumber the JSON-LD list; the rest is unchanged.
drop view if exists public.vw_collection_seo_jsonld;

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
      select
        d.slug,
        d.name,
        row_number() over (order by d.name, d.slug) as pos
      from (
        select distinct on (base.product_slug)
          base.product_slug as slug,
          base.product_name as name
        from public.vw_plp_base base
        where base.product_id in (select public.collection_product_ids(col.slug))
        order by base.product_slug, base.product_name
      ) d
    ) ranked
  ) members on true
where col.is_active
  and (col.starts_at is null or col.starts_at <= now())
  and (col.ends_at   is null or col.ends_at   >= now());





-- The promo payload CHECK used `?`, which only asserts a KEY is present: a
-- payload of `[1,2]` or `{"title": 42}` passed and would have rendered a blank
-- or malformed card. The point of validating at write time was to make the
-- author see the failure, so it has to check the shape it actually needs.
alter table public.collections drop constraint if exists collections_promo_shape;
alter table public.collections
  add constraint collections_promo_shape check (
    promo is null
    or (
      jsonb_typeof(promo) = 'object'
      and jsonb_typeof(promo -> 'title')     = 'string' and btrim(promo ->> 'title')     <> ''
      and jsonb_typeof(promo -> 'cta_label') = 'string' and btrim(promo ->> 'cta_label') <> ''
      and jsonb_typeof(promo -> 'cta_href')  = 'string' and btrim(promo ->> 'cta_href')  <> ''
    ) is true
  );

do $$
declare
  n_grid    integer;
  n_hot     integer;
  n_rail    integer;
  n_empty       integer;
  mismatch      integer;
  has_hot_deals boolean;
begin
  if (select count(*) from public.vw_plp_base) = 0 then
    raise notice 'review corrections applied; no catalogue, data checks skipped';
    return;
  end if;

  select count(*) into n_grid  from public.get_filtered_products();
  select count(*) into n_hot   from public.get_filtered_products(p_collection_slug => 'hot-deals');
  select shown_count into n_rail from public.vw_homepage_collections where slug = 'hot-deals';

  -- An empty array must mean "no filter", not "match nothing".
  select count(*) into n_empty
  from public.get_filtered_products(p_conditions => '{}'::text[]);
  if n_empty <> n_grid then
    raise exception 'empty array filtered the grid: % vs %', n_empty, n_grid;
  end if;

  -- Pagination clamps: an absurd limit must be capped, not honoured.
  if (select count(*) from public.get_filtered_products(p_limit => 100000)) > 100 then
    raise exception 'limit clamp is not applied';
  end if;

  select exists (
    select 1
    from public.collections c
      join public.collection_offers co on co.collection_id = c.id
      join public.vw_plp_base base on base.offer_id = co.offer_id
    where c.slug = 'hot-deals'
      and c.is_active
      and (c.starts_at is null or c.starts_at <= now())
      and (c.ends_at   is null or c.ends_at   >= now())
      and base.discount_pct is not null
  ) into has_hot_deals;

  if has_hot_deals then
    -- NOT a vacuous comparison this time. The earlier proof asserted
    -- page = rail, which 0 = 0 satisfies, so it would have passed with Hot Deals
    -- empty — exactly the state the seed fix exists to prevent.
    if n_hot = 0 or n_rail is null or n_rail = 0 then
      raise exception 'hot-deals is empty: page=%, rail=%', n_hot, n_rail;
    end if;
    -- The rail is capped by max_items and the page is not, so equality only holds
    -- below the cap. Asserting it outright would abort a deploy the day a
    -- collection carries more simultaneous discounts than it shows.
    if n_rail > n_hot then
      raise exception 'rail shows % but the page only has %', n_rail, n_hot;
    end if;
  end if;

  -- And the page must contain exactly the collection's offers, by identity
  -- rather than by count.
  select count(*) into mismatch
  from public.get_filtered_products(p_collection_slug => 'hot-deals') g
  where not exists (
    select 1
    from public.vw_collection_members m
      join public.collections c on c.id = m.collection_id
    where c.slug = 'hot-deals' and m.offer_id = g.offer_id
  );
  if mismatch <> 0 then
    raise exception '% card(s) on the hot-deals page are not members', mismatch;
  end if;

  raise notice 'corrections verified: grid %, hot-deals % = rail %', n_grid, n_hot, n_rail;
end $$;
