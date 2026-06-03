-- Create an RPC function to safely decouple an image path from its database association.
CREATE OR REPLACE FUNCTION public.decouple_entity_image(
  p_entity_type text,
  p_identifier text,
  p_image_path text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  IF p_entity_type = 'product' THEN
    UPDATE public.products
    SET image = NULL
    WHERE slug = p_identifier AND image = p_image_path;
  ELSIF p_entity_type = 'category' THEN
    UPDATE public.categories
    SET image = NULL
    WHERE slug = p_identifier AND image = p_image_path;
  ELSIF p_entity_type = 'brand' THEN
    UPDATE public.brands
    SET logo = NULL
    WHERE slug = p_identifier AND logo = p_image_path;
  ELSIF p_entity_type = 'listing' THEN
    UPDATE public.listings
    SET images = pg_catalog.array_remove(images, p_image_path)
    WHERE sku = p_identifier;
  ELSE
    RAISE EXCEPTION 'Unsupported entity type: %', p_entity_type;
  END IF;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.decouple_entity_image(text, text, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.decouple_entity_image(text, text, text) TO service_role;
GRANT EXECUTE ON FUNCTION public.decouple_entity_image(text, text, text) TO postgres;
