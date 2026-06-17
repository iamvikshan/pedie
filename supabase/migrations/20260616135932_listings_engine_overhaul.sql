-- ============================================================================
-- 1. Drop Dependent Views & Triggers to Avoid Lock Failures
-- ============================================================================
DROP VIEW IF EXISTS public.vw_admin_listings_grid;
DROP VIEW IF EXISTS public.vw_admin_products_grid;
DROP TRIGGER IF EXISTS trg_compute_listing_pricing ON public.listings;

-- ============================================================================
-- 2. Alter Listings Table Columns
-- ============================================================================
ALTER TABLE public.listings RENAME COLUMN cost_kes TO landed_cost;
ALTER TABLE public.listings RENAME COLUMN local_price_kes TO msrp;
ALTER TABLE public.listings RENAME COLUMN price_kes TO retail_price;
ALTER TABLE public.listings RENAME COLUMN sale_price_kes TO sale_price;
ALTER TABLE public.listings RENAME COLUMN effective_price_kes TO checkout_price;

ALTER TABLE public.listings DROP COLUMN IF EXISTS ram;
ALTER TABLE public.listings ADD COLUMN gross_margin_pct numeric DEFAULT 0;

-- ============================================================================
-- 3. Create the Pure Math Helper (Single Source of Truth)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.calculate_listing_financials(
  p_retail numeric,
  p_sale numeric,
  p_landed numeric,
  p_msrp numeric
)
RETURNS jsonb
LANGUAGE plpgsql
AS $function$
DECLARE
  v_retail numeric := p_retail;
  v_sale numeric := p_sale;
  v_checkout numeric;
  v_discount_pct integer := 0;
  v_save_w_pedie_pct integer := 0;
  v_gross_margin_pct numeric := 0;
  v_is_sale boolean := FALSE;
BEGIN
  -- 3.1 Automate .99 psychological pricing rounding
  IF v_retail IS NOT NULL THEN
      v_retail := ROUND(v_retail / 100.0) * 100 - 1;
  END IF;
  
  IF v_sale IS NOT NULL AND v_sale > 0 THEN
      v_sale := ROUND(v_sale / 100.0) * 100 - 1;
  END IF;

  -- 3.2 Compute checkout_price
  IF v_sale IS NOT NULL AND v_sale > 0 THEN
      v_checkout := v_sale;
      v_discount_pct := CASE 
                          WHEN v_retail > 0 THEN ROUND(((v_retail - v_sale)::numeric / v_retail) * 100)
                          ELSE 0 
                        END;
      v_is_sale := TRUE;
  ELSE
      v_checkout := v_retail;
      v_discount_pct := 0;
      v_is_sale := FALSE;
  END IF;

  -- 3.3 Compute Market Savings (MSRP vs checkout_price)
  IF p_msrp IS NOT NULL AND p_msrp > v_checkout THEN
      v_save_w_pedie_pct := CASE 
                              WHEN p_msrp > 0 THEN ROUND(((p_msrp - v_checkout)::numeric / p_msrp) * 100)
                              ELSE 0 
                            END;
  ELSE
      v_save_w_pedie_pct := 0;
  END IF;

  -- 3.4 Compute gross_margin_pct natively
  IF v_checkout IS NOT NULL AND v_checkout > 0 AND p_landed IS NOT NULL THEN
      v_gross_margin_pct := ((v_checkout - p_landed) / v_checkout) * 100;
  ELSE
      v_gross_margin_pct := 0;
  END IF;

  RETURN jsonb_build_object(
    'retail_price', v_retail,
    'sale_price', v_sale,
    'checkout_price', v_checkout,
    'discount_pct', v_discount_pct,
    'save_w_pedie_pct', v_save_w_pedie_pct,
    'gross_margin_pct', v_gross_margin_pct,
    'is_sale', v_is_sale
  );
END;
$function$;

-- ============================================================================
-- 4. Re-create compute_listing_pricing_fn trigger function using Math Helper
-- ============================================================================
CREATE OR REPLACE FUNCTION public.compute_listing_pricing_fn()
RETURNS trigger
LANGUAGE plpgsql
AS $function$
DECLARE
  v_calc jsonb;
