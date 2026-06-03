-- Create a SQL migration to establish the path-centric global DAM database functions.

-- 1. get_deduplicated_media_assets RPC
CREATE OR REPLACE FUNCTION public.get_deduplicated_media_assets(
  p_search_term text DEFAULT '',
  p_limit integer DEFAULT 20,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  image_path text,
  entity_type text,
  consumers text[],
  consumer_count integer,
  total_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_escaped_term text;
BEGIN
  v_escaped_term := pg_catalog.replace(pg_catalog.replace(pg_catalog.replace(p_search_term, '\', '\\'), '%', '\%'), '_', '\_');

  RETURN QUERY
  WITH consumer_map AS (
    SELECT logo AS path, 'brand:' || name AS consumer FROM public.brands WHERE logo IS NOT NULL AND logo <> ''
    UNION ALL
    SELECT image AS path, 'category:' || name AS consumer FROM public.categories WHERE image IS NOT NULL AND image <> ''
    UNION ALL
    SELECT image AS path, 'product:' || name AS consumer FROM public.products WHERE image IS NOT NULL AND image <> ''
    UNION ALL
    SELECT pg_catalog.unnest(images) AS path, 'listing:' || sku AS consumer FROM public.listings WHERE images IS NOT NULL
  ),
  deduplicated_assets AS (
    SELECT 
      path AS image_path,
      pg_catalog.array_agg(consumer) AS consumers,
      pg_catalog.count(consumer)::integer AS consumer_count
    FROM consumer_map
    GROUP BY path
    HAVING p_search_term = '' 
        OR path ILIKE '%' || v_escaped_term || '%' 
        OR pg_catalog.bool_or(consumer ILIKE '%' || v_escaped_term || '%')
  ),
  counted_assets AS (
    SELECT 
      da.image_path,
      CASE 
        WHEN da.image_path LIKE 'http://%' OR da.image_path LIKE 'https://%' THEN 'external'
        WHEN pg_catalog.split_part(da.image_path, '/', 1) = 'brands' THEN 'brand'
        WHEN pg_catalog.split_part(da.image_path, '/', 1) = 'categories' THEN 'category'
        WHEN pg_catalog.split_part(da.image_path, '/', 1) = 'products' THEN 'product'
        WHEN pg_catalog.split_part(da.image_path, '/', 1) = 'listings' THEN 'listing'
        ELSE 'unknown'
      END AS entity_type,
      da.consumers,
      da.consumer_count,
      pg_catalog.count(*) OVER() AS total_count
    FROM deduplicated_assets da
  )
  SELECT 
    ca.image_path,
    ca.entity_type,
    ca.consumers,
    ca.consumer_count,
    ca.total_count
  FROM counted_assets ca
  ORDER BY ca.consumer_count DESC, ca.image_path ASC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_deduplicated_media_assets(text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_deduplicated_media_assets(text, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_deduplicated_media_assets(text, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.get_deduplicated_media_assets(text, integer, integer) TO postgres;


-- 2. global_rename_asset RPC
CREATE OR REPLACE FUNCTION public.global_rename_asset(
  p_old_path text,
  p_new_path text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Update Brands logo
  UPDATE public.brands
  SET logo = p_new_path
  WHERE logo = p_old_path;

  -- Update Categories image
  UPDATE public.categories
  SET image = p_new_path
  WHERE image = p_old_path;

  -- Update Products image
  UPDATE public.products
  SET image = p_new_path
  WHERE image = p_old_path;

  -- Update Listings images array
  UPDATE public.listings
  SET images = pg_catalog.array_replace(images, p_old_path, p_new_path)
  WHERE p_old_path = ANY(images);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.global_rename_asset(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.global_rename_asset(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.global_rename_asset(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.global_rename_asset(text, text) TO postgres;


-- 3. global_decouple_asset RPC
CREATE OR REPLACE FUNCTION public.global_decouple_asset(
  p_image_path text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  -- Decouple Brands logo
  UPDATE public.brands
  SET logo = NULL
  WHERE logo = p_image_path;

  -- Decouple Categories image
  UPDATE public.categories
  SET image = NULL
  WHERE image = p_image_path;

  -- Decouple Products image
  UPDATE public.products
  SET image = NULL
  WHERE image = p_image_path;

  -- Remove from Listings images array
  UPDATE public.listings
  SET images = pg_catalog.array_remove(images, p_image_path)
  WHERE p_image_path = ANY(images);
END;
$$;

REVOKE EXECUTE ON FUNCTION public.global_decouple_asset(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.global_decouple_asset(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.global_decouple_asset(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.global_decouple_asset(text) TO postgres;
