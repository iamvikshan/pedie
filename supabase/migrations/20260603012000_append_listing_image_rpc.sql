-- Create an RPC function to atomically append an image URL to a listing's images array.
CREATE OR REPLACE FUNCTION public.append_listing_image(
  p_sku text,
  p_url text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE public.listings
  SET images = array_append(COALESCE(images, '{}'::text[]), p_url)
  WHERE sku = p_sku;
END;
$$;
