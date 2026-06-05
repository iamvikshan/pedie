-- Phase 4.1.4b -- Mobile Viewport & Dual-Impact UI

CREATE OR REPLACE FUNCTION public.get_user_lifetime_impact(user_uid uuid)
RETURNS TABLE (
  devices_refurbished integer,
  total_saved_kes numeric
)
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  -- Security check: Ensure user requests own data or is admin
  IF auth.uid() IS NULL OR (auth.uid() <> user_uid AND NOT public.is_admin()) THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  RETURN QUERY
  SELECT
    COALESCE(SUM(CASE WHEN COALESCE(oi.listing_snapshot->>'condition', '') != 'new' THEN oi.quantity ELSE 0 END)::integer, 0) AS devices_refurbished,
    COALESCE(SUM(oi.savings_kes), 0) AS total_saved_kes
  FROM public.orders o
  JOIN public.order_items oi ON o.id = oi.order_id
  WHERE o.user_id = user_uid
    AND o.status NOT IN ('cancelled', 'refunded');
END;
$$;

ALTER FUNCTION public.get_user_lifetime_impact(uuid) OWNER TO postgres;
REVOKE ALL ON FUNCTION public.get_user_lifetime_impact(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_user_lifetime_impact(uuid) TO authenticated;
