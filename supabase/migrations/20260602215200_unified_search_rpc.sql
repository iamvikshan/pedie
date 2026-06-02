-- Migration: Unified Search RPC for Media Manager Autocomplete
-- Created: 2026-06-02 21:52:00
-- Naming Convention: YYYYMMDDHHMMSS_description.sql

CREATE OR REPLACE FUNCTION public.escape_search_term(term text)
RETURNS text
LANGUAGE plpgsql
IMMUTABLE
AS $$
BEGIN
  RETURN replace(replace(replace(term, '\', '\\'), '%', '\%'), '_', '\_');
END;
$$;

CREATE OR REPLACE FUNCTION public.search_catalog(search_term text)
RETURNS TABLE(
  entity_id uuid,
  entity_type text,
  title text,
  subtitle text,
  image_path text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_escaped_term text;
  v_is_admin boolean;
BEGIN
  IF length(search_term) < 2 THEN
    RETURN;
  END IF;

  v_escaped_term := public.escape_search_term(search_term);
  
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
    res.image_path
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
      AND (name ILIKE '%' || v_escaped_term || '%' ESCAPE '\'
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
      AND (name ILIKE '%' || v_escaped_term || '%' ESCAPE '\'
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
      AND (fts @@ pg_catalog.plainto_tsquery('english', search_term)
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
      AND sku ILIKE '%' || v_escaped_term || '%' ESCAPE '\'
  ) res
  ORDER BY res.relevance ASC, res.title ASC
  LIMIT 15;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.search_catalog(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.search_catalog(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.search_catalog(text) TO service_role;