BEGIN
  -- 4.1 Invoke the Single Source of Truth
  v_calc := public.calculate_listing_financials(
    NEW.retail_price,
    NEW.sale_price,
    NEW.landed_cost,
    NEW.msrp
  );

  -- 4.2 Assign Calculated Properties back to NEW
  NEW.retail_price := (v_calc->>'retail_price')::numeric;
  NEW.sale_price := (v_calc->>'sale_price')::numeric;
  NEW.checkout_price := (v_calc->>'checkout_price')::numeric;
  NEW.discount_pct := (v_calc->>'discount_pct')::integer;
  NEW.save_w_pedie_pct := (v_calc->>'save_w_pedie_pct')::integer;
  NEW.gross_margin_pct := (v_calc->>'gross_margin_pct')::numeric;
  NEW.is_sale := (v_calc->>'is_sale')::boolean;

  -- 4.3 Compute Featured Deal (Type A)
  IF NEW.featured_override IS NOT NULL THEN
      NEW.featured_deal := NEW.featured_override;
  ELSIF NEW.discount_pct >= 5 THEN
      NEW.featured_deal := TRUE;
  ELSE
      NEW.featured_deal := FALSE;
  END IF;

  RETURN NEW;
END;
$function$;

-- ============================================================================
-- 5. Re-bind the Trigger
-- ============================================================================
CREATE TRIGGER trg_compute_listing_pricing
BEFORE INSERT OR UPDATE ON public.listings
FOR EACH ROW EXECUTE FUNCTION public.compute_listing_pricing_fn();

-- ============================================================================
-- 6. Recreate preview_listing_pricing RPC Function (calling Math Helper)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.preview_listing_pricing(
  p_retail_price numeric DEFAULT NULL::numeric,
  p_sale_price numeric DEFAULT NULL::numeric,
  p_landed_cost numeric DEFAULT NULL::numeric,
  p_msrp numeric DEFAULT NULL::numeric
)
RETURNS jsonb
LANGUAGE plpgsql
AS $function$
BEGIN
  RETURN public.calculate_listing_financials(
    p_retail_price,
    p_sale_price,
    p_landed_cost,
    p_msrp
  );
END;
$function$;

-- ============================================================================
-- 7. Recreate Dependent Views using Standardized Financial Column Names
-- ============================================================================
CREATE OR REPLACE VIEW public.vw_admin_listings_grid AS
 SELECT l.id,
    l.sku,
    l.product_id,
    p.name AS product_name,
    p.slug AS product_slug,
    p.image AS product_image,
    b.id AS brand_id,
    b.name AS brand_name,
    b.slug AS brand_slug,
    c.id AS category_id,
    c.name AS category_name,
    c.slug AS category_slug,
    l.condition,
    l.color,
    l.color_family,
    l.color_hex,
    l.storage,
    l.battery_health,
    l.landed_cost,
    l.msrp,
    l.retail_price,
    l.sale_price,
    l.checkout_price,
    l.discount_pct,
    l.save_w_pedie_pct,
    l.is_sale,
    l.quantity,
    l.listing_type,
    l.status,
    l.featured_deal,
    l.featured_override,
    l.admin_notes,
    l.source,
    l.source_url,
    l.images,
    l.gross_margin_pct,
    l.created_at,
    l.updated_at
   FROM ((((listings l
     JOIN products p ON ((l.product_id = p.id)))
     LEFT JOIN brands b ON ((p.brand_id = b.id)))
     LEFT JOIN product_categories pc ON (((p.id = pc.product_id) AND (pc.is_primary = true))))
     LEFT JOIN categories c ON ((pc.category_id = c.id)));

