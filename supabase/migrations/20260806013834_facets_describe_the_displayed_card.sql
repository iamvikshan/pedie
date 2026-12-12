-- Facets describe the cards below them.
--
-- vw_offer_cards is one row per offer and every row carries the offer's own
-- sale_price, storage and color. The filter and facet functions were still
-- judging those rows by group facts: the price predicates read the min/max
-- window over the whole (product_id, offer_type) group, and the storage and
-- colour predicates asked whether ANY variant of the product matched. A card
-- could therefore pass a price window its displayed price sits outside, and a
-- storage or colour facet its own label does not satisfy — the facet summary
-- and the page beneath it were two different sets, which the storefront
-- contract forbids.
--
-- The fix is to judge each row by the facts it displays. The price predicates
-- read the row's own sale_price, the storage predicate reads the row's own
-- storage, and the colour predicate maps the row's own color through
-- color_dictionary. The group-level price_min/price_max stay on the card as
-- information (the range the offer sits in) but no longer drive filtering, and
-- the facet summaries are built from the same displayed facts so the numbers
-- always describe the page.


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

  -- An empty array means "nothing selected", NOT "match nothing".
  IF p_conditions        = '{}'::text[] THEN p_conditions        := NULL; END IF;
  IF p_storage           = '{}'::text[] THEN p_storage           := NULL; END IF;
  IF p_filter_colors     = '{}'::text[] THEN p_filter_colors     := NULL; END IF;
  IF p_filter_categories = '{}'::text[] THEN p_filter_categories := NULL; END IF;
  IF p_filter_brands     = '{}'::text[] THEN p_filter_brands     := NULL; END IF;

  -- A public caller must not be able to ask for an unbounded or negative page.
  p_limit  := LEAST(GREATEST(p_limit, 1), 100);
  p_offset := GREATEST(p_offset, 0);
  RETURN QUERY
    WITH matched AS (
      SELECT plp.*
      FROM public.vw_offer_cards plp
      WHERE
        -- The card's own price, not the group range it sits inside: a card
        -- displaying 8k must not answer a "10k and up" filter just because a
        -- sibling offer in the same (product, offer_type) group costs 12k.
        (p_price_min IS NULL OR plp.sale_price >= p_price_min)
        AND (p_price_max IS NULL OR plp.sale_price <= p_price_max)
        AND (
          p_collection_slug IS NULL
          OR plp.offer_id IN (
            SELECT m.offer_id
            FROM public.vw_collection_members m
              JOIN public.collections c ON c.id = m.collection_id
            WHERE c.slug = p_collection_slug
              AND c.is_active
              AND (c.starts_at IS NULL OR c.starts_at <= now())
              AND (c.ends_at   IS NULL OR c.ends_at   >= now())
          )
        )
        AND (p_search_query IS NULL OR plp.product_id IN (
            SELECT id FROM public.products
            WHERE fts @@ websearch_to_tsquery('english', p_search_query)
        ))
        -- One card, one grade.
        AND (p_conditions IS NULL OR plp.condition_grade::text = ANY(p_conditions))
        -- Storage and colour judge the card's own variant, so the grid can never
        -- show a 128GB card under a 256GB facet.
        AND (p_storage IS NULL OR plp.storage = ANY(p_storage))
        AND (p_filter_colors IS NULL OR EXISTS (
            SELECT 1 FROM public.color_dictionary cd
            WHERE cd.name = plp.color AND cd.family = ANY(p_filter_colors)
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
    ),
    ranked AS (
      -- Pick the representative (cheapest) card AFTER filtering so a matching
      -- non-representative offer (e.g., Grade B when Grade A is cheaper) is not
      -- hidden by the unfiltered is_representative flag.
      SELECT
        m.*,
        row_number() OVER (
          PARTITION BY m.product_id, m.offer_type
          ORDER BY m.sale_price, m.offer_id
        ) AS _match_rn
      FROM matched m
    )
    SELECT
      r.product_id, r.product_name, r.product_slug, r.brand_name, r.brand_slug,
      r.category_name, r.category_slug, r.offer_type, r.offer_id, r.sku,
      r.condition_grade, r.storage, r.color, r.image_url, r.sale_price,
      r.list_price, r.discount_pct, r.msrp, r.market_saving_pct, r.quantity,
      r.source, r.source_url, r.offer_created_at, r.offer_count, r.price_min,
      r.price_max, r.is_representative, r.badge_kind, r.badge_label
    FROM ranked r
    WHERE (p_collection_slug IS NOT NULL OR r._match_rn = 1)
    ORDER BY
        CASE WHEN p_sort = 'price-asc'  THEN r.sale_price END ASC,
        CASE WHEN p_sort = 'price-desc' THEN r.sale_price END DESC,
        CASE WHEN p_sort = 'newest'     THEN r.offer_created_at END DESC,
        r.offer_id DESC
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

  -- An empty array means "nothing selected", NOT "match nothing".
  IF p_conditions        = '{}'::text[] THEN p_conditions        := NULL; END IF;
  IF p_storage           = '{}'::text[] THEN p_storage           := NULL; END IF;
  IF p_filter_colors     = '{}'::text[] THEN p_filter_colors     := NULL; END IF;
  IF p_filter_categories = '{}'::text[] THEN p_filter_categories := NULL; END IF;
  IF p_filter_brands     = '{}'::text[] THEN p_filter_brands     := NULL; END IF;
  RETURN (
    WITH
    matched AS (
        -- Must count exactly the set get_filtered_products returns, or the facet
        -- numbers describe a different page than the one below them. Filter first,
        -- then pick the representative card per (product_id, offer_type).
        SELECT plp.*
        FROM public.vw_offer_cards plp
        WHERE
          (p_price_min IS NULL OR plp.sale_price >= p_price_min)
          AND (p_price_max IS NULL OR plp.sale_price <= p_price_max)
          AND (
            p_collection_slug IS NULL
            OR plp.offer_id IN (
              SELECT m.offer_id
              FROM public.vw_collection_members m
                JOIN public.collections c ON c.id = m.collection_id
              WHERE c.slug = p_collection_slug
                AND c.is_active
                AND (c.starts_at IS NULL OR c.starts_at <= now())
                AND (c.ends_at   IS NULL OR c.ends_at   >= now())
            )
          )
          AND (p_search_query IS NULL OR plp.product_id IN (
              SELECT id FROM public.products
              WHERE fts @@ websearch_to_tsquery('english', p_search_query)
          ))
          AND (p_conditions IS NULL OR plp.condition_grade::text = ANY(p_conditions))
          AND (p_storage IS NULL OR plp.storage = ANY(p_storage))
          AND (p_filter_colors IS NULL OR EXISTS (
              SELECT 1 FROM public.color_dictionary cd
              WHERE cd.name = plp.color AND cd.family = ANY(p_filter_colors)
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
    ranked AS (
        SELECT
          m.*,
          row_number() OVER (
            PARTITION BY m.product_id, m.offer_type
            ORDER BY m.sale_price, m.offer_id
          ) AS _match_rn
        FROM matched m
    ),
    filtered AS (
        SELECT r.*
        FROM ranked r
        WHERE (p_collection_slug IS NOT NULL OR r._match_rn = 1)
    ),
    condition_counts AS (
        SELECT f.condition_grade::text AS val, count(*)::int AS cnt
        FROM filtered f
        GROUP BY f.condition_grade
    ),
    storage_counts AS (
        -- The card's own storage, not every variant of its product: a grid
        -- showing one 128GB card must not claim to hold 256GB units.
        SELECT f.storage AS val, count(*)::int AS cnt
        FROM filtered f
        GROUP BY f.storage
    ),
    color_family_counts AS (
        SELECT cd.family AS val,
               count(*)::int AS cnt,
               (array_agg(cd.hex_code ORDER BY cd.hex_code))[1] AS hex_code,
               (array_agg(cd.is_light ORDER BY cd.hex_code))[1] AS is_light
        FROM filtered f
        JOIN public.color_dictionary cd ON cd.name = f.color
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
        -- The range of the PRICES THE CARDS DISPLAY, so the slider cannot offer
        -- a price no card on the page carries.
        SELECT COALESCE(MIN(f.sale_price), 0) AS min_price,
               COALESCE(MAX(f.sale_price), 0) AS max_price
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


-- ─── Proof ───────────────────────────────────────────────────────────────────

do $$
declare
  n_eligible   integer;
  mid_price    numeric;
  test_storage text;
  test_family  text;
  mismatch     integer;
begin
  -- A fresh database (this PR's preview branch, a first deploy) has no
  -- catalogue, so data proofs are gated on the shared listability definition.
  select count(*) into n_eligible
  from public.offers o
  where public.offer_is_listable(o.status, o.quantity, o.offer_type);

  if n_eligible = 0 then
    raise notice 'facet corrections applied; no catalogue, data checks skipped';
    return;
  end if;

  -- A tight price window must return only cards whose displayed price sits
  -- inside it. The median row's actual price is used so the window is not
  -- vacuous.
  select sale_price into mid_price
  from public.vw_offer_cards
  where is_representative
  order by sale_price, offer_id
  offset (select count(*) / 2 from public.vw_offer_cards where is_representative)
  limit 1;

  select count(*) into mismatch
  from public.get_filtered_products(p_price_min => mid_price, p_price_max => mid_price) g
  where g.sale_price <> mid_price;
  if mismatch <> 0 then
    raise exception '% card(s) fall outside the requested price window', mismatch;
  end if;

  -- A storage facet must return only cards that display that storage.
  select storage into test_storage
  from public.vw_offer_cards
  where is_representative and storage is not null
  order by offer_id
  limit 1;

  if test_storage is not null then
    select count(*) into mismatch
    from public.get_filtered_products(p_storage => ARRAY[test_storage]) g
    where g.storage <> test_storage;
    if mismatch <> 0 then
      raise exception '% card(s) display a storage outside the selected facet', mismatch;
    end if;
  end if;

  -- A colour-family facet must return only cards whose colour is in that family.
  select cd.family into test_family
  from public.vw_offer_cards card
  join public.color_dictionary cd on cd.name = card.color
  where card.is_representative
  order by card.offer_id
  limit 1;

  if test_family is not null then
    select count(*) into mismatch
    from public.get_filtered_products(p_filter_colors => ARRAY[test_family]) g
    where not exists (
      select 1 from public.color_dictionary cd
      where cd.name = g.color and cd.family = test_family
    );
    if mismatch <> 0 then
      raise exception '% card(s) display a colour outside the selected family', mismatch;
    end if;
  end if;

  -- And the facet summary still describes the page it rides on.
  if (select count(*) from public.vw_offer_cards where is_representative)
     <> (select (public.get_facet_counts()->>'total')::integer) then
    raise exception 'facet total disagrees with the grid';
  end if;

  raise notice 'facets verified: every filter returns only cards it describes';
end $$;
