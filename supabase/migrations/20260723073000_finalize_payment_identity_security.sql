-- Reconcile the already-applied dev migration with least-privilege grants and
-- the current orders/order_items column names used by the receipt payload.

REVOKE EXECUTE ON FUNCTION public.claim_guest_orders(uuid, text) FROM service_role;

CREATE OR REPLACE FUNCTION public.get_order_receipt_json(
    p_order_id uuid,
    p_session_id text DEFAULT NULL::text
)
RETURNS json
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $function$
DECLARE
    v_receipt json;
BEGIN
    RAISE LOG 'get_order_receipt_json: order=%, uid=%, sid_hash=%',
        p_order_id, auth.uid(), md5(coalesce(p_session_id, ''));

    SELECT json_build_object(
        'id', o.id,
        'order_number', o.order_number,
        'discount_code', o.discount_code,
        'discount_value', o.discount_amount,
        'subtotal', o.subtotal_amount,
        'shipping_cost', o.shipping_amount,
        'total_due', o.total_amount,
        'status', o.status,
        'payment_method', o.payment_method,
        'created_at', o.created_at,
        'updated_at', o.updated_at,
        'customer', CASE
            WHEN p.id IS NOT NULL THEN json_build_object(
                'id', p.id,
                'email', p.email,
                'first_name', p.first_name,
                'last_name', p.last_name,
                'phone', p.phone,
                'avatar_url', p.avatar_url
            )
            ELSE json_build_object(
                'id', NULL,
                'email', o.contact_email,
                'first_name', COALESCE(
                    o.shipping_address->>'recipientName',
                    o.shipping_address->>'recipient_name',
                    ''
                ),
                'last_name', '',
                'phone', o.contact_phone,
                'avatar_url', NULL
            )
        END,
        'shipping_address', o.shipping_address,
        'billing_address', o.billing_address,
        'items', COALESCE(
            (
                SELECT json_agg(
                    json_build_object(
                        'id', oi.id,
                        'order_quantity', oi.quantity,
                        'unit_price', oi.unit_price,
                        'total_price', oi.total_price,
                        'offer_id', oi.offer_id,
                        'product_name', product.name,
                        'offer_images', offer.images,
                        'sku', offer.sku
                    )
                )
                FROM public.order_items AS oi
                LEFT JOIN public.offers AS offer ON oi.offer_id = offer.id
                LEFT JOIN public.product_variants AS variant ON offer.variant_id = variant.id
                LEFT JOIN public.products AS product ON variant.product_id = product.id
                WHERE oi.order_id = o.id
            ),
            '[]'::json
        )
    )
    INTO v_receipt
    FROM public.orders AS o
    LEFT JOIN public.profiles AS p ON o.user_id = p.id
    WHERE o.id = p_order_id
      AND (
          (auth.uid() IS NOT NULL AND o.user_id = auth.uid())
          OR (p_session_id IS NOT NULL AND o.sid = p_session_id)
          OR public.is_admin()
      );

    IF NOT FOUND THEN
        RAISE LOG 'get_order_receipt_json denied: order=%, uid=%, sid_hash=%',
            p_order_id, auth.uid(), md5(coalesce(p_session_id, ''));
        RAISE EXCEPTION 'Order not found or access denied';
    END IF;

    RETURN v_receipt;
END;
$function$;
