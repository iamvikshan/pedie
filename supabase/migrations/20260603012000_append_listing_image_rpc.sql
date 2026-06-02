-- Create an RPC function to atomically append an image URL to a listing's images array.
CREATE OR REPLACE FUNCTION public.append_listing_image(
  p_sku text,
  p_url text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  UPDATE public.listings
  SET images = pg_catalog.array_append(COALESCE(images, '{}'::pg_catalog.text[]), p_url)
  WHERE sku = p_sku;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.append_listing_image(text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.append_listing_image(text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.append_listing_image(text, text) TO postgres;
