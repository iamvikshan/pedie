-- PDP savings (Law 1) + payment_method default removal.
--
-- 1. get_pdp_data now emits DB-computed savings_amount + savings_pct per offer
--    (msrp - price) so the PDP renders the "save vs new" figure verbatim instead
--    of computing it in the client (price-display.tsx did the Math.round). The
--    function is reproduced verbatim from 20260721080000 with ONLY those two
--    keys added after 'msrp'.
-- 2. orders.payment_method loses its 'mpesa' DEFAULT and NOT NULL: a fresh order
--    has no preselected method (it was surfacing "M-Pesa" in the payment/recovery
--    UI before the shopper chose). The method is set when a payment is initiated.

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
                                        'savings_amount', GREATEST(COALESCE(o.msrp, 0) - o.price, 0),
                                        'savings_pct', CASE WHEN o.msrp IS NOT NULL AND o.msrp > o.price THEN ROUND(((o.msrp - o.price) / o.msrp) * 100)::int ELSE 0 END,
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

-- Fresh orders no longer default to M-Pesa; the method is set at payment time.
ALTER TABLE public.orders ALTER COLUMN payment_method DROP DEFAULT;
ALTER TABLE public.orders ALTER COLUMN payment_method DROP NOT NULL;
