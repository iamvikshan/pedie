-- Create an RPC function to atomically rename an image URL in a listing's images array.
CREATE OR REPLACE FUNCTION public.rename_listing_image(
  p_sku text,
  p_old_url text,
  p_new_url text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.listings
  SET images = pg_catalog.array_replace(images, p_old_url, p_new_url)
  WHERE sku = p_sku;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.rename_listing_image(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rename_listing_image(text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.rename_listing_image(text, text, text) TO postgres;
