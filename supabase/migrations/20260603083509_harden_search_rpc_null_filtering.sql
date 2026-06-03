-- Migration: Harden search_catalog RPC to filter out null or empty image paths
-- Created: 2026-06-03 08:35:09
-- Naming Convention: YYYYMMDDHHMMSS_description.sql

DROP FUNCTION IF EXISTS public.search_catalog(text, integer, integer);

CREATE OR REPLACE FUNCTION public.search_catalog(
  search_term text,
  p_limit integer DEFAULT 15,
  p_offset integer DEFAULT 0
)
RETURNS TABLE(
  entity_id uuid,
  entity_type text,
  title text,
  subtitle text,
  image_path text,
  total_count bigint
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_escaped_term text;
  v_is_admin boolean;
BEGIN
  v_escaped_term := public.escape_search_term(COALESCE(search_term, ''));
  
  v_is_admin := EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );

  RETURN QUERY
  SELECT 
    res.entity_id,
    res.entity_type,
    res.title,
    res.subtitle,
    res.image_path,
    COUNT(*) OVER()::bigint AS total_count
  FROM (
    SELECT
      id AS entity_id,
      'brand'::text AS entity_type,
      name AS title,
      slug AS subtitle,
      logo AS image_path,
      1 AS relevance
    FROM public.brands
    WHERE (is_active = true OR v_is_admin)
      AND logo IS NOT NULL AND logo <> ''
      AND (v_escaped_term = '' OR name ILIKE '%' || v_escaped_term || '%' ESCAPE '\'
       OR slug ILIKE '%' || v_escaped_term || '%' ESCAPE '\')
    UNION ALL
    SELECT
      id AS entity_id,
      'category'::text AS entity_type,
      name AS title,
      slug AS subtitle,
      image AS image_path,
      2 AS relevance
    FROM public.categories
    WHERE (is_active = true OR v_is_admin)
      AND image IS NOT NULL AND image <> ''
      AND (v_escaped_term = '' OR name ILIKE '%' || v_escaped_term || '%' ESCAPE '\'
       OR slug ILIKE '%' || v_escaped_term || '%' ESCAPE '\')
    UNION ALL
    SELECT
      id AS entity_id,
      'product'::text AS entity_type,
      name AS title,
      slug AS subtitle,
      image AS image_path,
      3 AS relevance
    FROM public.products
    WHERE (is_active = true OR v_is_admin)
      AND image IS NOT NULL AND image <> ''
      AND (v_escaped_term = ''
       OR (length(search_term) >= 2 AND fts @@ pg_catalog.plainto_tsquery('english', search_term))
       OR name ILIKE '%' || v_escaped_term || '%' ESCAPE '\'
       OR slug ILIKE '%' || v_escaped_term || '%' ESCAPE '\')
    UNION ALL
    SELECT
      id AS entity_id,
      'listing'::text AS entity_type,
      sku AS title,
      color_family AS subtitle,
      images[1] AS image_path,
      4 AS relevance
    FROM public.listings
    WHERE (status = 'active' OR v_is_admin)
      AND images IS NOT NULL
      AND array_length(images, 1) > 0
      AND images[1] IS NOT NULL AND images[1] <> ''
      AND (v_escaped_term = '' OR sku ILIKE '%' || v_escaped_term || '%' ESCAPE '\')
  ) res
  ORDER BY res.relevance ASC, res.title ASC
  LIMIT p_limit
  OFFSET p_offset;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.search_catalog(text, integer, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_catalog(text, integer, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_catalog(text, integer, integer) TO service_role;
