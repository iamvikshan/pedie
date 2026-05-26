-- SQL Migration: Catalog Filter Optimization RPC & Indexes

-- 1. Create lookup indexes on listings table
CREATE INDEX IF NOT EXISTS idx_listings_product_id ON public.listings USING btree (product_id);
CREATE INDEX IF NOT EXISTS idx_listings_status ON public.listings USING btree (status) WHERE (status = 'active'::listing_status);
CREATE INDEX IF NOT EXISTS idx_listings_effective_price ON public.listings USING btree (effective_price_kes);
CREATE INDEX IF NOT EXISTS idx_listings_filters ON public.listings USING btree (color_family, storage, condition);

-- 2. Define the unified RPC helper
CREATE OR REPLACE FUNCTION get_filtered_listings_json(
  p_category_slug text DEFAULT NULL,
  p_filter_categories text[] DEFAULT NULL,
  p_filter_brands text[] DEFAULT NULL,
  p_filter_conditions text[] DEFAULT NULL,
  p_filter_storages text[] DEFAULT NULL,
  p_filter_colors text[] DEFAULT NULL,
  p_price_min numeric DEFAULT NULL,
  p_price_max numeric DEFAULT NULL,
  p_sort text DEFAULT 'default',
  p_limit int DEFAULT 12,
  p_offset int DEFAULT 0
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY INVOKER
AS $$
DECLARE
  v_total_count bigint;
  v_listings_json jsonb;
BEGIN
  -- Input validation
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
      -- Category filter
      AND (
        p_category_slug IS NULL 
        OR p.id IN (SELECT product_id FROM product_categories WHERE category_id IN (SELECT id FROM target_categories))
      )
      -- Subcategory filter
      AND (
        p_filter_categories IS NULL 
        OR cardinality(p_filter_categories) = 0
        OR p.id IN (SELECT product_id FROM product_categories WHERE category_id IN (SELECT id FROM filter_categories))
      )
      -- Brand filter
      AND (
        p_filter_brands IS NULL
        OR cardinality(p_filter_brands) = 0
        OR b.slug = ANY(p_filter_brands)
      )
      -- Other filters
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
      AND (p_price_min IS NULL OR l.effective_price_kes >= p_price_min)
      AND (p_price_max IS NULL OR l.effective_price_kes <= p_price_max)
  ),
  counted AS (
    SELECT count(*) AS total_count FROM filtered_listings
  ),
  paginated AS (
    SELECT * FROM filtered_listings
    ORDER BY
      CASE WHEN p_sort = 'newest' THEN created_at END DESC,
      CASE WHEN p_sort = 'price-asc' THEN effective_price_kes END ASC,
      CASE WHEN p_sort = 'price-desc' THEN effective_price_kes END DESC,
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
        'ram', pg.ram,
        'battery_health', pg.battery_health,
        'cost_kes', pg.cost_kes,
        'local_price_kes', pg.local_price_kes,
        'price_kes', pg.price_kes,
        'sale_price_kes', pg.sale_price_kes,
        'effective_price_kes', pg.effective_price_kes,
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
$$;
