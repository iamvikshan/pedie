-- Bag item removal + sibling discovery RPCs.
--
-- Why: order_items has UNIQUE(order_id, offer_id) and every offer is a unique
-- physical unit, so "add another" can never bump quantity — it must add a
-- DIFFERENT sibling unit. And removeOrderItem/updateOrderItemQuantity used to
-- mutate order_items through the RLS-bound client, which silently no-ops for
-- GUEST bags (owned by sid, not user_id) — the "cannot remove from bag" curse.
--
-- These SECURITY DEFINER RPCs mirror add_offer_to_bag's ownership model
-- (user_id = auth.uid() OR sid = p_session_id, bag must be status='bag') so
-- guests can mutate their own bag, and push the sibling ranking into the DB
-- (Law 1: the UI renders the emitted list verbatim, no client-side selection).

-- ── Condition quality rank (best -> worst) ────────────────────────────────
-- Drives "nearest condition" ordering for sibling suggestions. Mirrors the
-- condition_grade enum order: new < premium < excellent < good < acceptable
-- < for_parts.
CREATE OR REPLACE FUNCTION public.condition_rank(p_condition public.condition_grade)
RETURNS integer
LANGUAGE sql
IMMUTABLE
PARALLEL SAFE
AS $function$
    SELECT CASE p_condition
        WHEN 'new'::public.condition_grade THEN 0
        WHEN 'premium'::public.condition_grade THEN 1
        WHEN 'excellent'::public.condition_grade THEN 2
        WHEN 'good'::public.condition_grade THEN 3
        WHEN 'acceptable'::public.condition_grade THEN 4
        WHEN 'for_parts'::public.condition_grade THEN 5
    END;
$function$;

-- ── remove_bag_item: guest-safe removal of one bag line ───────────────────
DROP FUNCTION IF EXISTS public.remove_bag_item(uuid, text);
CREATE OR REPLACE FUNCTION public.remove_bag_item(
    p_order_item_id uuid,
    p_session_id    text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_order_id uuid;
BEGIN
    -- Resolve parent order; enforce ownership (user OR guest session) and that
    -- the order is still an active bag. Lock the row to avoid checkout races.
    SELECT o.id
      INTO v_order_id
    FROM public.order_items oi
    JOIN public.orders o ON o.id = oi.order_id
    WHERE oi.id = p_order_item_id
      AND o.status = 'bag'::public.order_status
      AND (
        o.user_id = auth.uid()
        OR (p_session_id IS NOT NULL AND o.sid = p_session_id)
      )
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Bag item not found or access denied';
    END IF;

    DELETE FROM public.order_items WHERE id = p_order_item_id;

    RETURN jsonb_build_object('order_id', v_order_id, 'removed', true);
END;
$function$;
GRANT EXECUTE ON FUNCTION public.remove_bag_item(uuid, text) TO anon, authenticated, service_role;

-- ── get_bag_item_siblings: ranked alternate units for the anchor line ──────
-- Pool: same PRODUCT, same offer_type as the anchor (so a preorder anchor only
-- ever suggests preorder units — respects the two-bag model), sellable, not
-- already in this bag, excluding the anchor offer itself.
-- Rank (all DB-side): same variant first -> exact condition match -> nearest
-- condition by quality tier -> cheapest (price asc) as the final fallback.
-- Each element mirrors the get_pdp_data per-offer shape so the picker renders
-- it verbatim (image waterfall, DB-computed deposit, verbatim CTA descriptor).
DROP FUNCTION IF EXISTS public.get_bag_item_siblings(uuid, text);
CREATE OR REPLACE FUNCTION public.get_bag_item_siblings(
    p_order_item_id uuid,
    p_session_id    text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_order_id    uuid;
    v_offer_type  public.offer_type;
    v_product_id  uuid;
    v_variant_id  uuid;
    v_condition   public.condition_grade;
    v_result      jsonb;
BEGIN
    -- Resolve the anchor line and enforce ownership (active bag only).
    -- offer_type comes from the anchor OFFER; bag membership from its order.
    SELECT ord.id, off.offer_type, pv.product_id, off.variant_id, off.condition
      INTO v_order_id, v_offer_type, v_product_id, v_variant_id, v_condition
    FROM public.order_items oi
    JOIN public.orders ord ON ord.id = oi.order_id
    JOIN public.offers off ON off.id = oi.offer_id
    JOIN public.product_variants pv ON pv.id = off.variant_id
    WHERE oi.id = p_order_item_id
      AND ord.status = 'bag'::public.order_status
      AND (
        ord.user_id = auth.uid()
        OR (p_session_id IS NOT NULL AND ord.sid = p_session_id)
      );

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Bag item not found or access denied';
    END IF;

    SELECT jsonb_agg(
             ranked.sib
             ORDER BY ranked.sib_same_variant DESC,
                      ranked.sib_same_condition DESC,
                      ranked.sib_cond_distance ASC,
                      ranked.sib_price ASC
           )
      INTO v_result
    FROM (
        SELECT
            (off.variant_id = v_variant_id) AS sib_same_variant,
            (off.condition = v_condition)   AS sib_same_condition,
            abs(
                public.condition_rank(off.condition)
                - public.condition_rank(v_condition)
            ) AS sib_cond_distance,
            off.price AS sib_price,
            jsonb_build_object(
                'offer_id', off.id,
                'sku', off.sku,
                'condition', off.condition,
                'battery_health', off.battery_health,
                'list_price', off.list_price,
                'price', off.price,
                'msrp', off.msrp,
                'inventory_level', off.quantity,
                'images', public.offer_image_urls(off.images, pv.images, p.image),
                'metadata', off.metadata,
                'includes', off.includes,
                'offer_type', off.offer_type,
                'color', pv.color,
                'storage', pv.storage,
                'product_id', pv.id,
                'deposit', CASE
                    WHEN off.offer_type = 'preorder'::public.offer_type
                    THEN ROUND(off.price * public.get_deposit_rate(off.price), 2)
                    ELSE NULL
                END,
                'cta', CASE off.offer_type
                    WHEN 'standard'::public.offer_type THEN
                        jsonb_build_object('kind', 'add_to_bag', 'bag_type', 'standard', 'label', 'Add to Bag', 'url', NULL)
                    WHEN 'preorder'::public.offer_type THEN
                        jsonb_build_object('kind', 'add_to_bag', 'bag_type', 'preorder', 'label', 'Preorder', 'url', NULL)
                    ELSE NULL
                END
            ) AS sib
        FROM public.offers off
        JOIN public.product_variants pv ON pv.id = off.variant_id
        JOIN public.products p ON p.id = pv.product_id
        WHERE pv.product_id = v_product_id
          AND off.offer_type = v_offer_type
          AND off.status = 'active'::public.offer_status
          AND (off.quantity > 0 OR off.offer_type <> 'standard'::public.offer_type)
          AND off.id <> (SELECT offer_id FROM public.order_items WHERE id = p_order_item_id)
          AND NOT EXISTS (
              SELECT 1 FROM public.order_items oi2
              WHERE oi2.order_id = v_order_id AND oi2.offer_id = off.id
          )
    ) ranked;

    RETURN COALESCE(v_result, '[]'::jsonb);
END;
$function$;
GRANT EXECUTE ON FUNCTION public.get_bag_item_siblings(uuid, text) TO anon, authenticated, service_role;
