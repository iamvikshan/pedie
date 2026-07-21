-- 20260721080000_offer_acquisition_and_payment_model.sql
-- Batch 3a: offer acquisition + payment model (design doc: Offer Acquisition
-- & Payment Model). The DB resolves every offer to one CTA descriptor and
-- computes every money amount. The UI renders, never calculates.
--
-- Parts:
--  1. store_config KV (deposit rates + whatsapp number; no _kes affix)
--  2. url_encode + get_deposit_rate + whatsapp_offer_url helpers
--  3. offer_type enum: drop consignment, add affiliate + offsite
--  4. offers.source_url nullable (NULL = no external route)
--  5. bag_type enum + orders.bag_type + per-type unique bag indexes
--  6. orders.deposit_amount -> amount_due_now
--  7. vw_bag_totals: amount_due_now + balance_due, per bag type
--  8. get_or_create_bag(bag_type) + add_to_bag (reject cross-type / external)
--  9. get_pdp_data: per-offer CTA descriptor; source/source_url gated to affiliate
-- 10. vw_storefront_bag_items: stop leaking source_url; checkout_bag freezes amount_due_now
-- 11. merge_guest_order: per-bag-type merge

-- ============================================================================
-- Clean any artifacts from the superseded first 3a attempt (ephemeral only;
-- no-op on prod which never saw them).
-- ============================================================================
DROP VIEW IF EXISTS public.vw_bag_totals;
DROP FUNCTION IF EXISTS public.get_deposit_rate(numeric);
DROP TABLE IF EXISTS public.store_config CASCADE;

