-- Disposable SQL regression suite for the offer-card DB migrations (#168).
-- Run with `psql -v ON_ERROR_STOP=1 -f tests/sql/offer_cards.sql`; rolls back all
-- fixture data on completion.

BEGIN;

-- 1. Column-level grant check: anon and authenticated cannot SELECT landed_cost.
DO $$
BEGIN
  IF has_column_privilege('anon', 'public.offers', 'landed_cost', 'SELECT')
     OR has_column_privilege('authenticated', 'public.offers', 'landed_cost', 'SELECT') THEN
    RAISE EXCEPTION 'landed_cost must not be selectable by anon or authenticated';
  END IF;

  IF NOT has_column_privilege('anon', 'public.offers', 'sale_price', 'SELECT') THEN
    RAISE EXCEPTION 'sale_price must be selectable by anon';
  END IF;
END $$;

-- 2. collection_offers write privileges revoked from anon/authenticated.
DO $$
BEGIN
  IF has_table_privilege('anon', 'public.collection_offers', 'INSERT, UPDATE, DELETE')
     OR has_table_privilege('authenticated', 'public.collection_offers', 'INSERT, UPDATE, DELETE') THEN
    RAISE EXCEPTION 'collection_offers must be read-only for anon and authenticated';
  END IF;
END $$;

-- 3. Fixture setup for RLS, badge parity, and filtered representative-card checks.
DO $$
DECLARE
  v_brand_id       uuid := gen_random_uuid();
  v_cat_id         uuid := gen_random_uuid();
  v_prod_id        uuid := gen_random_uuid();
  v_var_id         uuid := gen_random_uuid();
  v_offer_new_id   uuid := gen_random_uuid();
  v_offer_grade_id uuid := gen_random_uuid();
  v_col_active_id  uuid := gen_random_uuid();
  v_col_hidden_id  uuid := gen_random_uuid();
  v_pdp            jsonb;
  v_pdp_badge      text;
  v_card_badge     text;
  v_grid_count     integer;
  v_facet_total    integer;
  v_visible_co     integer;
BEGIN
  INSERT INTO public.brands (id, name, slug, is_active)
  VALUES (v_brand_id, 'Test Brand SQL', 'test-brand-sql-' || replace(v_brand_id::text, '-', ''), true);

  INSERT INTO public.categories (id, name, slug)
  VALUES (v_cat_id, 'Test Cat SQL', 'test-cat-sql-' || replace(v_cat_id::text, '-', ''));

  INSERT INTO public.products (id, name, slug, brand_id, is_active)
  VALUES (v_prod_id, 'Test Phone SQL', 'test-phone-sql-' || replace(v_prod_id::text, '-', ''), v_brand_id, true);

  INSERT INTO public.product_categories (product_id, category_id, is_primary)
  VALUES (v_prod_id, v_cat_id, true);

  INSERT INTO public.product_variants (id, product_id, storage, color, slug, is_active)
  VALUES (v_var_id, v_prod_id, '128GB', 'Black', 'test-var-sql-' || replace(v_var_id::text, '-', ''), true);

  -- Cheaper brand-new offer (representative when unfiltered) + pricier grade-b offer.
  INSERT INTO public.offers (id, sku, variant_id, condition, list_price, sale_price, quantity, offer_type, status)
  VALUES
    (v_offer_new_id,   'SKU-NEW-' || substr(v_offer_new_id::text, 1, 8),   v_var_id, 'brand new', 10000, 8000, 3, 'standard', 'active'),
    (v_offer_grade_id, 'SKU-GRB-' || substr(v_offer_grade_id::text, 1, 8), v_var_id, 'grade b',   12000, 9500, 2, 'standard', 'active');

  INSERT INTO public.collections (id, title, slug, type, placement, display_order, max_items, is_active, badge_kind, badge_text)
  VALUES
    (v_col_active_id, 'Active Test Sale', 'active-test-sale-' || substr(v_col_active_id::text, 1, 8), 'manual', 'homepage', 99, 12, true,  'sale', 'flash sale'),
    (v_col_hidden_id, 'Hidden Test Sale', 'hidden-test-sale-' || substr(v_col_hidden_id::text, 1, 8), 'manual', 'homepage', 98, 12, false, 'sale', 'hidden');

  INSERT INTO public.collection_offers (collection_id, offer_id, position)
  VALUES
    (v_col_active_id, v_offer_new_id, 1),
    (v_col_hidden_id, v_offer_new_id, 1);

  -- 3a. Filtering by grade b must surface the grade-b offer even though brand new is cheaper.
  SELECT count(*) INTO v_grid_count
  FROM public.get_filtered_products(
    p_filter_brands => ARRAY['test-brand-sql-' || replace(v_brand_id::text, '-', '')],
    p_conditions    => ARRAY['grade b']
  ) g
  WHERE g.offer_id = v_offer_grade_id;

  IF v_grid_count <> 1 THEN
    RAISE EXCEPTION 'expected grade-b offer to surface when filtering by grade b, got %', v_grid_count;
  END IF;

  SELECT (public.get_facet_counts(
    p_filter_brands => ARRAY['test-brand-sql-' || replace(v_brand_id::text, '-', '')],
    p_conditions    => ARRAY['grade b']
  )->>'total')::integer INTO v_facet_total;

  IF v_facet_total <> 1 THEN
    RAISE EXCEPTION 'expected facet total = 1 for grade-b filter, got %', v_facet_total;
  END IF;

  -- 3b. get_pdp_data discount_badge must match vw_offer_cards.badge_label.
  SELECT badge_label INTO v_card_badge
  FROM public.vw_offer_cards
  WHERE offer_id = v_offer_new_id;

  SELECT public.get_pdp_data('test-phone-sql-' || replace(v_prod_id::text, '-', '')) INTO v_pdp;
  SELECT o->>'discount_badge' INTO v_pdp_badge
  FROM jsonb_array_elements(v_pdp->'variants') v,
       jsonb_array_elements(v->'offers') o
  WHERE (o->>'offer_id')::uuid = v_offer_new_id;

  IF v_pdp_badge IS DISTINCT FROM v_card_badge THEN
    RAISE EXCEPTION 'get_pdp_data discount_badge (%) disagrees with vw_offer_cards.badge_label (%)',
      v_pdp_badge, v_card_badge;
  END IF;

  -- 3c. collection_offers RLS must hide inactive collection memberships from anon.
  PERFORM set_config('role', 'anon', true);
  SELECT count(*) INTO v_visible_co
  FROM public.collection_offers
  WHERE collection_id IN (v_col_active_id, v_col_hidden_id);
  PERFORM set_config('role', 'none', true);

  IF v_visible_co <> 1 THEN
    RAISE EXCEPTION 'expected anon to see only 1 active collection_offers row, saw %', v_visible_co;
  END IF;
END $$;

ROLLBACK;
