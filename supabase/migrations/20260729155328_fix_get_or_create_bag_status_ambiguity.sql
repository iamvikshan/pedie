-- fix: get_or_create_bag 42702 "column reference status is ambiguous"
--
-- root cause: 20260728035737_get_or_create_bag_structured_return.sql redefined
-- get_or_create_bag to RETURNS TABLE(order_id uuid, status order_status,
-- is_new boolean). the OUT parameter `status` shadows the `orders.status`
-- column inside the function's own queries (unqualified `status` on both
-- sides of `=`), so PL/pgSQL cannot resolve the reference and every
-- add-to-bag call fails. confirmed live on eph + prod 2026-07-29.
--
-- fix: table-qualify every orders.status reference inside the function.
-- idempotent: CREATE OR REPLACE only. applied to eph first, ships to prod.

CREATE OR REPLACE FUNCTION "public"."get_or_create_bag"(
  "p_user_id" "uuid" DEFAULT NULL::"uuid",
  "p_session_id" "text" DEFAULT NULL::"text",
  "p_bag_type" "public"."bag_type" DEFAULT 'standard'::"public"."bag_type"
) RETURNS TABLE(order_id uuid, status public.order_status, is_new boolean)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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
        SELECT id, orders.status INTO v_order_id, v_order_status
        FROM public.orders
        WHERE user_id = p_user_id AND bag_type = p_bag_type
          AND orders.status = 'payment_due'::public.order_status
        ORDER BY created_at DESC LIMIT 1;
    ELSE
        SELECT id, orders.status INTO v_order_id, v_order_status
        FROM public.orders
        WHERE sid = p_session_id AND bag_type = p_bag_type
          AND orders.status = 'payment_due'::public.order_status
        ORDER BY created_at DESC LIMIT 1;
    END IF;

    IF v_order_id IS NOT NULL THEN
        order_id := v_order_id;
        status := v_order_status;
        is_new := false;
        RETURN NEXT;
        RETURN;
    END IF;

    -- PRIORITY 2: existing bag of this type
    IF p_user_id IS NOT NULL THEN
        SELECT id, orders.status INTO v_order_id, v_order_status
        FROM public.orders
        WHERE user_id = p_user_id AND bag_type = p_bag_type
          AND orders.status = 'bag'::public.order_status
        LIMIT 1;
    ELSE
        SELECT id, orders.status INTO v_order_id, v_order_status
        FROM public.orders
        WHERE sid = p_session_id AND bag_type = p_bag_type
          AND orders.status = 'bag'::public.order_status
        LIMIT 1;
    END IF;

    IF v_order_id IS NOT NULL THEN
        order_id := v_order_id;
        status := v_order_status;
        is_new := false;
        RETURN NEXT;
        RETURN;
    END IF;

    -- PRIORITY 3: create a new bag of this type
    IF p_user_id IS NOT NULL THEN
        BEGIN
            INSERT INTO public.orders (user_id, status, bag_type)
            VALUES (p_user_id, 'bag'::public.order_status, p_bag_type)
            RETURNING id INTO v_order_id;
        EXCEPTION WHEN unique_violation THEN
            SELECT id INTO v_order_id FROM public.orders
            WHERE user_id = p_user_id AND bag_type = p_bag_type AND orders.status = 'bag'::public.order_status;
        END;
    ELSE
        BEGIN
            INSERT INTO public.orders (sid, status, bag_type)
            VALUES (p_session_id, 'bag'::public.order_status, p_bag_type)
            RETURNING id INTO v_order_id;
        EXCEPTION WHEN unique_violation THEN
            SELECT id INTO v_order_id FROM public.orders
            WHERE sid = p_session_id AND bag_type = p_bag_type AND orders.status = 'bag'::public.order_status;
        END;
    END IF;

    order_id := v_order_id;
    status := 'bag'::public.order_status;
    is_new := true;
    RETURN NEXT;
END;
$$;
