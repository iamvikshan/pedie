-- The sibling group, CAPPED, with a pointer to where the rest live.
--
-- The bag drawer painted one carousel item per unit with no limit, so a product
-- with twenty units cost twenty pages inside a panel that is already the
-- narrowest surface in the store. Past a handful the bag stops being a bag and
-- starts being a product page — badly, and in a column half the width.
--
-- So the bag shows a handful and hands the rest to the page that exists for
-- exactly this. The shopper who wants to compare ten units wants the PDP; the
-- bag's job is to say "you own this" and "you could also take that", and then
-- get out of the way.
--
-- OWNED UNITS ARE NEVER CUT. The cap applies to the available tail only. A
-- shopper holding six of something must see six, because hiding one would hide
-- money they are about to pay. If the owned units alone reach the cap, the
-- group is all owned plus the pointer, and nothing available is shown.
--
-- WHERE `more` POINTS: the cheapest available unit the caller does NOT already
-- hold, and specifically the first one the cap left out. They asked for more,
-- so the destination must be something they have not seen, on a page whose CTA
-- reads Add rather than Remove. It is NULL when nothing was left out, so a
-- caller can render the pointer on its presence alone.
--
-- IT IS AN IDENTITY, NOT A URL. `product_slug` and `sku`, because the three
-- clients route differently: the storefront has a path, the Flutter app has a
-- route, the WhatsApp flow sends a link. Emitting `/products/...` here would
-- bake one client's routing into the catalogue.
--
-- The shape changes from a bare array to an object. `get_bag_siblings` is the
-- only caller, and it is updated in the same migration.
CREATE OR REPLACE FUNCTION public.get_offer_siblings(
    p_offer_id   uuid,
    p_session_id text DEFAULT NULL::text,
    p_limit      integer DEFAULT 5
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
    v_units       jsonb;
    v_remaining   integer;
    v_more        jsonb;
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

    WITH candidate AS (
        SELECT
            off.id          AS offer_id,
            off.sku         AS sku,
            p.slug          AS product_slug,
            off.price       AS price,
            (off.variant_id = v_variant_id) AS same_variant,
            (off.condition = v_condition)   AS same_condition,
            abs(
                public.condition_rank(off.condition)
                - public.condition_rank(v_condition)
            ) AS cond_distance,
            -- The caller's own line for this offer, so a surface showing an
            -- owned unit can remove it through the same action the bag uses.
            --
            -- Scoped to the caller's LIVE BAGS OF THIS TYPE rather than to one
            -- resolved bag id. A shopper may hold a standard bag and a preorder
            -- bag at once — the supported case, not an edge one — and picking a
            -- single bag without constraining its type returns an arbitrary
            -- one. Land on the wrong one and every unit comes back
            -- unannotated, which a caller partitioning on null reads as
            -- "available", offering units the shopper already holds.
            (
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
            ) AS order_item_id,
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
          -- The bag-duality rule. Crossing offer types here would put a second
          -- bag behind an Add button.
          AND off.offer_type = v_offer_type
          AND off.status = 'active'::public.offer_status
          -- A sold-out standard unit is not on offer. A preorder has no stock
          -- to run out of. A unit already in the caller's bag stays whatever
          -- its quantity says, because they are holding it.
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
    ),
    ranked AS (
        SELECT
            c.offer_id, c.sku, c.product_slug, c.price, c.order_item_id,
            -- Merged in here rather than built inline above, because the
            -- lookup is also needed as a COLUMN to partition on and a select
            -- list cannot reference its own alias. Running the subquery twice
            -- to avoid the merge would be the same read done twice.
            c.sib || jsonb_build_object('order_item_id', c.order_item_id) AS sib,
            (c.order_item_id IS NOT NULL) AS owned,
            row_number() OVER (
                ORDER BY c.same_variant   DESC,
                         c.same_condition DESC,
                         c.cond_distance  ASC,
                         c.price          ASC
            ) AS rank
        FROM candidate c
    ),
    counted AS (
        SELECT
            r.*,
            -- Position within its own side of the owned/available split, so the
            -- cap can spend its budget on the available tail without ever
            -- reaching the owned units.
            row_number() OVER (PARTITION BY r.owned ORDER BY r.rank) AS rank_in_side,
            count(*) FILTER (WHERE r.owned) OVER () AS owned_total
        FROM ranked r
    ),
    marked AS (
        SELECT
            c.*,
            (
                c.owned
                OR c.rank_in_side <= GREATEST(COALESCE(p_limit, 5) - c.owned_total, 0)
            ) AS kept
        FROM counted c
    )
    SELECT
        COALESCE(
            jsonb_agg(m.sib ORDER BY m.rank) FILTER (WHERE m.kept),
            '[]'::jsonb
        ),
        COALESCE(count(*) FILTER (WHERE NOT m.kept), 0),
        -- The first unit the cap left out: what they have NOT seen.
        (
            SELECT jsonb_build_object(
                     'product_slug', dropped.product_slug,
                     'sku', dropped.sku
                   )
            FROM marked dropped
            WHERE NOT dropped.kept
            ORDER BY dropped.rank
            LIMIT 1
        )
      INTO v_units, v_remaining, v_more
    FROM marked m;

    RETURN jsonb_build_object(
        'units', COALESCE(v_units, '[]'::jsonb),
        'remaining', COALESCE(v_remaining, 0),
        'more', v_more
    );
END;
$function$;

REVOKE ALL ON FUNCTION public.get_offer_siblings(uuid, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_offer_siblings(uuid, text, integer) TO anon, authenticated;

-- The two-argument form is gone: leaving it behind would keep a second, older
-- answer to the same question reachable, and a caller that found it would get
-- the uncapped array the drawer could not render.
DROP FUNCTION IF EXISTS public.get_offer_siblings(uuid, text);

-- Forwards the cap, so the whole bag is capped by one setting rather than each
-- group deciding for itself.
CREATE OR REPLACE FUNCTION public.get_bag_siblings(
    p_order_id   uuid,
    p_session_id text DEFAULT NULL::text,
    p_limit      integer DEFAULT 5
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
          -- raise for every order at that stage and take the whole bag down.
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
                p_session_id,
                p_limit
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

REVOKE ALL ON FUNCTION public.get_bag_siblings(uuid, text, integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_bag_siblings(uuid, text, integer) TO anon, authenticated;

DROP FUNCTION IF EXISTS public.get_bag_siblings(uuid, text);
