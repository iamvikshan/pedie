-- Every sibling group a bag needs, in one round trip.
--
-- `get_offer_siblings` answers for ONE offer, which is right for a product page
-- but wrong for a drawer: a bag holding N distinct products asked it N times on
-- open. The set of groups a bag needs is a property of the bag, so the bag is
-- what should be asked.
--
-- Keyed by product_id because that is how the drawer groups its lines, so the
-- caller indexes straight in with no reshaping. Each group carries the same
-- per-unit shape `get_offer_siblings` emits, `order_item_id` included, so both
-- surfaces read one format and nothing has to know which query produced it.
--
-- The anchor per product is the bag's own first line for it, matching what the
-- drawer already treats as the anchor.
CREATE OR REPLACE FUNCTION public.get_bag_siblings(
    p_order_id   uuid,
    p_session_id text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_result jsonb;
BEGIN
    -- Ownership is enforced once, here, on the bag itself. Everything below is
    -- catalogue data for products this shopper is already holding.
    IF NOT EXISTS (
        SELECT 1 FROM public.orders ord
        WHERE ord.id = p_order_id
          -- `payment_due` is a live bag awaiting payment, not a finished
          -- order, and the drawer loads both. Accepting only 'bag' here would
          -- raise for every order at that stage and take the whole bag down
          -- with it.
          AND ord.status IN (
            'bag'::public.order_status,
            'payment_due'::public.order_status
          )
          AND (
            ord.user_id = auth.uid()
            OR (p_session_id IS NOT NULL AND ord.sid = p_session_id)
          )
    ) THEN
        RAISE LOG 'get_bag_siblings: DENIED. Bag not found or access denied for order=%, uid=%, sid_hash=%',
            p_order_id, auth.uid(), md5(coalesce(p_session_id, ''));
        RAISE EXCEPTION 'Bag not found or access denied';
    END IF;

    SELECT jsonb_object_agg(anchors.product_id::text, anchors.group_units)
      INTO v_result
    FROM (
        SELECT
            pv.product_id,
            public.get_offer_siblings(
                (array_agg(oi.offer_id ORDER BY oi.created_at, oi.id))[1],
                p_session_id
            ) AS group_units
        FROM public.order_items oi
        JOIN public.offers off ON off.id = oi.offer_id
        JOIN public.product_variants pv ON pv.id = off.variant_id
        WHERE oi.order_id = p_order_id
        GROUP BY pv.product_id
    ) anchors;

    RETURN COALESCE(v_result, '{}'::jsonb);
END;
$function$;

REVOKE ALL ON FUNCTION public.get_bag_siblings(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_bag_siblings(uuid, text) TO anon, authenticated;
