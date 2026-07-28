-- Change get_or_create_bag from jsonb return to structured TABLE return.
-- Gain: supazod generates a proper typed schema instead of opaque jsonSchema.
-- The internal SQL caller switches from json extraction to SELECT ... INTO.

DROP FUNCTION IF EXISTS public.add_offer_to_bag CASCADE;
DROP FUNCTION IF EXISTS public.get_or_create_bag CASCADE;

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
        order_id := v_order_id;
        status := v_order_status;
        is_new := false;
        RETURN NEXT;
        RETURN;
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

    order_id := v_order_id;
    status := 'bag'::public.order_status;
    is_new := true;
    RETURN NEXT;
END;
$$;

CREATE OR REPLACE FUNCTION "public"."add_offer_to_bag"("p_offer_id" "uuid", "p_quantity" integer DEFAULT 1, "p_user_id" "uuid" DEFAULT NULL::"uuid", "p_session_id" "text" DEFAULT NULL::"text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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

    SELECT order_id INTO v_order_id
    FROM public.get_or_create_bag(p_user_id, p_session_id, v_bag_type);

    PERFORM public.add_to_bag(v_order_id, p_offer_id, p_quantity, p_session_id);

    RETURN jsonb_build_object('order_id', v_order_id, 'bag_type', v_bag_type::text);
END;
$$;

GRANT ALL ON FUNCTION "public"."add_offer_to_bag"("p_offer_id" "uuid", "p_quantity" integer, "p_user_id" "uuid", "p_session_id" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."add_offer_to_bag"("p_offer_id" "uuid", "p_quantity" integer, "p_user_id" "uuid", "p_session_id" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_offer_to_bag"("p_offer_id" "uuid", "p_quantity" integer, "p_user_id" "uuid", "p_session_id" "text") TO "service_role";
GRANT ALL ON FUNCTION "public"."get_or_create_bag"("p_user_id" "uuid", "p_session_id" "text", "p_bag_type" "public"."bag_type") TO "anon";
GRANT ALL ON FUNCTION "public"."get_or_create_bag"("p_user_id" "uuid", "p_session_id" "text", "p_bag_type" "public"."bag_type") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_or_create_bag"("p_user_id" "uuid", "p_session_id" "text", "p_bag_type" "public"."bag_type") TO "service_role";
