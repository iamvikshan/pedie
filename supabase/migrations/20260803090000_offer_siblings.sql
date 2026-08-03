-- One offer, every unit of its product that lands in the SAME BAG as it, each
-- one saying whether it is already the caller's.
--
-- The anchor is an OFFER. Everything the ranking needs — product, variant,
-- condition, offer_type — lives on the offer, so anchoring on a bag line made
-- the query answerable only from inside a bag, and a surface with no bag line
-- could not ask it at all.
--
-- SAME OFFER TYPE ONLY, and that is a business rule, not an optimisation.
-- In-stock units and preorders check out as separate bags: a preorder is an
-- import candidate Pedie does not hold yet, priced with a deposit and shipped
-- on arrival. Returning a preorder among an in-stock offer's siblings would put
-- an Add control in the in-stock bag that silently opens a second bag the
-- shopper never asked for. Affiliate and offsite offers are not bagable at all,
-- which their NULL `cta` already says.
--
-- The consequence, deliberately accepted: a surface that must show the WHOLE
-- product across bag types — a product page listing in-stock and preorder
-- together — cannot use this as-is. The fix when that surface exists is to
-- widen this to the full group and have `get_bag_siblings` filter to its own
-- bag type, keeping one query and one ranking. Splitting into two functions
-- would duplicate the ranking, and filtering client-side would ship the drawer
-- rows it must throw away.
--
-- Bag membership is RETURNED, not filtered. `order_item_id` is the caller's own
-- line for that offer, or NULL. Hiding owned units means a surface that wants to
-- show "2 of these are yours" has to reconstruct that from somewhere else, and
-- a second reconstruction of bag state is how a second bag gets built. One
-- query answers "what is on offer" and "what is mine" together.
--
-- No ownership exception: an offer is public catalogue data, so a visitor with
-- no bag gets the whole group with `order_item_id` NULL throughout. The only
-- caller-scoped part is that lookup, which is bound to the caller's own active
-- bag by user_id or session.
CREATE OR REPLACE FUNCTION public.get_offer_siblings(
    p_offer_id   uuid,
    p_session_id text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_offer_type  public.offer_type;
    v_product_id  uuid;
    v_variant_id  uuid;
    v_condition   public.condition_grade;
    v_bag_type    public.bag_type;
    v_result      jsonb;
BEGIN
    SELECT off.offer_type, pv.product_id, off.variant_id, off.condition
      INTO v_offer_type, v_product_id, v_variant_id, v_condition
    FROM public.offers off
    JOIN public.product_variants pv ON pv.id = off.variant_id
    WHERE off.id = p_offer_id;

    IF NOT FOUND THEN
        RAISE LOG 'get_offer_siblings: DENIED. Offer not found for offer=%', p_offer_id;
        RAISE EXCEPTION 'Offer not found';
    END IF;

    -- Which bag these units would land in. An offer type maps to exactly one
    -- bag type, and NULL for the two that are not bagable at all — nothing can
    -- be owned in a bag that does not exist, so their `order_item_id` is
    -- correctly NULL throughout.
    v_bag_type := CASE v_offer_type
        WHEN 'standard'::public.offer_type THEN 'standard'::public.bag_type
        WHEN 'preorder'::public.offer_type THEN 'preorder'::public.bag_type
        ELSE NULL
    END;

    SELECT jsonb_agg(
             ranked.sib
             ORDER BY ranked.sib_same_variant   DESC,
                      ranked.sib_same_condition DESC,
                      ranked.sib_cond_distance  ASC,
                      ranked.sib_price          ASC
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
                -- The caller's own line for this offer, so a surface showing
                -- an owned unit can remove it through the same action the bag
                -- uses.
                --
                -- Scoped to the caller's LIVE BAGS OF THIS TYPE rather than to
                -- one resolved bag id. A shopper may hold a standard bag and a
                -- preorder bag at once — that is the supported case, not an
                -- edge one — and picking a single bag without constraining its
                -- type returns an arbitrary one. Land on the wrong one and
                -- every unit comes back unannotated, which a caller
                -- partitioning on null reads as "available", offering the
                -- shopper units they already hold.
                'order_item_id', (
                    SELECT oi.id
                    FROM public.order_items oi
                    JOIN public.orders o2 ON o2.id = oi.order_id
                    WHERE oi.offer_id = off.id
                      AND v_bag_type IS NOT NULL
                      AND o2.bag_type = v_bag_type
                      AND o2.status IN (
                        'bag'::public.order_status,
                        'payment_due'::public.order_status
                      )
                      AND (
                        o2.user_id = auth.uid()
                        OR (p_session_id IS NOT NULL AND o2.sid = p_session_id)
                      )
                    LIMIT 1
                ),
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
          -- The bag-duality rule. See the header: crossing offer types here
          -- would put a second bag behind an Add button.
          AND off.offer_type = v_offer_type
          AND off.status = 'active'::public.offer_status
          -- A sold-out standard unit is not on offer. A preorder has no stock
          -- to run out of, so quantity does not gate it. A unit already in the
          -- caller's bag stays in the list whatever its quantity says, because
          -- they are holding it and the surface has to show that.
          AND (
            off.quantity > 0
            OR off.offer_type <> 'standard'::public.offer_type
            OR EXISTS (
                SELECT 1
                FROM public.order_items oi
                JOIN public.orders o3 ON o3.id = oi.order_id
                WHERE oi.offer_id = off.id
                  AND v_bag_type IS NOT NULL
                  AND o3.bag_type = v_bag_type
                  AND o3.status IN (
                    'bag'::public.order_status,
                    'payment_due'::public.order_status
                  )
                  AND (
                    o3.user_id = auth.uid()
                    OR (p_session_id IS NOT NULL AND o3.sid = p_session_id)
                  )
            )
          )
    ) ranked;

    RETURN COALESCE(v_result, '[]'::jsonb);
END;
$function$;

REVOKE ALL ON FUNCTION public.get_offer_siblings(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_offer_siblings(uuid, text) TO anon, authenticated;

DROP FUNCTION IF EXISTS public.get_bag_item_siblings(uuid, text);