-- ============================================================================
-- 1. store_config — admin-editable business constants (generic text KV)
-- ============================================================================
CREATE TABLE public.store_config (
    key text PRIMARY KEY,
    value text NOT NULL,
    description text,
    updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.store_config ENABLE ROW LEVEL SECURITY;
CREATE POLICY store_config_read ON public.store_config FOR SELECT USING (true);
CREATE POLICY store_config_admin_write ON public.store_config FOR ALL USING (public.is_admin());
GRANT SELECT ON public.store_config TO authenticated, anon;
GRANT ALL ON public.store_config TO service_role;

INSERT INTO public.store_config (key, value, description) VALUES
    ('deposit_threshold', '70000', 'Price in KES at/above which the higher preorder deposit rate applies'),
    ('deposit_rate_low', '0.05', 'Preorder deposit rate below the threshold (5%)'),
    ('deposit_rate_high', '0.10', 'Preorder deposit rate at/above the threshold (10%)'),
    ('whatsapp_number', '254799020421', 'Pedie WhatsApp number (wa.me format: no + or leading zero)');

-- ============================================================================
-- 2. Helpers
-- ============================================================================

-- url_encode: RFC-3986 percent-encoding, byte-correct for UTF-8.
CREATE OR REPLACE FUNCTION public.url_encode(p_input text)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $function$
    SELECT COALESCE(string_agg(
        CASE
            WHEN b BETWEEN 48 AND 57 THEN chr(b)   -- 0-9
            WHEN b BETWEEN 65 AND 90 THEN chr(b)   -- A-Z
            WHEN b BETWEEN 97 AND 122 THEN chr(b)  -- a-z
            WHEN b IN (45, 46, 95, 126) THEN chr(b) -- - . _ ~
            ELSE '%' || upper(lpad(to_hex(b), 2, '0'))
        END, ''), '')
    FROM (
        SELECT get_byte(bytes, i) AS b
        FROM (SELECT convert_to(COALESCE(p_input, ''), 'UTF8') AS bytes) s,
             generate_series(0, length(convert_to(COALESCE(p_input, ''), 'UTF8')) - 1) AS i
    ) t;
$function$;
GRANT EXECUTE ON FUNCTION public.url_encode(text) TO anon, authenticated, service_role;

-- get_deposit_rate: tiered preorder deposit rate, read from store_config.
CREATE OR REPLACE FUNCTION public.get_deposit_rate(p_price numeric)
RETURNS numeric
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO 'public'
AS $function$
    SELECT CASE
        WHEN p_price >= (SELECT value::numeric FROM public.store_config WHERE key = 'deposit_threshold')
        THEN (SELECT value::numeric FROM public.store_config WHERE key = 'deposit_rate_high')
        ELSE (SELECT value::numeric FROM public.store_config WHERE key = 'deposit_rate_low')
    END;
$function$;
GRANT EXECUTE ON FUNCTION public.get_deposit_rate(numeric) TO anon, authenticated, service_role;

-- whatsapp_offer_url: DB-assembled wa.me deep link for offsite/fallback offers.
-- The message carries the canonical PDP URL so WhatsApp unfurls its OpenGraph.
CREATE OR REPLACE FUNCTION public.whatsapp_offer_url(
    p_product_name text,
    p_variant text,
    p_sku text,
    p_slug text
)
RETURNS text
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path TO 'public'
AS $function$
    SELECT 'https://wa.me/'
        || (SELECT value FROM public.store_config WHERE key = 'whatsapp_number')
        || '?text='
        || public.url_encode(
            'Hi Pedie, I''m interested in ' || p_product_name
            || COALESCE(' — ' || NULLIF(p_variant, ''), '')
            || COALESCE(' (' || NULLIF(p_sku, '') || ')', '')
            || '. https://pedie.tech/products/' || p_slug
        );
$function$;
GRANT EXECUTE ON FUNCTION public.whatsapp_offer_url(text, text, text, text) TO anon, authenticated, service_role;

-- ============================================================================
-- 3. offer_type enum: drop consignment, add affiliate + offsite
--    (0 consignment rows exist; dependent views recreated below)
-- ============================================================================
DROP VIEW IF EXISTS public.vw_bag_totals;
DROP VIEW IF EXISTS public.vw_storefront_bag_items;

ALTER TABLE public.offers ALTER COLUMN offer_type DROP DEFAULT;
ALTER TYPE public.offer_type RENAME TO offer_type_old;
CREATE TYPE public.offer_type AS ENUM ('standard', 'preorder', 'affiliate', 'offsite');
ALTER TABLE public.offers
    ALTER COLUMN offer_type TYPE public.offer_type
    USING offer_type::text::public.offer_type;
ALTER TABLE public.offers ALTER COLUMN offer_type SET DEFAULT 'standard'::public.offer_type;
DROP TYPE public.offer_type_old;

-- ============================================================================
-- 4. offers.source_url nullable (NULL = no external route -> WhatsApp)
-- ============================================================================
ALTER TABLE public.offers ALTER COLUMN source_url DROP NOT NULL;

-- ============================================================================
-- 5. bag_type enum + orders.bag_type + per-type unique bag indexes
-- ============================================================================
CREATE TYPE public.bag_type AS ENUM ('standard', 'preorder');
ALTER TABLE public.orders
    ADD COLUMN bag_type public.bag_type NOT NULL DEFAULT 'standard'::public.bag_type;

DROP INDEX IF EXISTS public.idx_orders_one_active_per_user;
DROP INDEX IF EXISTS public.idx_orders_one_active_per_sid;
CREATE UNIQUE INDEX idx_orders_one_active_per_user
    ON public.orders (user_id, bag_type) WHERE status = 'bag'::public.order_status;
CREATE UNIQUE INDEX idx_orders_one_active_per_sid
    ON public.orders (sid, bag_type) WHERE status = 'bag'::public.order_status AND sid IS NOT NULL;

-- ============================================================================
-- 6. Rename orders.deposit_amount -> amount_due_now; add frozen balance_due
--    (both frozen at checkout so receipts read them with zero client math)
-- ============================================================================
ALTER TABLE public.orders RENAME COLUMN deposit_amount TO amount_due_now;
ALTER TABLE public.orders ADD COLUMN balance_due numeric NOT NULL DEFAULT 0;

-- ============================================================================
-- 7. vw_bag_totals — amount_due_now + balance_due, per bag type
-- ============================================================================
CREATE VIEW public.vw_bag_totals
WITH (security_invoker = true) AS
WITH lines AS (
    SELECT
        o.id AS order_id,
        o.user_id,
        o.sid,
        o.discount_id,
        o.bag_type,
        oi.quantity,
        off.price,
        (oi.quantity::numeric * off.price) AS line_subtotal,
        ROUND(oi.quantity::numeric * off.price * public.get_deposit_rate(off.price), 2) AS line_deposit
    FROM public.orders o
    LEFT JOIN public.order_items oi ON o.id = oi.order_id
    LEFT JOIN public.offers off ON oi.offer_id = off.id
    WHERE o.status = ANY (ARRAY['bag'::public.order_status, 'payment_due'::public.order_status])
),
agg AS (
    SELECT
        lines.order_id,
        lines.user_id,
        lines.sid,
        lines.discount_id,
        lines.bag_type,
        COALESCE(SUM(lines.line_subtotal), 0) AS subtotal,
        COALESCE(SUM(lines.line_deposit), 0) AS deposit_sum
    FROM lines
    GROUP BY lines.order_id, lines.user_id, lines.sid, lines.discount_id, lines.bag_type
)
SELECT
    agg.order_id,
    agg.user_id,
    agg.sid,
    agg.bag_type,
    agg.subtotal,
    0::numeric AS shipping_cost,
    COALESCE(LEAST(
        CASE
            WHEN d.discount_type = 'percentage' THEN (agg.subtotal * d.discount_value) / 100.0
            WHEN d.discount_type = 'fixed' THEN d.discount_value
            ELSE 0
        END, agg.subtotal), 0) AS discount_total,
    -- amount_due_now: preorder bag pays deposits, standard bag pays the net total
    CASE
        WHEN agg.bag_type = 'preorder'::public.bag_type THEN agg.deposit_sum
        ELSE GREATEST(0, agg.subtotal - COALESCE(LEAST(
            CASE
                WHEN d.discount_type = 'percentage' THEN (agg.subtotal * d.discount_value) / 100.0
                WHEN d.discount_type = 'fixed' THEN d.discount_value
                ELSE 0
            END, agg.subtotal), 0))
    END AS amount_due_now,
    -- balance_due: remainder owed later (preorder only)
    CASE
        WHEN agg.bag_type = 'preorder'::public.bag_type THEN GREATEST(0, agg.subtotal - COALESCE(LEAST(
            CASE
                WHEN d.discount_type = 'percentage' THEN (agg.subtotal * d.discount_value) / 100.0
                WHEN d.discount_type = 'fixed' THEN d.discount_value
                ELSE 0
            END, agg.subtotal), 0) - agg.deposit_sum)
        ELSE 0
    END AS balance_due
FROM agg
LEFT JOIN public.discounts d ON agg.discount_id = d.id;
GRANT SELECT ON public.vw_bag_totals TO authenticated, anon;

-- ============================================================================
-- 8. get_or_create_bag(bag_type) + add_to_bag (reject cross-type / external)
-- ============================================================================
-- Drop the old 2-arg version so the new 3-arg (bag_type) signature is unambiguous.
DROP FUNCTION IF EXISTS public.get_or_create_bag(uuid, text);
CREATE OR REPLACE FUNCTION public.get_or_create_bag(
    p_user_id uuid DEFAULT NULL::uuid,
    p_session_id text DEFAULT NULL::text,
    p_bag_type public.bag_type DEFAULT 'standard'::public.bag_type
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_order_id uuid;
    v_order_status public.order_status;
BEGIN
    RAISE LOG 'get_or_create_bag: user=%, sid_hash=%, bag_type=%', p_user_id, md5(coalesce(p_session_id, '')), p_bag_type;

    IF p_user_id IS NULL AND p_session_id IS NULL THEN
        RAISE EXCEPTION 'Either p_user_id or p_session_id must be provided';
    END IF;

    IF p_user_id IS NOT NULL AND p_user_id IS DISTINCT FROM auth.uid() THEN
        RAISE EXCEPTION 'Unauthorized order access';
    END IF;

    -- PRIORITY 1: payment_due order of this bag type (stock held, awaiting payment)
    IF p_user_id IS NOT NULL THEN
        SELECT id, status INTO v_order_id, v_order_status
        FROM public.orders
        WHERE user_id = p_user_id AND bag_type = p_bag_type
          AND status = 'payment_due'::public.order_status
        ORDER BY created_at DESC LIMIT 1;
    ELSE
        SELECT id, status INTO v_order_id, v_order_status
        FROM public.orders
        WHERE sid = p_session_id AND bag_type = p_bag_type
          AND status = 'payment_due'::public.order_status
        ORDER BY created_at DESC LIMIT 1;
    END IF;

    IF v_order_id IS NOT NULL THEN
        RETURN jsonb_build_object('order_id', v_order_id, 'status', v_order_status::text, 'is_new', false);
    END IF;

    -- PRIORITY 2: existing bag of this type
    IF p_user_id IS NOT NULL THEN
        SELECT id, status INTO v_order_id, v_order_status
        FROM public.orders
        WHERE user_id = p_user_id AND bag_type = p_bag_type
          AND status = 'bag'::public.order_status
        LIMIT 1;
    ELSE
        SELECT id, status INTO v_order_id, v_order_status
        FROM public.orders
        WHERE sid = p_session_id AND bag_type = p_bag_type
          AND status = 'bag'::public.order_status
        LIMIT 1;
    END IF;

    IF v_order_id IS NOT NULL THEN
        RETURN jsonb_build_object('order_id', v_order_id, 'status', v_order_status::text, 'is_new', false);
    END IF;

    -- PRIORITY 3: create a new bag of this type
    IF p_user_id IS NOT NULL THEN
        BEGIN
            INSERT INTO public.orders (user_id, status, bag_type)
            VALUES (p_user_id, 'bag'::public.order_status, p_bag_type)
            RETURNING id INTO v_order_id;
        EXCEPTION WHEN unique_violation THEN
            SELECT id INTO v_order_id FROM public.orders
            WHERE user_id = p_user_id AND bag_type = p_bag_type AND status = 'bag'::public.order_status;
        END;
    ELSE
        BEGIN
            INSERT INTO public.orders (sid, status, bag_type)
            VALUES (p_session_id, 'bag'::public.order_status, p_bag_type)
            RETURNING id INTO v_order_id;
        EXCEPTION WHEN unique_violation THEN
            SELECT id INTO v_order_id FROM public.orders
            WHERE sid = p_session_id AND bag_type = p_bag_type AND status = 'bag'::public.order_status;
        END;
    END IF;

    RETURN jsonb_build_object('order_id', v_order_id, 'status', 'bag', 'is_new', true);
END;
$function$;
GRANT EXECUTE ON FUNCTION public.get_or_create_bag(uuid, text, public.bag_type) TO anon, authenticated, service_role;

CREATE OR REPLACE FUNCTION public.add_to_bag(
    p_order_id uuid,
    p_offer_id uuid,
    p_quantity integer DEFAULT 1,
    p_session_id text DEFAULT NULL::text
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_status public.order_status;
    v_bag_type public.bag_type;
    v_offer_type public.offer_type;
    v_required_bag public.bag_type;
BEGIN
    RAISE LOG 'add_to_bag: order=%, offer=%, qty=%', p_order_id, p_offer_id, p_quantity;

    IF p_quantity <= 0 THEN
        RAISE EXCEPTION 'Quantity must be positive' USING ERRCODE = 'check_violation';
    END IF;

    SELECT status, bag_type INTO v_status, v_bag_type
    FROM public.orders
    WHERE id = p_order_id AND (user_id = auth.uid() OR sid = p_session_id)
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order not found or access denied';
    END IF;

    IF v_status IS DISTINCT FROM 'bag'::public.order_status THEN
        RAISE EXCEPTION 'Order is not a bag';
    END IF;

    -- Resolve the offer's required bag. Only standard/preorder are baggable;
    -- affiliate/offsite offers are fulfilled off-platform and never enter a bag.
    SELECT offer_type INTO v_offer_type FROM public.offers WHERE id = p_offer_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Offer not found';
    END IF;

    v_required_bag := CASE v_offer_type
        WHEN 'standard'::public.offer_type THEN 'standard'::public.bag_type
        WHEN 'preorder'::public.offer_type THEN 'preorder'::public.bag_type
        ELSE NULL
    END;

    IF v_required_bag IS NULL THEN
        RAISE EXCEPTION 'This offer is fulfilled off-platform and cannot be added to a bag';
    END IF;

    IF v_required_bag IS DISTINCT FROM v_bag_type THEN
        RAISE EXCEPTION 'Offer type % does not belong in a % bag', v_offer_type, v_bag_type
            USING ERRCODE = 'check_violation';
    END IF;

    INSERT INTO public.order_items (order_id, offer_id, quantity)
    VALUES (p_order_id, p_offer_id, p_quantity)
    ON CONFLICT (order_id, offer_id)
    DO UPDATE SET quantity = public.order_items.quantity + EXCLUDED.quantity;
END;
$function$;
GRANT EXECUTE ON FUNCTION public.add_to_bag(uuid, uuid, integer, text) TO anon, authenticated, service_role;

-- add_offer_to_bag: the single fat entry point the storefront calls. Resolves
-- the offer's bag from its offer_type server-side (the client never picks a
-- bag), gets/creates that bag, and adds the item. Rejects off-platform offers.
CREATE OR REPLACE FUNCTION public.add_offer_to_bag(
    p_offer_id uuid,
    p_quantity integer DEFAULT 1,
    p_user_id uuid DEFAULT NULL::uuid,
    p_session_id text DEFAULT NULL::text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_offer_type public.offer_type;
    v_bag_type public.bag_type;
    v_order_id uuid;
BEGIN
    SELECT offer_type INTO v_offer_type FROM public.offers WHERE id = p_offer_id;
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Offer not found';
    END IF;

    v_bag_type := CASE v_offer_type
        WHEN 'standard'::public.offer_type THEN 'standard'::public.bag_type
        WHEN 'preorder'::public.offer_type THEN 'preorder'::public.bag_type
        ELSE NULL
    END;

    IF v_bag_type IS NULL THEN
        RAISE EXCEPTION 'This offer is fulfilled off-platform and cannot be added to a bag';
    END IF;

    v_order_id := ((public.get_or_create_bag(p_user_id, p_session_id, v_bag_type)) ->> 'order_id')::uuid;

    PERFORM public.add_to_bag(v_order_id, p_offer_id, p_quantity, p_session_id);

    RETURN jsonb_build_object('order_id', v_order_id, 'bag_type', v_bag_type::text);
END;
$function$;
GRANT EXECUTE ON FUNCTION public.add_offer_to_bag(uuid, integer, uuid, text) TO anon, authenticated, service_role;

-- ============================================================================
-- 9. get_pdp_data — per-offer CTA descriptor; source/source_url gated to affiliate
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_pdp_data(p_slug text)
RETURNS jsonb
LANGUAGE plpgsql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_result jsonb;
BEGIN
    SELECT jsonb_build_object(
        'product_id', p.id,
        'product_name', p.name,
        'product_slug', p.slug,
        'description', p.description,
        'image', public.asset_url(p.image),
        'brand', jsonb_build_object('name', b.name, 'slug', b.slug),
        'category', jsonb_build_object('name', c.name, 'slug', c.slug),
        'seo', jsonb_build_object(
            'title', (SELECT pv.seo_title FROM public.product_variants pv WHERE pv.product_id = p.id AND pv.is_active = true LIMIT 1),
            'description', (SELECT pv.seo_description FROM public.product_variants pv WHERE pv.product_id = p.id AND pv.is_active = true LIMIT 1)
        ),
        'reviews', jsonb_build_object(
            'average_rating', rs.average_rating,
            'total_reviews', rs.total_reviews
        ),
        'variants', COALESCE(
            (
                SELECT jsonb_agg(
                    jsonb_build_object(
                        'product_id', pv.id,
                        'storage', pv.storage,
                        'color', pv.color,
                        'color_hex', cd.hex_code,
                        'color_is_light', cd.is_light,
                        'image', public.asset_url(COALESCE(NULLIF(pv.images[1], ''), p.image, 'products/generic/default.webp')),
                        'slug', pv.slug,
                        'offers', COALESCE(
                            (
                                SELECT jsonb_agg(
                                    jsonb_build_object(
                                        'offer_id', o.id,
                                        'sku', o.sku,
                                        'condition', o.condition,
                                        'battery_health', o.battery_health,
                                        'list_price', o.list_price,
                                        'price', o.price,
                                        'msrp', o.msrp,
                                        'inventory_level', o.quantity,
                                        'images', public.offer_image_urls(o.images, pv.images, p.image),
                                        'metadata', o.metadata,
                                        'includes', o.includes,
                                        'offer_type', o.offer_type,
                                        -- Preorder deposit, DB-computed. Null for non-preorder.
                                        'deposit', CASE
                                            WHEN o.offer_type = 'preorder'::public.offer_type
                                            THEN ROUND(o.price * public.get_deposit_rate(o.price), 2)
                                            ELSE NULL
                                        END,
                                        -- CTA descriptor: the UI renders this verbatim.
                                        'cta', CASE o.offer_type
                                            WHEN 'standard'::public.offer_type THEN
                                                jsonb_build_object('kind', 'add_to_bag', 'bag_type', 'standard', 'label', 'Add to Bag', 'url', NULL)
                                            WHEN 'preorder'::public.offer_type THEN
                                                jsonb_build_object('kind', 'add_to_bag', 'bag_type', 'preorder', 'label', 'Preorder', 'url', NULL)
                                            WHEN 'affiliate'::public.offer_type THEN
                                                CASE
                                                    WHEN o.source_url IS NOT NULL AND o.source_url <> '' THEN
                                                        jsonb_build_object('kind', 'external', 'bag_type', NULL, 'label', 'Get it on ' || initcap(o.source), 'url', o.source_url)
                                                    ELSE
                                                        jsonb_build_object('kind', 'whatsapp', 'bag_type', NULL, 'label', 'Order on WhatsApp', 'url', public.whatsapp_offer_url(p.name, pv.storage || ' ' || pv.color, o.sku, p.slug))
                                                END
                                            ELSE  -- offsite
                                                jsonb_build_object('kind', 'whatsapp', 'bag_type', NULL, 'label', 'Order on WhatsApp', 'url', public.whatsapp_offer_url(p.name, pv.storage || ' ' || pv.color, o.sku, p.slug))
                                        END,
                                        'discount_badge', (
                                            SELECT CASE
                                                WHEN d.discount_type = 'percentage' THEN trim(trailing '.' from trim(trailing '0' from d.discount_value::text)) || '% OFF'
                                                WHEN d.discount_type = 'fixed' THEN 'SAVE KES ' || d.discount_value::integer::text
                                                ELSE 'DEAL'
                                            END
                                            FROM public.offer_discounts od
                                            JOIN public.discounts d ON od.discount_id = d.id
                                            WHERE od.offer_id = o.id AND d.is_active = true
                                              AND d.valid_from <= now() AND (d.valid_through IS NULL OR d.valid_through >= now())
                                            ORDER BY CASE WHEN d.discount_type = 'percentage' THEN d.discount_value ELSE 0 END DESC
                                            LIMIT 1
                                        )
                                    ) ORDER BY o.price ASC
                                )
                                FROM public.offers o
                                WHERE o.variant_id = pv.id
                                  AND o.status = 'active'::public.offer_status
                                  -- Standard offers need stock; preorder/affiliate/offsite
                                  -- are not Pedie-stocked and always show.
                                  AND (o.quantity > 0 OR o.offer_type <> 'standard'::public.offer_type)
                            ),
                            '[]'::jsonb
                        )
                    ) ORDER BY pv.storage, pv.color
                )
                FROM public.product_variants pv
                LEFT JOIN public.color_dictionary cd ON pv.color = cd.name
                WHERE pv.product_id = p.id AND pv.is_active = true
            ),
            '[]'::jsonb
        )
    ) INTO v_result
    FROM public.products p
    JOIN public.brands b ON p.brand_id = b.id
    LEFT JOIN public.product_categories pc ON p.id = pc.product_id AND pc.is_primary = true
    LEFT JOIN public.categories c ON pc.category_id = c.id
    LEFT JOIN public.vw_product_reviews_stats rs ON p.id = rs.product_id
    WHERE (p.slug = p_slug OR p.id = (SELECT product_id FROM public.product_variants WHERE slug = p_slug LIMIT 1))
      AND p.is_active = true
      AND b.is_active = true;

    IF v_result IS NULL THEN
        RAISE EXCEPTION 'Product not found: %', p_slug USING ERRCODE = 'no_data_found';
    END IF;

    RETURN v_result;
END;
$function$;
GRANT EXECUTE ON FUNCTION public.get_pdp_data(text) TO anon, authenticated, service_role;

-- ============================================================================
-- 10. vw_storefront_bag_items (stop leaking source_url) + checkout_bag
-- ============================================================================
CREATE VIEW public.vw_storefront_bag_items
WITH (security_invoker = true) AS
SELECT oi.id AS order_item_id,
    oi.order_id,
    oi.quantity,
    oi.created_at AS added_at,
    oi.updated_at AS item_updated_at,
    off.id AS offer_id,
    off.sku,
    pv.id AS product_variant_id,
    pv.name AS product_variant_name,
    pv.slug AS product_variant_slug,
    off.condition,
    pv.storage,
    pv.color,
    p.id AS product_id,
    b.name AS brand_name,
    b.slug AS brand_slug,
    p.slug AS product_slug,
    c.name AS category_name,
    c.slug AS category_slug,
    public.offer_image_urls(off.images, pv.images, p.image) AS offer_images,
    off.msrp,
    off.list_price,
    off.price,
    off.offer_type
    -- source_url intentionally NOT exposed: only standard/preorder offers reach
    -- a bag, and their source_url is internal provenance. Never leak it.
   FROM public.order_items oi
     JOIN public.orders o ON oi.order_id = o.id
     JOIN public.offers off ON oi.offer_id = off.id
     JOIN public.product_variants pv ON off.variant_id = pv.id
     JOIN public.products p ON pv.product_id = p.id
     LEFT JOIN public.brands b ON p.brand_id = b.id
     LEFT JOIN public.product_categories pc ON p.id = pc.product_id AND pc.is_primary = true
     LEFT JOIN public.categories c ON pc.category_id = c.id
  WHERE o.status = ANY (ARRAY['bag'::public.order_status, 'payment_due'::public.order_status]);
GRANT SELECT ON public.vw_storefront_bag_items TO authenticated, anon;

-- checkout_bag: freeze amount_due_now from the view (was deposit_amount)
CREATE OR REPLACE FUNCTION public.checkout_bag(p_order_id uuid, p_session_id text DEFAULT NULL::text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_status public.order_status;
    v_sub numeric;
    v_disc numeric;
    v_ship numeric;
    v_due numeric;
    v_balance numeric;
    v_order_number text;
BEGIN
    RAISE LOG 'checkout_bag: order=%, uid=%', p_order_id, auth.uid();

    SELECT status INTO v_status
    FROM public.orders
    WHERE id = p_order_id AND (user_id = auth.uid() OR sid = p_session_id)
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Order not found or access denied';
    END IF;

    IF v_status IS DISTINCT FROM 'bag'::public.order_status THEN
        RAISE EXCEPTION 'Order is not a bag';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.order_items WHERE order_id = p_order_id) THEN
        RAISE EXCEPTION 'Cannot checkout an empty order';
    END IF;

    PERFORM id, quantity FROM public.offers
    WHERE id IN (SELECT offer_id FROM public.order_items WHERE order_id = p_order_id)
    FOR UPDATE;

    IF EXISTS (
        SELECT 1 FROM public.order_items oi
        LEFT JOIN public.offers off ON oi.offer_id = off.id AND off.status = 'active'::public.offer_status AND off.quantity > 0
        WHERE oi.order_id = p_order_id AND off.id IS NULL
    ) THEN
        RAISE EXCEPTION 'One or more items in your cart are no longer available';
    END IF;

    UPDATE public.order_items oi
    SET unit_price = off.price, updated_at = now()
    FROM public.offers off
    WHERE oi.offer_id = off.id AND oi.order_id = p_order_id;

    SELECT subtotal, discount_total, shipping_cost, amount_due_now, balance_due
    INTO v_sub, v_disc, v_ship, v_due, v_balance
    FROM public.vw_bag_totals
    WHERE order_id = p_order_id;

    IF v_sub = 0 THEN
        RAISE EXCEPTION 'Cannot checkout an empty order';
    END IF;

    SELECT order_number INTO v_order_number FROM public.orders WHERE id = p_order_id;
    IF v_order_number IS NULL OR trim(v_order_number) = '' THEN
        v_order_number := to_char(now(), 'YYYYMMDD') || '-' || upper(substring(gen_random_uuid()::text, 1, 6));
    END IF;

    UPDATE public.orders
    SET status = 'payment_due'::public.order_status,
        order_number = v_order_number,
        subtotal_amount = v_sub,
        discount_amount = v_disc,
        shipping_amount = v_ship,
        amount_due_now = v_due,
        balance_due = v_balance,
        total_amount = (v_sub - v_disc + v_ship),
        updated_at = now()
    WHERE id = p_order_id;

    RETURN p_order_id;
END;
$function$;
GRANT EXECUTE ON FUNCTION public.checkout_bag(uuid, text) TO anon, authenticated, service_role;

-- ============================================================================
-- 11. merge_guest_order — merge each guest bag into the user's same-type bag
--     (return type changes uuid -> void; callers only check error)
-- ============================================================================
DROP FUNCTION IF EXISTS public.merge_guest_order(uuid, text);
CREATE OR REPLACE FUNCTION public.merge_guest_order(p_user_id uuid, p_session_id text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
    v_guest_order RECORD;
    v_auth_order_id uuid;
    v_auth_discount uuid;
    v_item RECORD;
BEGIN
    RAISE LOG 'merge_guest_order: user=%, sid_hash=%', p_user_id, md5(coalesce(p_session_id, ''));

    IF p_user_id IS NULL OR p_session_id IS NULL THEN
        RAISE EXCEPTION 'Both p_user_id and p_session_id are required for merging';
    END IF;

    -- Each guest bag (one per bag_type) merges into the user's bag of the same type.
    FOR v_guest_order IN
        SELECT id, discount_id, bag_type
        FROM public.orders
        WHERE sid = p_session_id AND status = 'bag'::public.order_status
        FOR UPDATE
    LOOP
        v_auth_order_id := ((public.get_or_create_bag(p_user_id, NULL, v_guest_order.bag_type)) ->> 'order_id')::uuid;

        IF v_auth_order_id = v_guest_order.id THEN
            CONTINUE;
        END IF;

        SELECT discount_id INTO v_auth_discount FROM public.orders WHERE id = v_auth_order_id;
        IF v_auth_discount IS NULL AND v_guest_order.discount_id IS NOT NULL THEN
            UPDATE public.orders SET discount_id = v_guest_order.discount_id WHERE id = v_auth_order_id;
        END IF;

        FOR v_item IN
            SELECT offer_id, quantity FROM public.order_items WHERE order_id = v_guest_order.id
        LOOP
            INSERT INTO public.order_items (order_id, offer_id, quantity)
            VALUES (v_auth_order_id, v_item.offer_id, v_item.quantity)
            ON CONFLICT (order_id, offer_id)
            DO UPDATE SET
                quantity = LEAST(
                    public.order_items.quantity + EXCLUDED.quantity,
                    (SELECT quantity FROM public.offers WHERE id = EXCLUDED.offer_id)
                ),
                updated_at = now();
        END LOOP;

        DELETE FROM public.orders WHERE id = v_guest_order.id;
        RAISE LOG 'merge_guest_order: merged guest % (%) into %', v_guest_order.id, v_guest_order.bag_type, v_auth_order_id;
    END LOOP;
END;
$function$;
GRANT EXECUTE ON FUNCTION public.merge_guest_order(uuid, text) TO anon, authenticated, service_role;