CREATE OR REPLACE VIEW public.vw_admin_products_grid AS
 SELECT p.id,
    p.name,
    p.slug,
    p.image,
    p.is_active,
    p.average_rating,
    p.review_count,
    p.created_at,
    p.updated_at,
    b.id AS brand_id,
    b.name AS brand_name,
    b.slug AS brand_slug,
    c.id AS category_id,
    c.name AS category_name,
    c.slug AS category_slug,
    COALESCE(l.total_listings, (0)::bigint) AS total_listings,
    COALESCE(l.active_listings, (0)::bigint) AS active_listings,
    COALESCE(l.total_stock, (0)::bigint) AS total_stock,
    l.min_price,
    l.max_price
   FROM ((((products p
     LEFT JOIN brands b ON ((p.brand_id = b.id)))
     LEFT JOIN product_categories pc ON (((p.id = pc.product_id) AND (pc.is_primary = true))))
     LEFT JOIN categories c ON ((pc.category_id = c.id)))
     LEFT JOIN ( SELECT listings.product_id,
            count(listings.id) AS total_listings,
            count(listings.id) FILTER (WHERE (listings.status = 'active'::listing_status)) AS active_listings,
            sum(listings.quantity) FILTER (WHERE (listings.status = 'active'::listing_status)) AS total_stock,
            min(listings.checkout_price) FILTER (WHERE (listings.status = 'active'::listing_status)) AS min_price,
            max(listings.checkout_price) FILTER (WHERE (listings.status = 'active'::listing_status)) AS max_price
           FROM listings
          GROUP BY listings.product_id) l ON ((p.id = l.product_id)));

