-- Create an RPC function to retrieve all active media paths from catalog tables.
CREATE OR REPLACE FUNCTION public.get_active_media_paths()
RETURNS TABLE(image_path text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  RETURN QUERY
  SELECT DISTINCT val AS image_path FROM (
    SELECT logo AS val FROM public.brands WHERE logo IS NOT NULL AND logo <> ''
    UNION ALL
    SELECT image AS val FROM public.categories WHERE image IS NOT NULL AND image <> ''
    UNION ALL
    SELECT image AS val FROM public.products WHERE image IS NOT NULL AND image <> ''
    UNION ALL
    SELECT unnest(images) AS val FROM public.listings WHERE images IS NOT NULL
  ) sub WHERE val IS NOT NULL AND val <> '';
END;
$$;

REVOKE EXECUTE ON FUNCTION public.get_active_media_paths() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_active_media_paths() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_active_media_paths() TO service_role;
GRANT EXECUTE ON FUNCTION public.get_active_media_paths() TO postgres;
