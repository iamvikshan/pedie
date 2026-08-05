-- Repairs the two PLP functions that 20260805124652 broke.
--
-- THIS WAS A LIVE BREAKAGE, and mine. That migration deleted five columns from
-- vw_storefront_plp — conditions, discount_badge, in_stock, product_images,
-- representative_price — after checking which VIEWS depended on them. Postgres
-- enforces view dependencies, so that check was free and complete. Functions
-- hold their bodies as TEXT and fail only when called, so Postgres said nothing,
-- and both PLP functions had been failing since:
--
--   ERROR: column plp.conditions does not exist
--
-- That is the shop grid, every filter, the facet counts and search. The comment
-- in that migration even said these functions "are checked after this migration
-- lands" — they were not. Writing the caveat down is not the same as acting on
-- it, and the only real defence is calling the thing.
--
-- Both are rewritten for the per-offer card rather than patched:
--   plp.conditions && p_conditions   ->  plp.condition_grade = ANY(...)
--   plp.discount_badge IS NOT NULL   ->  plp.discount_pct IS NOT NULL
--
-- The array membership test is gone because a card is one offer with ONE grade,
-- so an overlap operator no longer has two arrays to overlap.

-- ─────────────────────────────────────────────────────────────────────────────
-- get_filtered_products
-- ─────────────────────────────────────────────────────────────────────────────
-- The return type changes, so this is a drop and create; CREATE OR REPLACE
-- cannot alter a function's signature.
--
-- It now returns `SETOF public.vw_storefront_plp` instead of restating the card's
-- columns in a RETURNS TABLE. That list had drifted from the view it was built
-- from — which is exactly how this broke — and a row type cannot drift from
-- itself. One definition of a card, and the function inherits every future
-- column for free.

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
        CASE WHEN p_sort = 'price-asc'  THEN plp.price END ASC,
        CASE WHEN p_sort = 'price-desc' THEN plp.price END DESC,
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

-- ─────────────────────────────────────────────────────────────────────────────
-- get_facet_counts
-- ─────────────────────────────────────────────────────────────────────────────
-- Same two substitutions. Counts are now CARDS rather than products, which is
-- the honest number: it is what the grid beneath the facet will actually show.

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
        SELECT pv.storage AS val, count(DISTINCT f.product_id)::int AS cnt
        FROM filtered f
        JOIN public.product_variants pv ON pv.product_id = f.product_id
        GROUP BY pv.storage
    ),
    color_family_counts AS (
        SELECT cd.family AS val,
               count(DISTINCT f.product_id)::int AS cnt,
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
               count(DISTINCT f.product_id)::int AS cnt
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