-- ============================================================================
-- 8. Recreate Dependent Storefront RPC Function (get_filtered_listings_json)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_filtered_listings_json(
  p_category_slug text DEFAULT NULL::text,
  p_filter_categories text[] DEFAULT NULL::text[],
  p_filter_brands text[] DEFAULT NULL::text[],
  p_filter_conditions text[] DEFAULT NULL::text[],
  p_filter_storages text[] DEFAULT NULL::text[],
  p_filter_colors text[] DEFAULT NULL::text[],
  p_price_min numeric DEFAULT NULL::numeric,
  p_price_max numeric DEFAULT NULL::numeric,
  p_sort text DEFAULT 'default'::text,
  p_limit integer DEFAULT 12,
  p_offset integer DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
AS $function$
DECLARE
  v_total_count bigint;
  v_listings_json jsonb;
BEGIN
  p_limit := coalesce(p_limit, 12);
  p_limit := LEAST(GREATEST(p_limit, 1), 100);
  p_offset := coalesce(p_offset, 0);
  p_offset := GREATEST(p_offset, 0);
  p_sort := coalesce(p_sort, 'default');
  IF p_sort NOT IN ('default', 'newest', 'price-asc', 'price-desc') THEN
    p_sort := 'default';
  END IF;

  WITH RECURSIVE 
  target_categories AS (
    SELECT id FROM categories WHERE slug = p_category_slug AND is_active = true
    UNION ALL
    SELECT c.id FROM categories c
    JOIN target_categories tc ON c.parent_id = tc.id
    WHERE c.is_active = true
  ),
  filter_categories AS (
    SELECT id FROM categories WHERE slug = ANY(p_filter_categories) AND is_active = true
    UNION ALL
    SELECT c.id FROM categories c
    JOIN filter_categories fc ON c.parent_id = fc.id
    WHERE c.is_active = true
  ),
  filtered_listings AS (
    SELECT 
      l.*,
      p.name AS p_name,
      p.slug AS p_slug,
      p.brand_id AS p_brand_id,
      p.description AS p_description,
      p.image AS p_image,
      p.specs AS p_specs,
      p.average_rating AS p_average_rating,
      p.review_count AS p_review_count,
      p.is_active AS p_is_active,
      b.name AS b_name,
      b.slug AS b_slug,
      b.logo AS b_logo,
      b.website AS b_website,
      b.is_active AS b_is_active,
      b.sort_order AS b_sort_order
    FROM listings l
    JOIN products p ON l.product_id = p.id
    JOIN brands b ON p.brand_id = b.id
    WHERE l.status = 'active'
      AND p.is_active = true
      AND b.is_active = true
      AND (
        p_category_slug IS NULL 
        OR p.id IN (SELECT product_id FROM product_categories WHERE category_id IN (SELECT id FROM target_categories))
      )
      AND (
        p_filter_categories IS NULL 
        OR cardinality(p_filter_categories) = 0
        OR p.id IN (SELECT product_id FROM product_categories WHERE category_id IN (SELECT id FROM filter_categories))
      )
      AND (
        p_filter_brands IS NULL
        OR cardinality(p_filter_brands) = 0
        OR b.slug = ANY(p_filter_brands)
      )
      AND (
        p_filter_conditions IS NULL
        OR cardinality(p_filter_conditions) = 0
        OR l.condition::text = ANY(p_filter_conditions)
      )
      AND (
        p_filter_storages IS NULL
        OR cardinality(p_filter_storages) = 0
        OR l.storage = ANY(p_filter_storages)
      )
      AND (
        p_filter_colors IS NULL
        OR cardinality(p_filter_colors) = 0
        OR l.color_family = ANY(p_filter_colors)
      )
      AND (p_price_min IS NULL OR l.checkout_price >= p_price_min)
      AND (p_price_max IS NULL OR l.checkout_price <= p_price_max)
  ),
  counted AS (
    SELECT count(*) AS total_count FROM filtered_listings
  ),
  paginated AS (
    SELECT * FROM filtered_listings
    ORDER BY
      CASE WHEN p_sort = 'newest' THEN created_at END DESC,
      CASE WHEN p_sort = 'price-asc' THEN checkout_price END ASC,
      CASE WHEN p_sort = 'price-desc' THEN checkout_price END DESC,
      id DESC
    LIMIT p_limit
    OFFSET p_offset
  )
  SELECT 
    (SELECT total_count FROM counted),
    coalesce(jsonb_agg(
      jsonb_build_object(
        'id', pg.id,
        'sku', pg.sku,
        'product_id', pg.product_id,
        'condition', pg.condition,
        'color', pg.color,
        'color_family', pg.color_family,
        'storage', pg.storage,
        'battery_health', pg.battery_health,
        'landed_cost', pg.landed_cost,
        'msrp', pg.msrp,
        'retail_price', pg.retail_price,
        'sale_price', pg.sale_price,
        'checkout_price', pg.checkout_price,
        'discount_pct', pg.discount_pct,
        'save_w_pedie_pct', pg.save_w_pedie_pct,
        'is_sale', pg.is_sale,
        'featured_deal', pg.featured_deal,
        'images', pg.images,
        'quantity', pg.quantity,
        'listing_type', pg.listing_type,
        'status', pg.status,
        'notes', pg.notes,
        'includes', pg.includes,
        'source', pg.source,
        'source_url', pg.source_url,
        'gross_margin_pct', pg.gross_margin_pct,
        'created_at', pg.created_at,
        'updated_at', pg.updated_at,
        'product', jsonb_build_object(
          'id', pg.product_id,
          'name', pg.p_name,
          'slug', pg.p_slug,
          'brand_id', pg.p_brand_id,
          'description', pg.p_description,
          'image', pg.p_image,
          'specs', pg.p_specs,
          'average_rating', pg.p_average_rating,
          'review_count', pg.p_review_count,
          'is_active', pg.p_is_active,
          'brand', jsonb_build_object(
            'id', pg.p_brand_id,
            'name', pg.b_name,
            'slug', pg.b_slug,
            'logo', pg.b_logo,
            'website', pg.b_website,
            'is_active', pg.b_is_active,
            'sort_order', pg.b_sort_order
          )
        )
      )
    ), '[]'::jsonb)
  INTO v_total_count, v_listings_json
  FROM paginated pg;

  RETURN jsonb_build_object(
    'listings', v_listings_json,
    'total', coalesce(v_total_count, 0)
  );
END;
$function$;

-- ============================================================================
-- 9. Recreate Dependent Transaction RPC Function (process_checkout_transaction)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.process_checkout_transaction(payload jsonb)
RETURNS uuid
LANGUAGE plpgsql
AS $function$
DECLARE
  v_user_id uuid;
  v_shipping_address jsonb;
  v_payment_method text;
  v_notes text;
  v_items jsonb;
  v_order_id uuid;
  v_subtotal numeric := 0;
  v_deposit_total numeric := 0;
  v_total numeric := 0;
  v_balance_due numeric := 0;
  v_shipping_fee numeric := 0;
  v_item record;
  v_listing record;
  v_item_subtotal numeric;
  v_item_deposit numeric;
  v_item_savings numeric;
  v_snapshot jsonb;
  v_temp_item record;
BEGIN
  v_user_id := (payload->>'user_id')::uuid;
  v_shipping_address := payload->'shipping_address';
  v_payment_method := payload->>'payment_method';
  v_notes := payload->>'notes';
  v_items := payload->'items';

  IF auth.uid() IS NULL OR auth.uid() <> v_user_id THEN
    RAISE EXCEPTION 'Unauthorized: user_id does not match authenticated user';
  END IF;

  IF v_items IS NULL OR jsonb_array_length(v_items) = 0 THEN
    RAISE EXCEPTION 'Cart items cannot be empty';
  END IF;

  CREATE TEMP TABLE temp_checkout_items (
    sku text,
    quantity int,
    checkout_price numeric,
    msrp numeric,
    listing_type text,
    product_name text,
    snapshot jsonb
  ) ON COMMIT DROP;

  FOR v_item IN 
    SELECT listing_sku, SUM(quantity)::int AS quantity
    FROM jsonb_to_recordset(v_items) AS x(listing_sku text, quantity int)
    GROUP BY listing_sku
  LOOP
    SELECT l.*, p.name AS product_name
    INTO v_listing
    FROM public.listings l
    JOIN public.products p ON l.product_id = p.id
    WHERE l.sku = v_item.listing_sku
    FOR UPDATE OF l;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Listing not found for SKU: %', v_item.listing_sku;
    END IF;

    IF v_listing.status <> 'active'::public.listing_status THEN
      RAISE EXCEPTION 'Listing is not active: %', v_item.listing_sku;
    END IF;

    IF v_listing.quantity < v_item.quantity THEN
      RAISE EXCEPTION 'Insufficient stock for SKU: %', v_item.listing_sku;
    END IF;

    v_item_subtotal := COALESCE(v_listing.checkout_price, 0) * v_item.quantity;
    v_subtotal := v_subtotal + v_item_subtotal;

    IF v_listing.listing_type = 'preorder' THEN
      v_item_deposit := public.calculate_deposit_kes(v_listing.checkout_price) * v_item.quantity;
      v_deposit_total := v_deposit_total + v_item_deposit;
    END IF;

    INSERT INTO temp_checkout_items (
      sku,
      quantity,
      checkout_price,
      msrp,
      listing_type,
      product_name,
      snapshot
    ) VALUES (
      v_item.listing_sku,
      v_item.quantity,
      v_listing.checkout_price,
      v_listing.msrp,
      v_listing.listing_type,
      v_listing.product_name,
      to_jsonb(v_listing)
    );
  END LOOP;

  v_shipping_fee := 0; 
  v_total := v_subtotal + v_shipping_fee;
  v_balance_due := v_total - v_deposit_total;

  INSERT INTO public.orders (
    user_id,
    subtotal_kes,
    total_kes,
    deposit_amount_kes,
    balance_due_kes,
    shipping_fee_kes,
    shipping_address,
    payment_method,
    notes,
    status
  ) VALUES (
    v_user_id,
    v_subtotal,
    v_total,
    v_deposit_total,
    v_balance_due,
    v_shipping_fee,
    v_shipping_address,
    v_payment_method::public.payment_method,
    v_notes,
    'pending'
  ) RETURNING id INTO v_order_id;

  FOR v_temp_item IN SELECT * FROM temp_checkout_items LOOP
    v_item_subtotal := COALESCE(v_temp_item.checkout_price, 0);
    v_item_deposit := CASE WHEN v_temp_item.listing_type = 'preorder' THEN public.calculate_deposit_kes(v_temp_item.checkout_price) ELSE 0 END;
    v_item_savings := GREATEST(COALESCE(v_temp_item.msrp, 0) - COALESCE(v_temp_item.checkout_price, 0), 0) * v_temp_item.quantity;

    INSERT INTO public.order_items (
      order_id,
      listing_sku,
      product_name,
      quantity,
      unit_price_kes,
      deposit_kes,
      listing_snapshot,
      savings_kes
    ) VALUES (
      v_order_id,
      v_temp_item.sku,
      v_temp_item.product_name,
      v_temp_item.quantity,
      v_item_subtotal,
      v_item_deposit,
      v_temp_item.snapshot,
      v_item_savings
    );

    UPDATE public.listings
    SET quantity = quantity - v_temp_item.quantity,
        status = CASE 
          WHEN (quantity - v_temp_item.quantity) <= 0 THEN 'sold'::public.listing_status 
          ELSE status 
        END
    WHERE sku = v_temp_item.sku;
  END LOOP;

  RETURN v_order_id;
END;
$function$;
