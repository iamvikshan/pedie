


-- IDEMPOTENT: enums/policies guarded (duplicate_object), constraints guarded (pg_constraint), indexes IF NOT EXISTS
SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

-- pgvector must exist before public.products (embedding extensions.vector(1536))
-- and the HNSW index below. Fresh applies (Supabase preview branch DB, db reset)
-- start without it, so create it up front. Idempotent.
CREATE EXTENSION IF NOT EXISTS "vector" WITH SCHEMA "extensions";

-- pg_trgm provides extensions.gist_trgm_ops, required by idx_products_name_trgm
-- (GiST on products.name) further below. Same fresh-apply gap as pgvector.
CREATE EXTENSION IF NOT EXISTS "pg_trgm" WITH SCHEMA "extensions";


CREATE SCHEMA IF NOT EXISTS "public";


ALTER SCHEMA "public" OWNER TO "pg_database_owner";


COMMENT ON SCHEMA "public" IS 'standard public schema';



DO $$ BEGIN
CREATE TYPE "public"."bag_type" AS ENUM (
    'standard',
    'preorder'
);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;


ALTER TYPE "public"."bag_type" OWNER TO "postgres";


DO $$ BEGIN
CREATE TYPE "public"."collection_type" AS ENUM (
    'manual',
    'automatic',
    'flash_sale'
);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;


ALTER TYPE "public"."collection_type" OWNER TO "postgres";


DO $$ BEGIN
CREATE TYPE "public"."condition_grade" AS ENUM (
    'new',
    'premium',
    'excellent',
    'good',
    'acceptable',
    'for_parts'
);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;


ALTER TYPE "public"."condition_grade" OWNER TO "postgres";


DO $$ BEGIN
CREATE TYPE "public"."offer_status" AS ENUM (
    'draft',
    'active',
    'reserved',
    'sold',
    'returned',
    'archived',
    'inactive'
);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;


ALTER TYPE "public"."offer_status" OWNER TO "postgres";


DO $$ BEGIN
CREATE TYPE "public"."offer_type" AS ENUM (
    'standard',
    'preorder',
    'affiliate',
    'offsite'
);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;


ALTER TYPE "public"."offer_type" OWNER TO "postgres";


DO $$ BEGIN
CREATE TYPE "public"."order_status" AS ENUM (
    'bag',
    'abandoned',
    'payment_due',
    'processing',
    'fulfilled',
    'cancelled',
    'refunded'
);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;


ALTER TYPE "public"."order_status" OWNER TO "postgres";


DO $$ BEGIN
CREATE TYPE "public"."payment_method" AS ENUM (
    'mpesa',
    'paypal'
);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;


ALTER TYPE "public"."payment_method" OWNER TO "postgres";


DO $$ BEGIN
CREATE TYPE "public"."user_role" AS ENUM (
    'customer',
    'admin',
    'editor',
    'support'
);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;


ALTER TYPE "public"."user_role" OWNER TO "postgres";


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

    v_order_id := ((public.get_or_create_bag(p_user_id, p_session_id, v_bag_type)) ->> 'order_id')::uuid;

    PERFORM public.add_to_bag(v_order_id, p_offer_id, p_quantity, p_session_id);

    RETURN jsonb_build_object('order_id', v_order_id, 'bag_type', v_bag_type::text);
END;
$$;


ALTER FUNCTION "public"."add_offer_to_bag"("p_offer_id" "uuid", "p_quantity" integer, "p_user_id" "uuid", "p_session_id" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."add_to_bag"("p_order_id" "uuid", "p_offer_id" "uuid", "p_quantity" integer DEFAULT 1, "p_session_id" "text" DEFAULT NULL::"text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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
    ON CONFLICT (order_id, offer_id) DO NOTHING;
END;
$$;


ALTER FUNCTION "public"."add_to_bag"("p_order_id" "uuid", "p_offer_id" "uuid", "p_quantity" integer, "p_session_id" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."apply_bag_coupon"("p_order_id" "uuid", "p_code" "text", "p_session_id" "text" DEFAULT NULL::"text") RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_discount_id uuid;
    v_is_active boolean;
    v_valid_from timestamp with time zone;
    v_valid_through timestamp with time zone;
    v_current_uses integer;
    v_max_uses integer;
    v_min_value numeric;
    v_subtotal numeric;
    v_status public.order_status;
BEGIN
    RAISE LOG 'apply_bag_coupon: order=%, code=%, uid=%, sid_hash=%',
        p_order_id, p_code, auth.uid(), md5(coalesce(p_session_id, ''));

    -- Verify bag order is accessible by caller (owner or guest session)
    SELECT status INTO v_status
    FROM public.orders
    WHERE id = p_order_id
      AND (user_id = auth.uid() OR (user_id IS NULL AND sid = p_session_id))
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE LOG 'apply_bag_coupon: DENIED. Order not found or access denied for order=%', p_order_id;
        RAISE EXCEPTION 'Order not found or access denied';
    END IF;

    IF v_status IS DISTINCT FROM 'bag'::public.order_status THEN
        RAISE LOG 'apply_bag_coupon: DENIED. Order=% has status=%, expected bag', p_order_id, v_status;
        RAISE EXCEPTION 'Order is not a bag';
    END IF;

    IF p_code IS NULL OR trim(p_code) = '' THEN
        UPDATE public.orders
        SET discount_id = NULL,
            discount_code = NULL,
            updated_at = now()
        WHERE id = p_order_id;
        RETURN;
    END IF;

    -- Look up the discount
    SELECT id, is_active, valid_from, valid_through, current_uses, max_uses, minimum_order_value
    INTO v_discount_id, v_is_active, v_valid_from, v_valid_through, v_current_uses, v_max_uses, v_min_value
    FROM public.discounts
    WHERE lower(discount_code) = lower(trim(p_code));

    IF NOT FOUND THEN
        RAISE LOG 'apply_bag_coupon: DENIED. Invalid code=%', p_code;
        RAISE EXCEPTION 'Invalid promo code';
    END IF;

    IF NOT v_is_active THEN
        RAISE LOG 'apply_bag_coupon: DENIED. Code=% is inactive', p_code;
        RAISE EXCEPTION 'Promo code is inactive';
    END IF;

    IF v_valid_from > now() THEN
        RAISE LOG 'apply_bag_coupon: DENIED. Code=% not active yet (starts %)', p_code, v_valid_from;
        RAISE EXCEPTION 'Promo code is not active yet';
    END IF;

    IF v_valid_through IS NOT NULL AND v_valid_through < now() THEN
        RAISE LOG 'apply_bag_coupon: DENIED. Code=% expired at %', p_code, v_valid_through;
        RAISE EXCEPTION 'Promo code has expired';
    END IF;

    IF v_max_uses IS NOT NULL AND v_current_uses >= v_max_uses THEN
        RAISE LOG 'apply_bag_coupon: DENIED. Code=% usage limit reached (%)', p_code, v_max_uses;
        RAISE EXCEPTION 'Promo code usage limit reached';
    END IF;

    -- Calculate the order subtotal using the order items and offer price
    SELECT COALESCE(SUM(oi.quantity * off.price), 0) INTO v_subtotal
    FROM public.order_items oi
    JOIN public.offers off ON oi.offer_id = off.id
    WHERE oi.order_id = p_order_id;

    IF v_subtotal < v_min_value THEN
        RAISE LOG 'apply_bag_coupon: DENIED. Subtotal=% below minimum=% for code=%',
            v_subtotal, v_min_value, p_code;
        RAISE EXCEPTION 'Order value does not meet the minimum requirement of %', v_min_value;
    END IF;

    -- Associate with the order
    UPDATE public.orders
    SET discount_id = v_discount_id,
        discount_code = (SELECT discount_code FROM public.discounts WHERE id = v_discount_id),
        updated_at = now()
    WHERE id = p_order_id;
END;
$$;


ALTER FUNCTION "public"."apply_bag_coupon"("p_order_id" "uuid", "p_code" "text", "p_session_id" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."asset_url"("p_key" "text") RETURNS "text"
    LANGUAGE "sql" IMMUTABLE PARALLEL SAFE
    AS $$
    SELECT CASE
        WHEN p_key IS NULL OR btrim(p_key) = '' THEN 'https://stuff.pedie.tech/products/generic/default.webp'
        WHEN p_key LIKE 'http%' THEN p_key
        ELSE 'https://stuff.pedie.tech/' || ltrim(p_key, '/')
    END
$$;


ALTER FUNCTION "public"."asset_url"("p_key" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."asset_urls"("p_keys" "text"[]) RETURNS "text"[]
    LANGUAGE "sql" IMMUTABLE PARALLEL SAFE
    AS $$
    SELECT CASE
        WHEN p_keys IS NULL THEN NULL
        ELSE array(SELECT public.asset_url(k) FROM unnest(p_keys) AS k)
    END
$$;


ALTER FUNCTION "public"."asset_urls"("p_keys" "text"[]) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."cascade_variant_slug_on_group_update"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
    IF OLD.slug IS DISTINCT FROM NEW.slug THEN
        UPDATE public.product_variants
        SET slug = ''
        WHERE product_id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."cascade_variant_slug_on_group_update"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."check_discount_expiry"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
    IF NEW.valid_through IS NOT NULL AND NEW.valid_through < now() THEN
        NEW.is_active := false;
    END IF;
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."check_discount_expiry"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."checkout_bag"("p_order_id" "uuid", "p_session_id" "text" DEFAULT NULL::"text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_status public.order_status;
    v_sub numeric;
    v_disc numeric;
    v_ship numeric;
    v_due numeric;
    v_balance numeric;
    v_rate numeric;
    v_gateway_currency text;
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
        LEFT JOIN public.offers off ON oi.offer_id = off.id AND off.status = 'active'::public.offer_status AND (off.quantity > 0 OR off.offer_type <> 'standard'::public.offer_type)
        WHERE oi.order_id = p_order_id AND off.id IS NULL
    ) THEN
        RAISE EXCEPTION 'One or more items in your cart are no longer available';
    END IF;

    UPDATE public.order_items oi
    SET unit_price = off.price, updated_at = now()
    FROM public.offers off
    WHERE oi.offer_id = off.id AND oi.order_id = p_order_id;

    SELECT subtotal, discount_total, shipping_cost, amount_due_now, balance_due, kes_usd_rate, gateway_currency
    INTO v_sub, v_disc, v_ship, v_due, v_balance, v_rate, v_gateway_currency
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
        kes_usd_rate = v_rate,
        gateway_currency = v_gateway_currency,
        updated_at = now()
    WHERE id = p_order_id;

    RETURN p_order_id;
END;
$$;


ALTER FUNCTION "public"."checkout_bag"("p_order_id" "uuid", "p_session_id" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."claim_guest_orders"("p_user_id" "uuid", "p_session_id" "text") RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
    v_guest_order record;
    v_auth_bag_id uuid;
    v_auth_discount_id uuid;
    v_claimed integer := 0;
BEGIN
    IF p_user_id IS NULL OR p_session_id IS NULL OR btrim(p_session_id) = '' THEN
        RAISE EXCEPTION 'Both p_user_id and p_session_id are required';
    END IF;

    IF p_user_id IS DISTINCT FROM auth.uid() THEN
        RAISE LOG 'claim_guest_orders denied: user=%, uid=%, sid_hash=%',
            p_user_id, auth.uid(), md5(p_session_id);
        RAISE EXCEPTION 'Unauthorized order claim';
    END IF;

    FOR v_guest_order IN
        SELECT id, status, bag_type, discount_id
        FROM public.orders
        WHERE sid = p_session_id
        ORDER BY created_at
        FOR UPDATE
    LOOP
        IF v_guest_order.status = 'bag'::public.order_status THEN
            SELECT id, discount_id
            INTO v_auth_bag_id, v_auth_discount_id
            FROM public.orders
            WHERE user_id = p_user_id
              AND status = 'bag'::public.order_status
              AND bag_type = v_guest_order.bag_type
              AND id <> v_guest_order.id
            FOR UPDATE;

            IF v_auth_bag_id IS NOT NULL THEN
                INSERT INTO public.order_items (order_id, offer_id, quantity)
                SELECT v_guest_order.id, offer_id, quantity
                FROM public.order_items
                WHERE order_id = v_auth_bag_id
                ON CONFLICT (order_id, offer_id) DO NOTHING;

                IF v_guest_order.discount_id IS NULL AND v_auth_discount_id IS NOT NULL THEN
                    UPDATE public.orders
                    SET discount_id = v_auth_discount_id,
                        updated_at = now()
                    WHERE id = v_guest_order.id;
                END IF;

                DELETE FROM public.orders WHERE id = v_auth_bag_id;
            END IF;
        END IF;

        UPDATE public.orders
        SET user_id = p_user_id,
            sid = NULL,
            updated_at = now()
        WHERE id = v_guest_order.id;

        v_claimed := v_claimed + 1;
        v_auth_bag_id := NULL;
        v_auth_discount_id := NULL;
    END LOOP;

    RAISE LOG 'claim_guest_orders completed: user=%, sid_hash=%, claimed=%',
        p_user_id, md5(p_session_id), v_claimed;

    RETURN v_claimed;
END;
$$;


ALTER FUNCTION "public"."claim_guest_orders"("p_user_id" "uuid", "p_session_id" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."collection_product_ids"("p_collection_slug" "text") RETURNS SETOF "uuid"
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public'
    AS $$
    WITH col AS (
        SELECT id, type, auto_rules
        FROM public.collections
        WHERE slug = p_collection_slug
          AND is_active = true
          AND (starts_at IS NULL OR starts_at <= now())
          AND (ends_at IS NULL OR ends_at >= now())
    )
    SELECT ci.product_id
    FROM public.collection_items ci
    JOIN col ON ci.collection_id = col.id
    WHERE col.type = 'manual'::public.collection_type
    UNION
    SELECT plp.product_id
    FROM public.vw_storefront_plp plp
    CROSS JOIN col
    WHERE col.type IN ('automatic'::public.collection_type, 'flash_sale'::public.collection_type)
      AND (
          col.auto_rules IS NULL
          OR (col.auto_rules->>'has_discount')::boolean IS DISTINCT FROM true
          OR plp.discount_badge IS NOT NULL
      );
$$;


ALTER FUNCTION "public"."collection_product_ids"("p_collection_slug" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."compute_variant_slug"("p_parent_slug" "text", "p_storage" "text", "p_color" "text") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_suffix text := '';
    v_storage text;
    v_color text;
BEGIN
    IF p_parent_slug IS NULL OR length(trim(p_parent_slug)) = 0 THEN
        RAISE EXCEPTION 'Parent slug is required';
    END IF;

    IF p_storage IS NOT NULL AND trim(p_storage) <> '' AND upper(trim(p_storage)) <> 'N/A' THEN
        v_storage := btrim(lower(regexp_replace(regexp_replace(trim(p_storage), '[^a-zA-Z0-9\s\-]', '', 'g'), '[\s\-]+', '-', 'g')), '-');
        IF v_storage <> '' THEN
            v_suffix := v_suffix || '-' || v_storage;
        END IF;
    END IF;

    IF p_color IS NOT NULL AND trim(p_color) <> '' AND upper(trim(p_color)) <> 'N/A' THEN
        v_color := btrim(lower(regexp_replace(regexp_replace(trim(p_color), '[^a-zA-Z0-9\s\-]', '', 'g'), '[\s\-]+', '-', 'g')), '-');
        IF v_color <> '' THEN
            v_suffix := v_suffix || '-' || v_color;
        END IF;
    END IF;

    RETURN p_parent_slug || v_suffix;
END;
$$;


ALTER FUNCTION "public"."compute_variant_slug"("p_parent_slug" "text", "p_storage" "text", "p_color" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."condition_rank"("p_condition" "public"."condition_grade") RETURNS integer
    LANGUAGE "sql" IMMUTABLE PARALLEL SAFE
    AS $$
    SELECT CASE p_condition
        WHEN 'new'::public.condition_grade THEN 0
        WHEN 'premium'::public.condition_grade THEN 1
        WHEN 'excellent'::public.condition_grade THEN 2
        WHEN 'good'::public.condition_grade THEN 3
        WHEN 'acceptable'::public.condition_grade THEN 4
        WHEN 'for_parts'::public.condition_grade THEN 5
    END;
$$;


ALTER FUNCTION "public"."condition_rank"("p_condition" "public"."condition_grade") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."decrement_discount_uses_on_order_cancel"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
    IF OLD.status IN ('cancelled'::public.order_status, 'refunded'::public.order_status) THEN
        RETURN NEW;
    END IF;

    IF OLD.discount_id IS NOT NULL
       AND NEW.status IN ('cancelled'::public.order_status, 'refunded'::public.order_status) THEN
        UPDATE public.discounts
        SET current_uses = GREATEST(current_uses - 1, 0),
            updated_at = now()
        WHERE id = OLD.discount_id;
    END IF;

    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."decrement_discount_uses_on_order_cancel"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."email_has_account"("p_email" "text") RETURNS boolean
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
    SELECT EXISTS (
        SELECT 1
        FROM auth.users
        WHERE lower(email) = lower(btrim(p_email))
    );
$$;


ALTER FUNCTION "public"."email_has_account"("p_email" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."expire_stale_payment_due_orders"("p_interval_minutes" integer DEFAULT 30) RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
    v_count int;
BEGIN
    UPDATE public.orders
    SET status = 'cancelled',
        updated_at = NOW()
    WHERE status = 'payment_due'
      AND created_at < NOW() - (p_interval_minutes || ' minutes')::interval;

    GET DIAGNOSTICS v_count = ROW_COUNT;
    RETURN v_count;
END;
$$;


ALTER FUNCTION "public"."expire_stale_payment_due_orders"("p_interval_minutes" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."gen_random_uuid_v7"() RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
  v_bytes bytea;
BEGIN
  v_bytes := overlay(
    uuid_send(gen_random_uuid())
    placing substring(int8send(floor(extract(epoch from clock_timestamp()) * 1000)::bigint) from 3)
    from 1 for 6
  );
  -- Set version bits to 0111 (UUIDv7) using LSB-first index mapping (byte 6 bits 4-7 correspond to offsets 52-55)
  v_bytes := set_bit(v_bytes, 52, 1);
  v_bytes := set_bit(v_bytes, 53, 1);
  v_bytes := set_bit(v_bytes, 54, 1);
  v_bytes := set_bit(v_bytes, 55, 0);
  -- Set RFC 9562 variant bits to 10 using LSB-first index mapping (byte 8 bits 6-7 correspond to offsets 70-71)
  v_bytes := set_bit(v_bytes, 70, 0);
  v_bytes := set_bit(v_bytes, 71, 1);
  RETURN encode(v_bytes, 'hex')::uuid;
END;
$$;


ALTER FUNCTION "public"."gen_random_uuid_v7"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."generate_variant_slug"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_parent_slug text;
    v_base_slug text;
    v_final_slug text;
    v_counter integer := 1;
BEGIN
    SELECT slug INTO v_parent_slug FROM public.products WHERE id = NEW.product_id FOR UPDATE;
    IF v_parent_slug IS NULL THEN
        RAISE EXCEPTION 'Parent product with id % not found', NEW.product_id;
    END IF;

    v_base_slug := public.compute_variant_slug(v_parent_slug, NEW.storage, NEW.color);
    v_final_slug := v_base_slug;

    LOOP
        IF NEW.id IS NOT NULL THEN
            IF NOT EXISTS (
                SELECT 1 FROM public.product_variants 
                WHERE slug = v_final_slug AND id IS DISTINCT FROM NEW.id
            ) THEN
                EXIT;
            END IF;
        ELSE
            IF NOT EXISTS (
                SELECT 1 FROM public.product_variants 
                WHERE slug = v_final_slug
            ) THEN
                EXIT;
            END IF;
        END IF;

        v_final_slug := v_base_slug || '-' || v_counter;
        v_counter := v_counter + 1;
    END LOOP;

    NEW.slug := v_final_slug;
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."generate_variant_slug"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_bag_item_siblings"("p_order_item_id" "uuid", "p_session_id" "text" DEFAULT NULL::"text") RETURNS "jsonb"
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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
$$;


ALTER FUNCTION "public"."get_bag_item_siblings"("p_order_item_id" "uuid", "p_session_id" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_category_breadcrumb_cte"("p_slug" "text") RETURNS TABLE("name" "text", "slug" "text")
    LANGUAGE "sql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
    WITH RECURSIVE cat_tree AS (
        -- Anchor member: find category by slug
        SELECT id, name, slug, parent_id, 1 AS depth
        FROM public.categories
        WHERE slug = p_slug AND is_active = true
        
        UNION ALL
        
        -- Recursive member: find parents
        SELECT c.id, c.name, c.slug, c.parent_id, ct.depth + 1 AS depth
        FROM public.categories c
        JOIN cat_tree ct ON c.id = ct.parent_id
        WHERE c.is_active = true
    )
    SELECT ct.name, ct.slug
    FROM cat_tree ct
    ORDER BY ct.depth DESC;
$$;


ALTER FUNCTION "public"."get_category_breadcrumb_cte"("p_slug" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_deposit_rate"("p_price" numeric) RETURNS numeric
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public'
    AS $$
    SELECT CASE
        WHEN p_price >= (SELECT value::numeric FROM public.store_config WHERE key = 'deposit_threshold')
        THEN (SELECT value::numeric FROM public.store_config WHERE key = 'deposit_rate_high')
        ELSE (SELECT value::numeric FROM public.store_config WHERE key = 'deposit_rate_low')
    END;
$$;


ALTER FUNCTION "public"."get_deposit_rate"("p_price" numeric) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_facet_counts"("p_category_slug" "text" DEFAULT NULL::"text", "p_filter_categories" "text"[] DEFAULT NULL::"text"[], "p_filter_brands" "text"[] DEFAULT NULL::"text"[], "p_filter_colors" "text"[] DEFAULT NULL::"text"[], "p_conditions" "text"[] DEFAULT NULL::"text"[], "p_storage" "text"[] DEFAULT NULL::"text"[], "p_attributes" "jsonb" DEFAULT NULL::"jsonb", "p_price_min" numeric DEFAULT NULL::numeric, "p_price_max" numeric DEFAULT NULL::numeric, "p_search_query" "text" DEFAULT NULL::"text", "p_has_discount" boolean DEFAULT NULL::boolean, "p_collection_slug" "text" DEFAULT NULL::"text") RETURNS json
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_result json;
BEGIN
    IF p_conditions = '{}'::text[] THEN p_conditions := NULL; END IF;
    IF p_storage = '{}'::text[] THEN p_storage := NULL; END IF;
    IF p_filter_colors = '{}'::text[] THEN p_filter_colors := NULL; END IF;
    IF p_filter_categories = '{}'::text[] THEN p_filter_categories := NULL; END IF;
    IF p_filter_brands = '{}'::text[] THEN p_filter_brands := NULL; END IF;

    IF p_attributes IS NOT NULL AND jsonb_typeof(p_attributes) != 'object' THEN
        RAISE EXCEPTION 'p_attributes must be a JSON object';
    END IF;

    WITH
    filtered AS (
        SELECT plp.*
        FROM public.vw_storefront_plp plp
        WHERE
          (p_price_min IS NULL OR plp.price_max >= p_price_min)
          AND (p_price_max IS NULL OR plp.price_min <= p_price_max)
          AND (
              p_collection_slug IS NULL
              OR plp.product_id IN (SELECT public.collection_product_ids(p_collection_slug))
          )
          AND (p_search_query IS NULL OR plp.product_id IN (
              SELECT id FROM public.products
              WHERE fts @@ websearch_to_tsquery('english', p_search_query)
          ))
          AND (p_conditions IS NULL OR plp.conditions && p_conditions)
          AND (p_storage IS NULL OR EXISTS (
              SELECT 1 FROM public.product_variants pv
              WHERE pv.product_id = plp.product_id AND pv.storage = ANY(p_storage)
          ))
          AND (p_filter_colors IS NULL OR EXISTS (
              SELECT 1 FROM public.product_variants pv
              JOIN public.color_dictionary cd ON pv.color = cd.name
              WHERE pv.product_id = plp.product_id AND cd.family = ANY(p_filter_colors)
          ))
          AND (p_category_slug IS NULL OR plp.category_slug = p_category_slug)
          AND (p_filter_categories IS NULL OR plp.category_slug = ANY(p_filter_categories))
          AND (p_filter_brands IS NULL OR plp.brand_slug = ANY(p_filter_brands))
          AND (
              p_has_discount IS NULL
              OR (p_has_discount = true AND plp.discount_badge IS NOT NULL)
              OR (p_has_discount = false AND plp.discount_badge IS NULL)
          )
          AND (
              p_attributes IS NULL OR p_attributes = '{}'::jsonb
              OR NOT EXISTS (
                  SELECT 1 FROM jsonb_each(p_attributes) kv
                  LEFT JOIN public.attributes a ON a.code = kv.key
                  WHERE a.id IS NULL OR NOT EXISTS (
                      SELECT 1 FROM jsonb_array_elements_text(kv.value) val
                      JOIN public.product_attribute_values pav
                        ON pav.product_id = plp.product_id
                       AND pav.attribute_id = a.id
                      LEFT JOIN public.attribute_options ao ON pav.option_id = ao.id
                      WHERE COALESCE(ao.option_value, pav.text_value) = val
                  )
              )
          )
    ),
    condition_counts AS (
        SELECT unnest(f.conditions) AS val, count(*)::int AS cnt
        FROM filtered f
        GROUP BY val
    ),
    storage_counts AS (
        SELECT pv.storage AS val, count(DISTINCT f.product_id)::int AS cnt
        FROM filtered f
        JOIN public.product_variants pv ON pv.product_id = f.product_id
        GROUP BY pv.storage
    ),
    color_family_counts AS (
        SELECT cd.family AS val,
               count(DISTINCT f.product_id)::int AS cnt,
               (array_agg(cd.hex_code ORDER BY cd.hex_code))[1] AS hex_code,
               (array_agg(cd.is_light ORDER BY cd.hex_code))[1] AS is_light
        FROM filtered f
        JOIN public.product_variants pv ON pv.product_id = f.product_id
        JOIN public.color_dictionary cd ON pv.color = cd.name
        GROUP BY cd.family
    ),
    brand_counts AS (
        SELECT f.brand_slug AS val, f.brand_name, count(*)::int AS cnt
        FROM filtered f
        WHERE f.brand_slug IS NOT NULL
        GROUP BY f.brand_slug, f.brand_name
    ),
    category_counts AS (
        SELECT f.category_slug AS val, f.category_name AS cat_name, count(*)::int AS cnt
        FROM filtered f
        WHERE f.category_slug IS NOT NULL
        GROUP BY f.category_slug, f.category_name
    ),
    attribute_counts AS (
        -- product_attribute_values is keyed by product (FK -> products.id), so
        -- join directly on the PLP product id (no product_variants bridge).
        SELECT a.code AS attr_code, COALESCE(ao.option_value, pav.text_value) AS attr_value, count(DISTINCT f.product_id)::int AS cnt
        FROM filtered f
        JOIN public.product_attribute_values pav ON pav.product_id = f.product_id
        JOIN public.attributes a ON pav.attribute_id = a.id AND a.is_filterable = true
        LEFT JOIN public.attribute_options ao ON pav.option_id = ao.id
        GROUP BY a.code, COALESCE(ao.option_value, pav.text_value)
    ),
    discount_status_counts AS (
        SELECT
            CASE WHEN f.discount_badge IS NOT NULL THEN 'true' ELSE 'false' END AS val,
            count(*)::int AS cnt
        FROM filtered f
        GROUP BY val
    ),
    price_stats AS (
        SELECT
            COALESCE(MIN(f.price_min), 0) AS min_price,
            COALESCE(MAX(f.price_max), 0) AS max_price
        FROM filtered f
    ),
    total_count AS (
        SELECT count(*)::int AS cnt FROM filtered f
    ),
    agg_conditions AS (
        SELECT COALESCE(jsonb_object_agg(val, cnt), '{}'::jsonb) AS j FROM condition_counts
    ),
    agg_storages AS (
        SELECT COALESCE(jsonb_object_agg(val, cnt), '{}'::jsonb) AS j FROM storage_counts
    ),
    agg_colors AS (
        SELECT COALESCE(
            jsonb_object_agg(val, jsonb_build_object('count', cnt, 'hex_code', hex_code, 'is_light', is_light)),
            '{}'::jsonb
        ) AS j FROM color_family_counts
    ),
    agg_brands AS (
        SELECT COALESCE(
            jsonb_object_agg(val, jsonb_build_object('name', brand_name, 'count', cnt)),
            '{}'::jsonb
        ) AS j FROM brand_counts
    ),
    agg_categories AS (
        SELECT COALESCE(
            jsonb_object_agg(val, jsonb_build_object('name', cat_name, 'count', cnt)),
            '{}'::jsonb
        ) AS j FROM category_counts
    ),
    agg_attributes AS (
        SELECT COALESCE(
            jsonb_object_agg(attr_code, facet_vals),
            '{}'::jsonb
        ) AS j
        FROM (
            SELECT attr_code, jsonb_object_agg(attr_value, cnt) AS facet_vals
            FROM attribute_counts
            GROUP BY attr_code
        ) t
    ),
    agg_discount_status AS (
        SELECT COALESCE(jsonb_object_agg(val, cnt), '{}'::jsonb) AS j FROM discount_status_counts
    )
    SELECT json_build_object(
        'conditions',      (SELECT j FROM agg_conditions),
        'storages',        (SELECT j FROM agg_storages),
        'colors',          (SELECT j FROM agg_colors),
        'brands',          (SELECT j FROM agg_brands),
        'categories',      (SELECT j FROM agg_categories),
        'attributes',      (SELECT j FROM agg_attributes),
        'discount_status', (SELECT j FROM agg_discount_status),
        'price_range',     (SELECT jsonb_build_object('min', min_price, 'max', max_price) FROM price_stats),
        'total',           (SELECT cnt FROM total_count)
    ) INTO v_result;

    RETURN v_result;
END;
$$;


ALTER FUNCTION "public"."get_facet_counts"("p_category_slug" "text", "p_filter_categories" "text"[], "p_filter_brands" "text"[], "p_filter_colors" "text"[], "p_conditions" "text"[], "p_storage" "text"[], "p_attributes" "jsonb", "p_price_min" numeric, "p_price_max" numeric, "p_search_query" "text", "p_has_discount" boolean, "p_collection_slug" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_filtered_products"("p_category_slug" "text" DEFAULT NULL::"text", "p_filter_categories" "text"[] DEFAULT NULL::"text"[], "p_filter_brands" "text"[] DEFAULT NULL::"text"[], "p_filter_colors" "text"[] DEFAULT NULL::"text"[], "p_conditions" "text"[] DEFAULT NULL::"text"[], "p_storage" "text"[] DEFAULT NULL::"text"[], "p_attributes" "jsonb" DEFAULT NULL::"jsonb", "p_price_min" numeric DEFAULT NULL::numeric, "p_price_max" numeric DEFAULT NULL::numeric, "p_has_discount" boolean DEFAULT NULL::boolean, "p_sort" "text" DEFAULT 'newest'::"text", "p_limit" integer DEFAULT 25, "p_offset" integer DEFAULT 0, "p_search_query" "text" DEFAULT NULL::"text", "p_collection_slug" "text" DEFAULT NULL::"text") RETURNS TABLE("product_id" "uuid", "product_name" "text", "product_slug" "text", "product_images" "text"[], "brand_name" "text", "brand_slug" "text", "category_name" "text", "category_slug" "text", "price_min" numeric, "price_max" numeric, "offer_count" bigint, "conditions" "text"[], "representative_price" numeric, "discount_badge" "text", "in_stock" boolean)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
    IF p_conditions = '{}'::text[] THEN p_conditions := NULL; END IF;
    IF p_storage = '{}'::text[] THEN p_storage := NULL; END IF;
    IF p_filter_colors = '{}'::text[] THEN p_filter_colors := NULL; END IF;
    IF p_filter_categories = '{}'::text[] THEN p_filter_categories := NULL; END IF;
    IF p_filter_brands = '{}'::text[] THEN p_filter_brands := NULL; END IF;

    IF p_attributes IS NOT NULL AND jsonb_typeof(p_attributes) != 'object' THEN
        RAISE EXCEPTION 'p_attributes must be a JSON object';
    END IF;

    p_limit := LEAST(GREATEST(p_limit, 1), 100);
    p_offset := GREATEST(p_offset, 0);

    RETURN QUERY
    SELECT
        plp.product_id,
        plp.product_name,
        plp.product_slug,
        plp.product_images,
        plp.brand_name,
        plp.brand_slug,
        plp.category_name,
        plp.category_slug,
        plp.price_min,
        plp.price_max,
        plp.offer_count,
        plp.conditions,
        plp.representative_price,
        plp.discount_badge,
        plp.in_stock
    FROM public.vw_storefront_plp plp
    WHERE
      (p_price_min IS NULL OR plp.price_max >= p_price_min)
      AND (p_price_max IS NULL OR plp.price_min <= p_price_max)
      AND (
          p_collection_slug IS NULL
          OR plp.product_id IN (SELECT public.collection_product_ids(p_collection_slug))
      )
      AND (
          p_search_query IS NULL
          OR plp.product_id IN (
              SELECT id FROM public.products
              WHERE fts @@ websearch_to_tsquery('english', p_search_query)
          )
      )
      AND (
          p_conditions IS NULL
          OR plp.conditions && p_conditions
      )
      AND (
          p_storage IS NULL
          OR EXISTS (
              SELECT 1 FROM public.product_variants pv
              WHERE pv.product_id = plp.product_id
                AND pv.storage = ANY(p_storage)
          )
      )
      AND (
          p_filter_colors IS NULL
          OR EXISTS (
              SELECT 1
              FROM public.product_variants pv
              JOIN public.color_dictionary cd ON pv.color = cd.name
              WHERE pv.product_id = plp.product_id
                AND cd.family = ANY(p_filter_colors)
          )
      )
      AND (
          p_category_slug IS NULL
          OR plp.category_slug = p_category_slug
      )
      AND (
          p_filter_categories IS NULL
          OR plp.category_slug = ANY(p_filter_categories)
      )
      AND (
          p_filter_brands IS NULL
          OR plp.brand_slug = ANY(p_filter_brands)
      )
      AND (
          p_has_discount IS NULL
          OR (p_has_discount = true AND plp.discount_badge IS NOT NULL)
          OR (p_has_discount = false AND plp.discount_badge IS NULL)
      )
      AND (
          p_attributes IS NULL
          OR p_attributes = '{}'::jsonb
          OR NOT EXISTS (
              SELECT 1
              FROM jsonb_each(p_attributes) kv
              LEFT JOIN public.attributes a ON a.code = kv.key
              WHERE a.id IS NULL OR NOT EXISTS (
                  SELECT 1
              FROM jsonb_array_elements_text(kv.value) val
              JOIN public.product_attribute_values pav
                ON pav.product_id = plp.product_id
                   AND pav.attribute_id = a.id
                  LEFT JOIN public.attribute_options ao
                    ON pav.option_id = ao.id
                  WHERE COALESCE(ao.option_value, pav.text_value) = val
              )
          )
      )
    ORDER BY
        CASE WHEN p_sort = 'price-asc'  THEN plp.representative_price END ASC,
        CASE WHEN p_sort = 'price-desc' THEN plp.representative_price END DESC,
        CASE WHEN p_sort = 'newest'     THEN plp.product_id      END DESC,
        plp.product_id DESC
    LIMIT p_limit
    OFFSET p_offset;
END;
$$;


ALTER FUNCTION "public"."get_filtered_products"("p_category_slug" "text", "p_filter_categories" "text"[], "p_filter_brands" "text"[], "p_filter_colors" "text"[], "p_conditions" "text"[], "p_storage" "text"[], "p_attributes" "jsonb", "p_price_min" numeric, "p_price_max" numeric, "p_has_discount" boolean, "p_sort" "text", "p_limit" integer, "p_offset" integer, "p_search_query" "text", "p_collection_slug" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_or_create_bag"("p_user_id" "uuid" DEFAULT NULL::"uuid", "p_session_id" "text" DEFAULT NULL::"text", "p_bag_type" "public"."bag_type" DEFAULT 'standard'::"public"."bag_type") RETURNS "jsonb"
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
$$;


ALTER FUNCTION "public"."get_or_create_bag"("p_user_id" "uuid", "p_session_id" "text", "p_bag_type" "public"."bag_type") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_pdp_data"("p_slug" "text") RETURNS "jsonb"
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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
$$;


ALTER FUNCTION "public"."get_pdp_data"("p_slug" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_search_suggestions"("p_query" "text") RETURNS TABLE("id" "uuid", "name" "text", "slug" "text", "image" "text")
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
    SELECT p.id, p.name, p.slug, public.asset_url(COALESCE((SELECT pv.images[1] FROM public.product_variants pv WHERE pv.product_id = p.id AND pv.is_active = true AND pv.images[1] IS NOT NULL LIMIT 1), 'products/generic/default.webp')) AS image
    FROM public.products p
    WHERE p.is_active = true
      AND p.fts @@ websearch_to_tsquery('english', p_query)
    LIMIT 5;
$$;


ALTER FUNCTION "public"."get_search_suggestions"("p_query" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_top_brands"("limit_count" integer DEFAULT 6) RETURNS TABLE("id" "uuid", "name" "text", "slug" "text", "logo" "text", "website" "text", "is_active" boolean, "sort_order" integer, "created_at" timestamp with time zone, "updated_at" timestamp with time zone)
    LANGUAGE "sql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
    SELECT b.id, b.name, b.slug, public.asset_url(b.logo) AS logo, b.website, b.is_active, b.sort_order, b.created_at, b.updated_at
    FROM public.brands b
    JOIN public.products p ON b.id = p.brand_id
    JOIN public.product_variants pv ON p.id = pv.product_id
    JOIN public.offers o ON pv.id = o.variant_id
    WHERE b.is_active = true
      AND o.status = 'active'::public.offer_status
      AND o.quantity > 0
      AND pv.is_active = true
      AND p.is_active = true
    GROUP BY b.id
    ORDER BY COUNT(o.id) DESC
    LIMIT limit_count;
$$;


ALTER FUNCTION "public"."get_top_brands"("limit_count" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  INSERT INTO public.profiles (id, first_name, last_name, email, role, is_active)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'first_name',
    NEW.raw_user_meta_data->>'last_name',
    NEW.email,
    'customer'::public.user_role,
    true
  );
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_order_payment_state_transition"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
    -- When payment_metadata is newly attached, automatically transition status to 'processing'
    IF NEW.payment_metadata IS NOT NULL AND OLD.payment_metadata IS NULL AND NEW.status = 'payment_due'::public.order_status THEN
        NEW.status := 'processing'::public.order_status;
    END IF;
    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."handle_order_payment_state_transition"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."increment_discount_uses_on_order"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_discount record;
BEGIN
    IF NEW.discount_id IS NULL THEN
        RETURN NEW;
    END IF;

    SELECT id, is_active, current_uses, max_uses, starts_at, valid_through, minimum_order_value
    INTO v_discount
    FROM public.discounts
    WHERE id = NEW.discount_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Discount with ID % not found', NEW.discount_id;
    END IF;

    IF NOT v_discount.is_active THEN
        RAISE EXCEPTION 'Discount code is currently inactive';
    END IF;

    IF now() < v_discount.starts_at THEN
        RAISE EXCEPTION 'Discount has not started yet (scheduled to start at %)', v_discount.starts_at;
    END IF;

    IF v_discount.valid_through IS NOT NULL AND now() > v_discount.valid_through THEN
        RAISE EXCEPTION 'Discount has expired (expired at %)', v_discount.valid_through;
    END IF;

    IF v_discount.max_uses IS NOT NULL AND v_discount.current_uses >= v_discount.max_uses THEN
        RAISE EXCEPTION 'Discount utilization limit has been reached';
    END IF;

    IF NEW.subtotal_amount < v_discount.minimum_order_value THEN
        RAISE EXCEPTION 'Order subtotal (%) is below the minimum required order value (%) for this discount',
            NEW.subtotal_amount, v_discount.minimum_order_value;
    END IF;

    UPDATE public.discounts
    SET current_uses = current_uses + 1,
        updated_at = now()
    WHERE id = NEW.discount_id;

    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."increment_discount_uses_on_order"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_admin"() RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_active = true
  );
END;
$$;


ALTER FUNCTION "public"."is_admin"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."offer_image_urls"("p_offer_images" "text"[], "p_variant_images" "text"[], "p_product_image" "text") RETURNS "text"[]
    LANGUAGE "sql" IMMUTABLE PARALLEL SAFE
    AS $$
    SELECT public.asset_urls(COALESCE(
        NULLIF(p_offer_images, '{}'::text[]),
        NULLIF(p_variant_images, '{}'::text[]),
        NULLIF(ARRAY[p_product_image]::text[], ARRAY[''::text]),
        ARRAY['products/generic/default.webp'::text]
    ))
$$;


ALTER FUNCTION "public"."offer_image_urls"("p_offer_images" "text"[], "p_variant_images" "text"[], "p_product_image" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."protect_profiles_privileged_columns"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN
  IF (OLD.role IS DISTINCT FROM NEW.role OR OLD.is_active IS DISTINCT FROM NEW.is_active) THEN
    IF NOT public.is_admin() THEN
      RAISE EXCEPTION 'You are not allowed to update privileged profile columns.';
    END if;
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."protect_profiles_privileged_columns"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."reduce_stock_on_order_conversion"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_item record;
    v_offer_record record;
BEGIN
    FOR v_item IN
        SELECT oi.offer_id, oi.quantity
        FROM public.order_items oi
        WHERE oi.order_id = NEW.id
    LOOP
        SELECT id, quantity, offer_type
        INTO v_offer_record
        FROM public.offers
        WHERE id = v_item.offer_id
          AND status = 'active'::public.offer_status;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Offer with ID % is not active in the storefront', v_item.offer_id;
        END IF;

        -- Only standard offers carry physical stock; preorder/affiliate/offsite
        -- are not Pedie-stocked and skip stock validation + decrement entirely.
        IF v_offer_record.offer_type = 'standard'::public.offer_type THEN
            IF v_offer_record.quantity <= 0 THEN
                RAISE EXCEPTION 'Offer with ID % is out of stock', v_item.offer_id;
            END IF;
            IF v_offer_record.quantity < v_item.quantity THEN
                RAISE EXCEPTION 'Insufficient inventory for offer %. Requested: %, Available: %',
                    v_item.offer_id, v_item.quantity, v_offer_record.quantity;
            END IF;
            UPDATE public.offers
            SET quantity = quantity - v_item.quantity, updated_at = now()
            WHERE id = v_item.offer_id;
        END IF;
    END LOOP;

    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."reduce_stock_on_order_conversion"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."remove_bag_item"("p_order_item_id" "uuid", "p_session_id" "text" DEFAULT NULL::"text") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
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
$$;


ALTER FUNCTION "public"."remove_bag_item"("p_order_item_id" "uuid", "p_session_id" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."restore_stock_on_order_cancel"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_item record;
    v_offer_type public.offer_type;
BEGIN
    IF OLD.status IN ('cancelled'::public.order_status, 'refunded'::public.order_status) THEN
        RETURN NEW;
    END IF;

    IF NEW.status IN ('cancelled'::public.order_status, 'refunded'::public.order_status) THEN
        FOR v_item IN
            SELECT offer_id, quantity
            FROM public.order_items
            WHERE order_id = NEW.id
            FOR UPDATE
        LOOP
            SELECT offer_type INTO v_offer_type FROM public.offers WHERE id = v_item.offer_id;
            -- Only restore stock for standard offers (the only type that decremented it).
            IF v_offer_type = 'standard'::public.offer_type THEN
                UPDATE public.offers
                SET quantity = quantity + v_item.quantity, updated_at = now()
                WHERE id = v_item.offer_id;
            END IF;
        END LOOP;
    END IF;

    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."restore_stock_on_order_cancel"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."rls_auto_enable"() RETURNS "event_trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'pg_catalog'
    AS $$
DECLARE
  cmd record;
BEGIN
  FOR cmd IN
    SELECT *
    FROM pg_event_trigger_ddl_commands()
    WHERE command_tag IN ('CREATE TABLE', 'CREATE TABLE AS', 'SELECT INTO')
      AND object_type IN ('table','partitioned table')
  LOOP
     IF cmd.schema_name IS NOT NULL AND cmd.schema_name IN ('public') AND cmd.schema_name NOT IN ('pg_catalog','information_schema') AND cmd.schema_name NOT LIKE 'pg_toast%' AND cmd.schema_name NOT LIKE 'pg_temp%' THEN
      BEGIN
        EXECUTE format('alter table if exists %s enable row level security', cmd.object_identity);
        RAISE LOG 'rls_auto_enable: enabled RLS on %', cmd.object_identity;
      EXCEPTION
        WHEN OTHERS THEN
          RAISE LOG 'rls_auto_enable: failed to enable RLS on %', cmd.object_identity;
      END;
     ELSE
        RAISE LOG 'rls_auto_enable: skip % (either system schema or not in enforced list: %.)', cmd.object_identity, cmd.schema_name;
     END IF;
  END LOOP;
END;
$$;


ALTER FUNCTION "public"."rls_auto_enable"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."session_id"() RETURNS "text"
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
BEGIN
  RETURN nullif(
    current_setting('request.headers', true)::json->>'x-store-session',
    ''
  );
EXCEPTION
  WHEN OTHERS THEN
    RETURN NULL;
END;
$$;


ALTER FUNCTION "public"."session_id"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_current_timestamp_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO 'public'
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."set_current_timestamp_updated_at"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."url_encode"("p_input" "text") RETURNS "text"
    LANGUAGE "sql" IMMUTABLE
    AS $$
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
$$;


ALTER FUNCTION "public"."url_encode"("p_input" "text") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."validate_active_order_item_stock"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO 'public'
    AS $$
DECLARE
    v_offer record;
    v_order_status public.order_status;
BEGIN
    SELECT status INTO v_order_status
    FROM public.orders WHERE id = NEW.order_id;

    IF v_order_status IS DISTINCT FROM 'bag'::public.order_status THEN
        RAISE EXCEPTION 'Cannot modify items on a non-active order (current status: %)', v_order_status;
    END IF;

    SELECT quantity, status, offer_type
    INTO v_offer
    FROM public.offers WHERE id = NEW.offer_id FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Offer with ID % not found', NEW.offer_id;
    END IF;

    IF v_offer.status <> 'active'::public.offer_status THEN
        RAISE EXCEPTION 'Offer is not active';
    END IF;

    -- Only standard offers track physical stock; preorder/affiliate/offsite
    -- are not Pedie-stocked and skip the quantity clamp entirely.
    IF v_offer.offer_type = 'standard'::public.offer_type THEN
        IF NEW.quantity > v_offer.quantity THEN
            NEW.quantity := v_offer.quantity;
        END IF;
    END IF;

    RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."validate_active_order_item_stock"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."whatsapp_offer_url"("p_product_name" "text", "p_variant" "text", "p_sku" "text", "p_slug" "text") RETURNS "text"
    LANGUAGE "sql" STABLE
    SET "search_path" TO 'public'
    AS $$
    SELECT 'https://wa.me/'
        || (SELECT value FROM public.store_config WHERE key = 'whatsapp_number')
        || '?text='
        || public.url_encode(
            'Hi Pedie, I''m interested in ' || p_product_name
            || COALESCE(' — ' || NULLIF(p_variant, ''), '')
            || COALESCE(' (' || NULLIF(p_sku, '') || ')', '')
            || '. https://pedie.tech/products/' || p_slug
        );
$$;


ALTER FUNCTION "public"."whatsapp_offer_url"("p_product_name" "text", "p_variant" "text", "p_sku" "text", "p_slug" "text") OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."attribute_options" (
    "id" "uuid" DEFAULT "public"."gen_random_uuid_v7"() NOT NULL,
    "attribute_id" "uuid" NOT NULL,
    "option_value" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."attribute_options" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."attributes" (
    "id" "uuid" DEFAULT "public"."gen_random_uuid_v7"() NOT NULL,
    "code" "text" NOT NULL,
    "name" "text" NOT NULL,
    "is_filterable" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."attributes" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."brands" (
    "id" "uuid" DEFAULT "public"."gen_random_uuid_v7"() NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "logo" "text" DEFAULT ''::"text" NOT NULL,
    "website" "text" DEFAULT ''::"text" NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "brands_slug_check" CHECK (("slug" <> ''::"text"))
);


ALTER TABLE "public"."brands" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."categories" (
    "id" "uuid" DEFAULT "public"."gen_random_uuid_v7"() NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "description" "text" DEFAULT ''::"text" NOT NULL,
    "image" "text" DEFAULT ''::"text" NOT NULL,
    "parent_id" "uuid",
    "is_active" boolean DEFAULT true NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "show_in_nav" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "categories_slug_check" CHECK (("slug" <> ''::"text"))
);


ALTER TABLE "public"."categories" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."collection_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "collection_id" "uuid" NOT NULL,
    "product_id" "uuid" NOT NULL,
    "display_order" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."collection_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."collections" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "title" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "description" "text",
    "type" "public"."collection_type" DEFAULT 'manual'::"public"."collection_type" NOT NULL,
    "placement" "text" DEFAULT 'homepage'::"text" NOT NULL,
    "display_order" integer DEFAULT 0 NOT NULL,
    "max_items" integer DEFAULT 12,
    "is_active" boolean DEFAULT true NOT NULL,
    "auto_rules" "jsonb",
    "starts_at" timestamp with time zone,
    "ends_at" timestamp with time zone,
    "show_timer" boolean DEFAULT false NOT NULL,
    "badge_text" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."collections" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."color_dictionary" (
    "name" "text" NOT NULL,
    "hex_code" "text" NOT NULL,
    "family" "text" NOT NULL,
    "is_light" boolean DEFAULT false NOT NULL
);


ALTER TABLE "public"."color_dictionary" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."discounts" (
    "id" "uuid" DEFAULT "public"."gen_random_uuid_v7"() NOT NULL,
    "name" "text" NOT NULL,
    "discount_code" "text",
    "discount_type" "text" NOT NULL,
    "discount_value" numeric(12,2) NOT NULL,
    "valid_from" timestamp with time zone DEFAULT "now"() NOT NULL,
    "valid_through" timestamp with time zone,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "minimum_order_value" numeric(12,2) DEFAULT 0.00,
    "current_uses" integer DEFAULT 0,
    "max_uses" integer,
    "starts_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "check_discounts_date_order" CHECK ((("valid_through" IS NULL) OR ("valid_through" > "valid_from"))),
    CONSTRAINT "check_discounts_percentage_limit" CHECK ((("discount_type" <> 'percentage'::"text") OR ("discount_value" <= (100)::numeric))),
    CONSTRAINT "discounts_discount_type_check" CHECK (("discount_type" = ANY (ARRAY['percentage'::"text", 'fixed'::"text"]))),
    CONSTRAINT "discounts_discount_value_check" CHECK (("discount_value" > (0)::numeric))
);


ALTER TABLE "public"."discounts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."offer_discounts" (
    "offer_id" "uuid" NOT NULL,
    "discount_id" "uuid" NOT NULL
);


ALTER TABLE "public"."offer_discounts" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."offers" (
    "id" "uuid" DEFAULT "public"."gen_random_uuid_v7"() NOT NULL,
    "sku" "text" NOT NULL,
    "variant_id" "uuid" NOT NULL,
    "condition" "public"."condition_grade" DEFAULT 'good'::"public"."condition_grade" NOT NULL,
    "battery_health" integer,
    "landed_cost" numeric(12,2),
    "list_price" numeric(12,2) NOT NULL,
    "price" numeric(12,2) DEFAULT 0.00 NOT NULL,
    "msrp" numeric(12,2),
    "images" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "quantity" integer DEFAULT 0 NOT NULL,
    "offer_type" "public"."offer_type" DEFAULT 'standard'::"public"."offer_type" NOT NULL,
    "metadata" "jsonb" DEFAULT '{}'::"jsonb",
    "includes" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "source" "text" DEFAULT ''::"text" NOT NULL,
    "source_url" "text" DEFAULT ''::"text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "status" "public"."offer_status" DEFAULT 'active'::"public"."offer_status",
    CONSTRAINT "chk_enforce_landed_cost_on_active" CHECK ((("status" <> 'active'::"public"."offer_status") OR ("landed_cost" IS NOT NULL))),
    CONSTRAINT "offers_battery_health_check" CHECK ((("battery_health" >= 0) AND ("battery_health" <= 100))),
    CONSTRAINT "offers_landed_cost_check" CHECK (("landed_cost" >= (0)::numeric)),
    CONSTRAINT "offers_list_price_check" CHECK (("list_price" >= (0)::numeric)),
    CONSTRAINT "offers_msrp_check" CHECK (("msrp" >= (0)::numeric)),
    CONSTRAINT "offers_price_check" CHECK (("price" >= (0)::numeric)),
    CONSTRAINT "offers_quantity_check" CHECK (("quantity" >= 0))
);


ALTER TABLE "public"."offers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."order_items" (
    "id" "uuid" DEFAULT "public"."gen_random_uuid_v7"() NOT NULL,
    "order_id" "uuid" NOT NULL,
    "offer_id" "uuid" NOT NULL,
    "quantity" integer NOT NULL,
    "unit_price" numeric(12,2) DEFAULT 0.00 NOT NULL,
    "total_price" numeric(12,2) GENERATED ALWAYS AS (("unit_price" * ("quantity")::numeric)) STORED,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "check_order_items_total_price_non_negative" CHECK (("total_price" >= (0)::numeric)),
    CONSTRAINT "order_items_quantity_check" CHECK (("quantity" > 0)),
    CONSTRAINT "order_items_unit_price_check" CHECK (("unit_price" >= (0)::numeric))
);


ALTER TABLE "public"."order_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."orders" (
    "id" "uuid" DEFAULT "public"."gen_random_uuid_v7"() NOT NULL,
    "order_number" "text",
    "user_id" "uuid",
    "sid" "text",
    "contact_email" "text",
    "contact_phone" "text",
    "billing_address" "jsonb",
    "shipping_address" "jsonb",
    "discount_id" "uuid",
    "discount_code" "text",
    "currency" character varying(3) DEFAULT 'KES'::character varying NOT NULL,
    "subtotal_amount" numeric(12,2) DEFAULT 0.00 NOT NULL,
    "discount_amount" numeric(12,2) DEFAULT 0.00 NOT NULL,
    "shipping_amount" numeric(12,2) DEFAULT 0.00 NOT NULL,
    "amount_due_now" numeric(12,2) DEFAULT 0.00 NOT NULL,
    "total_amount" numeric(12,2) DEFAULT 0.00 NOT NULL,
    "status" "public"."order_status" DEFAULT 'bag'::"public"."order_status" NOT NULL,
    "payment_method" "public"."payment_method",
    "gateway_transaction_id" "text",
    "payment_metadata" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "bag_type" "public"."bag_type" DEFAULT 'standard'::"public"."bag_type" NOT NULL,
    "balance_due" numeric DEFAULT 0 NOT NULL,
    "kes_usd_rate" numeric(12,2) DEFAULT 130.00,
    "gateway_currency" "text" DEFAULT 'USD'::"text",
    "gateway_amount" numeric(12,2) GENERATED ALWAYS AS (
CASE
    WHEN ("gateway_currency" = 'KES'::"text") THEN "amount_due_now"
    WHEN (("kes_usd_rate" IS NULL) OR ("kes_usd_rate" = (0)::numeric)) THEN NULL::numeric
    ELSE "round"(("amount_due_now" / "kes_usd_rate"), 2)
END) STORED,
    CONSTRAINT "orders_currency_check" CHECK ((("currency")::"text" = ANY ((ARRAY['KES'::character varying, 'USD'::character varying])::"text"[]))),
    CONSTRAINT "orders_deposit_amount_check" CHECK (("amount_due_now" >= (0)::numeric)),
    CONSTRAINT "orders_discount_amount_check" CHECK (("discount_amount" >= (0)::numeric)),
    CONSTRAINT "orders_owner_required" CHECK ((("user_id" IS NOT NULL) OR ("sid" IS NOT NULL))),
    CONSTRAINT "orders_shipping_amount_check" CHECK (("shipping_amount" >= (0)::numeric)),
    CONSTRAINT "orders_subtotal_amount_check" CHECK (("subtotal_amount" >= (0)::numeric)),
    CONSTRAINT "orders_total_amount_check" CHECK (("total_amount" >= (0)::numeric))
);


ALTER TABLE "public"."orders" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."postal_addresses" (
    "id" "uuid" DEFAULT "public"."gen_random_uuid_v7"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "address_type" "text" DEFAULT 'shipping'::"text" NOT NULL,
    "recipient_name" "text" NOT NULL,
    "recipient_phone" "text" NOT NULL,
    "alternative_phone" "text" DEFAULT ''::"text" NOT NULL,
    "county" "text" NOT NULL,
    "city_or_town" "text" NOT NULL,
    "estate_or_suburb" "text" NOT NULL,
    "road_or_street" "text" DEFAULT ''::"text" NOT NULL,
    "building_name" "text" NOT NULL,
    "house_or_office_number" "text" NOT NULL,
    "landmark" "text" NOT NULL,
    "is_default" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "postal_addresses_address_type_check" CHECK (("address_type" = ANY (ARRAY['billing'::"text", 'shipping'::"text", 'other'::"text"])))
);


ALTER TABLE "public"."postal_addresses" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."product_attribute_values" (
    "id" "uuid" DEFAULT "public"."gen_random_uuid_v7"() NOT NULL,
    "product_id" "uuid" NOT NULL,
    "attribute_id" "uuid" NOT NULL,
    "option_id" "uuid",
    "text_value" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "check_option_or_text_value" CHECK (((("option_id" IS NOT NULL) AND ("text_value" IS NULL)) OR (("option_id" IS NULL) AND ("text_value" IS NOT NULL))))
);


ALTER TABLE "public"."product_attribute_values" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."product_categories" (
    "product_id" "uuid" NOT NULL,
    "category_id" "uuid" NOT NULL,
    "is_primary" boolean DEFAULT false NOT NULL
);


ALTER TABLE "public"."product_categories" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."product_variants" (
    "id" "uuid" DEFAULT "public"."gen_random_uuid_v7"() NOT NULL,
    "product_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "storage" "text" DEFAULT 'N/A'::"text" NOT NULL,
    "color" "text" DEFAULT 'N/A'::"text" NOT NULL,
    "seo_title" "text",
    "seo_description" "text",
    "images" "text"[] DEFAULT '{}'::"text"[] NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "product_variants_slug_check" CHECK (("slug" <> ''::"text")),
    CONSTRAINT "product_variants_storage_no_spaces" CHECK (("storage" !~ ' [KMGT]B$'::"text"))
);


ALTER TABLE "public"."product_variants" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."products" (
    "id" "uuid" DEFAULT "public"."gen_random_uuid_v7"() NOT NULL,
    "brand_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "description" "text" DEFAULT ''::"text" NOT NULL,
    "image" "text" DEFAULT ''::"text" NOT NULL,
    "average_rating" numeric DEFAULT 0 NOT NULL,
    "review_count" integer DEFAULT 0 NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "fts" "tsvector" GENERATED ALWAYS AS ("to_tsvector"('"english"'::"regconfig", ((COALESCE("name", ''::"text") || ' '::"text") || COALESCE("description", ''::"text")))) STORED,
    "embedding" "extensions"."vector"(1536),
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "products_average_rating_check" CHECK ((("average_rating" >= (0)::numeric) AND ("average_rating" <= (5)::numeric))),
    CONSTRAINT "products_review_count_check" CHECK (("review_count" >= 0)),
    CONSTRAINT "products_slug_check" CHECK (("slug" <> ''::"text"))
);


ALTER TABLE "public"."products" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "first_name" "text" DEFAULT ''::"text" NOT NULL,
    "last_name" "text" DEFAULT ''::"text" NOT NULL,
    "email" "text" DEFAULT ''::"text" NOT NULL,
    "phone" "text" DEFAULT ''::"text" NOT NULL,
    "avatar_url" "text" DEFAULT ''::"text" NOT NULL,
    "role" "public"."user_role" DEFAULT 'customer'::"public"."user_role" NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "last_login_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "chk_profiles_phone_no_whitespace" CHECK (("phone" = "btrim"("phone")))
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."reviews" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "product_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "rating" integer NOT NULL,
    "title" "text",
    "body" "text",
    "status" "text" DEFAULT 'pending'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "chk_reviews_rating_range" CHECK ((("rating" >= 1) AND ("rating" <= 5))),
    CONSTRAINT "chk_reviews_status_values" CHECK (("status" = ANY (ARRAY['pending'::"text", 'approved'::"text", 'rejected'::"text"])))
);


ALTER TABLE "public"."reviews" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."store_config" (
    "key" "text" NOT NULL,
    "value" "text" NOT NULL,
    "description" "text",
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."store_config" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."vw_admin_inventory_grid" WITH ("security_invoker"='true') AS
 SELECT "p"."id" AS "product_id",
    "p"."name" AS "group_name",
    "p"."slug" AS "group_slug",
    "p"."is_active",
    ("count"(DISTINCT "pv"."id"))::integer AS "total_variants",
    ("count"("o"."id"))::integer AS "total_offers",
    (COALESCE("sum"("o"."quantity"), (0)::bigint))::integer AS "total_physical_stock",
    COALESCE("sum"(("o"."landed_cost" * ("o"."quantity")::numeric)), (0)::numeric) AS "total_capital_invested",
    "min"("o"."list_price") AS "min_checkout_price",
    "max"("o"."list_price") AS "max_checkout_price"
   FROM (("public"."products" "p"
     LEFT JOIN "public"."product_variants" "pv" ON (("p"."id" = "pv"."product_id")))
     LEFT JOIN "public"."offers" "o" ON ((("pv"."id" = "o"."variant_id") AND ("o"."status" = 'active'::"public"."offer_status"))))
  WHERE "public"."is_admin"()
  GROUP BY "p"."id", "p"."name", "p"."slug", "p"."is_active";


ALTER VIEW "public"."vw_admin_inventory_grid" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."vw_admin_products_grid" WITH ("security_invoker"='true') AS
 SELECT "pv"."id" AS "product_variant_id",
    "pv"."product_id",
    "p"."name" AS "group_name",
    "pv"."name" AS "variant_name",
    "pv"."slug" AS "variant_slug",
    "pv"."storage",
    "pv"."color",
    "pv"."is_active",
    ("count"("o"."id"))::integer AS "total_offers",
    (COALESCE("sum"("o"."quantity"), (0)::bigint))::integer AS "total_stock",
    "min"("o"."list_price") AS "min_checkout_price",
    "max"("o"."list_price") AS "max_checkout_price"
   FROM (("public"."product_variants" "pv"
     JOIN "public"."products" "p" ON (("pv"."product_id" = "p"."id")))
     LEFT JOIN "public"."offers" "o" ON ((("pv"."id" = "o"."variant_id") AND ("o"."status" = 'active'::"public"."offer_status"))))
  WHERE "public"."is_admin"()
  GROUP BY "pv"."id", "pv"."product_id", "p"."name", "pv"."name", "pv"."slug", "pv"."storage", "pv"."color", "pv"."is_active";


ALTER VIEW "public"."vw_admin_products_grid" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."vw_bag_totals" WITH ("security_invoker"='true') AS
 WITH "live" AS (
         SELECT "o"."id" AS "order_id",
            "o"."user_id",
            "o"."sid",
            "o"."discount_id",
            "o"."bag_type",
            COALESCE("sum"((("oi"."quantity")::numeric * "off"."price")), (0)::numeric) AS "subtotal",
            COALESCE("sum"("round"(((("oi"."quantity")::numeric * "off"."price") * "public"."get_deposit_rate"("off"."price")), 2)), (0)::numeric) AS "deposit_sum"
           FROM (("public"."orders" "o"
             LEFT JOIN "public"."order_items" "oi" ON (("o"."id" = "oi"."order_id")))
             LEFT JOIN "public"."offers" "off" ON (("oi"."offer_id" = "off"."id")))
          WHERE ("o"."status" = 'bag'::"public"."order_status")
          GROUP BY "o"."id", "o"."user_id", "o"."sid", "o"."discount_id", "o"."bag_type"
        ), "live_totals" AS (
         SELECT "live"."order_id",
            "live"."user_id",
            "live"."sid",
            "live"."bag_type",
            "live"."subtotal",
            (0)::numeric AS "shipping_cost",
            COALESCE(LEAST(
                CASE
                    WHEN ("d"."discount_type" = 'percentage'::"text") THEN (("live"."subtotal" * "d"."discount_value") / 100.0)
                    WHEN ("d"."discount_type" = 'fixed'::"text") THEN "d"."discount_value"
                    ELSE (0)::numeric
                END, "live"."subtotal"), (0)::numeric) AS "discount_total",
            LEAST(
                CASE
                    WHEN ("live"."bag_type" = 'preorder'::"public"."bag_type") THEN "live"."deposit_sum"
                    ELSE GREATEST((0)::numeric, ("live"."subtotal" - COALESCE(LEAST(
                    CASE
                        WHEN ("d"."discount_type" = 'percentage'::"text") THEN (("live"."subtotal" * "d"."discount_value") / 100.0)
                        WHEN ("d"."discount_type" = 'fixed'::"text") THEN "d"."discount_value"
                        ELSE (0)::numeric
                    END, "live"."subtotal"), (0)::numeric)))
                END, GREATEST((0)::numeric, ("live"."subtotal" - COALESCE(LEAST(
                CASE
                    WHEN ("d"."discount_type" = 'percentage'::"text") THEN (("live"."subtotal" * "d"."discount_value") / 100.0)
                    WHEN ("d"."discount_type" = 'fixed'::"text") THEN "d"."discount_value"
                    ELSE (0)::numeric
                END, "live"."subtotal"), (0)::numeric)))) AS "amount_due_now",
                CASE
                    WHEN ("live"."bag_type" = 'preorder'::"public"."bag_type") THEN GREATEST((0)::numeric, (("live"."subtotal" - COALESCE(LEAST(
                    CASE
                        WHEN ("d"."discount_type" = 'percentage'::"text") THEN (("live"."subtotal" * "d"."discount_value") / 100.0)
                        WHEN ("d"."discount_type" = 'fixed'::"text") THEN "d"."discount_value"
                        ELSE (0)::numeric
                    END, "live"."subtotal"), (0)::numeric)) - LEAST("live"."deposit_sum", GREATEST((0)::numeric, ("live"."subtotal" - COALESCE(LEAST(
                    CASE
                        WHEN ("d"."discount_type" = 'percentage'::"text") THEN (("live"."subtotal" * "d"."discount_value") / 100.0)
                        WHEN ("d"."discount_type" = 'fixed'::"text") THEN "d"."discount_value"
                        ELSE (0)::numeric
                    END, "live"."subtotal"), (0)::numeric))))))
                    ELSE (0)::numeric
                END AS "balance_due"
           FROM ("live"
             LEFT JOIN "public"."discounts" "d" ON (("live"."discount_id" = "d"."id")))
        )
 SELECT "lt"."order_id",
    "lt"."user_id",
    "lt"."sid",
    "lt"."bag_type",
    "lt"."subtotal",
    "lt"."shipping_cost",
    "lt"."discount_total",
    "lt"."amount_due_now",
    "lt"."balance_due",
    ( SELECT (COALESCE(NULLIF("store_config"."value", ''::"text"), '130.00'::"text"))::numeric AS "coalesce"
           FROM "public"."store_config"
          WHERE ("store_config"."key" = 'kes_usd_rate'::"text")) AS "kes_usd_rate",
    'USD'::"text" AS "gateway_currency",
    "round"(("lt"."amount_due_now" / ( SELECT (COALESCE(NULLIF("store_config"."value", ''::"text"), '130.00'::"text"))::numeric AS "coalesce"
           FROM "public"."store_config"
          WHERE ("store_config"."key" = 'kes_usd_rate'::"text"))), 2) AS "gateway_amount"
   FROM "live_totals" "lt"
UNION ALL
 SELECT "o"."id" AS "order_id",
    "o"."user_id",
    "o"."sid",
    "o"."bag_type",
    "o"."subtotal_amount" AS "subtotal",
    "o"."shipping_amount" AS "shipping_cost",
    "o"."discount_amount" AS "discount_total",
    "o"."amount_due_now",
    ("o"."total_amount" - "o"."amount_due_now") AS "balance_due",
    COALESCE("o"."kes_usd_rate", 130.00) AS "kes_usd_rate",
    "o"."gateway_currency",
    "o"."gateway_amount"
   FROM "public"."orders" "o"
  WHERE ("o"."status" = 'payment_due'::"public"."order_status");


ALTER VIEW "public"."vw_bag_totals" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."vw_category_seo_jsonld" WITH ("security_invoker"='true') AS
 WITH RECURSIVE "ancestry" AS (
         SELECT "c_1"."id" AS "leaf_id",
            "c_1"."id",
            "c_1"."name",
            "c_1"."slug",
            "c_1"."parent_id",
            1 AS "depth"
           FROM "public"."categories" "c_1"
        UNION ALL
         SELECT "a"."leaf_id",
            "c_1"."id",
            "c_1"."name",
            "c_1"."slug",
            "c_1"."parent_id",
            ("a"."depth" + 1)
           FROM ("public"."categories" "c_1"
             JOIN "ancestry" "a" ON (("a"."parent_id" = "c_1"."id")))
        ), "breadcrumb_agg" AS (
         SELECT "ancestry"."leaf_id" AS "category_id",
            ("jsonb_build_array"("jsonb_build_object"('@type', 'ListItem', 'position', 1, 'name', 'Home', 'item', 'https://pedie.tech')) || COALESCE(( SELECT "jsonb_agg"("jsonb_build_object"('@type', 'ListItem', 'position', "item_row"."pos", 'name', "item_row"."name", 'item', ('https://pedie.tech/shop/'::"text" || "item_row"."slug")) ORDER BY "item_row"."depth" DESC) AS "jsonb_agg"
                   FROM ( SELECT "a"."name",
                            "a"."slug",
                            "a"."depth",
                            ("row_number"() OVER (ORDER BY "a"."depth" DESC) + 1) AS "pos"
                           FROM "ancestry" "a"
                          WHERE ("a"."leaf_id" = "ancestry"."leaf_id")) "item_row"), '[]'::"jsonb")) AS "elements"
           FROM "ancestry"
          WHERE ("ancestry"."parent_id" IS NULL)
          GROUP BY "ancestry"."leaf_id"
        )
 SELECT "c"."id" AS "category_id",
    "c"."slug" AS "category_slug",
    "jsonb_build_object"('@context', 'https://schema.org', '@type', 'CollectionPage', 'name', "c"."name", 'description', COALESCE("c"."description", ''::"text"), 'breadcrumb', "jsonb_build_object"('@type', 'BreadcrumbList', 'itemListElement', COALESCE("ba"."elements", '[]'::"jsonb")), 'mainEntity', "jsonb_build_object"('@type', 'ItemList', 'numberOfItems', "count"("pc"."product_id"), 'itemListElement', COALESCE(( SELECT "jsonb_agg"("jsonb_build_object"('@type', 'ListItem', 'position', "item"."pos", 'url', ('https://pedie.tech/products/'::"text" || "item"."slug"), 'name', "item"."name")) AS "jsonb_agg"
           FROM ( SELECT "p"."slug",
                    "p"."name",
                    "row_number"() OVER (ORDER BY "p"."name") AS "pos"
                   FROM ("public"."product_categories" "pc2"
                     JOIN "public"."products" "p" ON (("pc2"."product_id" = "p"."id")))
                  WHERE (("pc2"."category_id" = "c"."id") AND ("p"."is_active" = true))) "item"), '[]'::"jsonb"))) AS "jsonld"
   FROM (("public"."categories" "c"
     LEFT JOIN "breadcrumb_agg" "ba" ON (("ba"."category_id" = "c"."id")))
     LEFT JOIN "public"."product_categories" "pc" ON (("pc"."category_id" = "c"."id")))
  WHERE ("c"."show_in_nav" = true)
  GROUP BY "c"."id", "c"."slug", "c"."name", "c"."description", "ba"."elements";


ALTER VIEW "public"."vw_category_seo_jsonld" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."vw_storefront_plp" AS
SELECT
    NULL::"uuid" AS "product_id",
    NULL::"text" AS "product_name",
    NULL::"text" AS "product_slug",
    NULL::"text"[] AS "product_images",
    NULL::"text" AS "brand_name",
    NULL::"text" AS "brand_slug",
    NULL::"text" AS "category_name",
    NULL::"text" AS "category_slug",
    NULL::numeric AS "price_min",
    NULL::numeric AS "price_max",
    NULL::bigint AS "offer_count",
    NULL::"text"[] AS "conditions",
    NULL::numeric AS "representative_price",
    NULL::"text" AS "discount_badge",
    NULL::boolean AS "in_stock";


ALTER VIEW "public"."vw_storefront_plp" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."vw_collection_seo_jsonld" WITH ("security_invoker"='true') AS
 SELECT "col"."id" AS "collection_id",
    "col"."slug" AS "collection_slug",
    "jsonb_build_object"('@context', 'https://schema.org', '@type', 'CollectionPage', 'name', "col"."title", 'description', COALESCE("col"."description", ''::"text"), 'url', ('https://pedie.tech/shop/collection/'::"text" || "col"."slug"), 'breadcrumb', "jsonb_build_object"('@type', 'BreadcrumbList', 'itemListElement', "jsonb_build_array"("jsonb_build_object"('@type', 'ListItem', 'position', 1, 'name', 'Home', 'item', 'https://pedie.tech'), "jsonb_build_object"('@type', 'ListItem', 'position', 2, 'name', 'Shop', 'item', 'https://pedie.tech/shop'), "jsonb_build_object"('@type', 'ListItem', 'position', 3, 'name', "col"."title", 'item', ('https://pedie.tech/shop/collection/'::"text" || "col"."slug")))), 'mainEntity', "jsonb_build_object"('@type', 'ItemList', 'numberOfItems', COALESCE("members"."n", 0), 'itemListElement', COALESCE("members"."items", '[]'::"jsonb"))) AS "jsonld"
   FROM ("public"."collections" "col"
     LEFT JOIN LATERAL ( SELECT ("count"(*))::integer AS "n",
            "jsonb_agg"("jsonb_build_object"('@type', 'ListItem', 'position', "ranked"."pos", 'url', ('https://pedie.tech/products/'::"text" || "ranked"."slug"), 'name', "ranked"."name") ORDER BY "ranked"."pos") AS "items"
           FROM ( SELECT "plp"."product_slug" AS "slug",
                    "plp"."product_name" AS "name",
                    "row_number"() OVER (ORDER BY "plp"."product_name") AS "pos"
                   FROM "public"."vw_storefront_plp" "plp"
                  WHERE ("plp"."product_id" IN ( SELECT "public"."collection_product_ids"("col"."slug") AS "collection_product_ids"))) "ranked") "members" ON (true))
  WHERE (("col"."is_active" = true) AND (("col"."starts_at" IS NULL) OR ("col"."starts_at" <= "now"())) AND (("col"."ends_at" IS NULL) OR ("col"."ends_at" >= "now"())));


ALTER VIEW "public"."vw_collection_seo_jsonld" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."vw_global_seo_jsonld" WITH ("security_invoker"='true') AS
 SELECT "jsonb_build_object"('@context', 'https://schema.org', '@graph', "jsonb_build_array"("jsonb_build_object"('@type', 'Organization', 'name', 'Pedie', 'url', 'https://pedie.tech', 'logo', 'https://pedie.tech/logo.png', 'sameAs', "jsonb_build_array"('https://x.com/thepedie', 'https://instagram.com/thepedie', 'https://youtube.com/@thepedie', 'https://tiktok.com/@thepedie')), "jsonb_build_object"('@type', 'WebSite', 'name', 'Pedie', 'url', 'https://pedie.tech', 'potentialAction', "jsonb_build_object"('@type', 'SearchAction', 'target', "jsonb_build_object"('@type', 'EntryPoint', 'urlTemplate', 'https://pedie.tech/search?q={search_term_string}'), 'query-input', 'required name=search_term_string')))) AS "jsonld";


ALTER VIEW "public"."vw_global_seo_jsonld" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."vw_homepage_collections" WITH ("security_invoker"='true') AS
 SELECT "col"."id" AS "collection_id",
    "col"."title",
    "col"."slug",
    "col"."description",
    "col"."type",
    "col"."placement",
    "col"."display_order",
    "col"."max_items",
    "col"."starts_at",
    "col"."ends_at",
    "col"."show_timer",
    "col"."badge_text",
    COALESCE("res"."items", '[]'::"jsonb") AS "items",
    COALESCE("res"."item_count", (0)::bigint) AS "item_count"
   FROM ("public"."collections" "col"
     LEFT JOIN LATERAL ( SELECT "jsonb_agg"("sub"."item_card" ORDER BY "sub"."rn") AS "items",
            "count"("sub"."product_id") AS "item_count"
           FROM ( SELECT "jsonb_build_object"('product_id', "plp"."product_id", 'product_name', "plp"."product_name", 'product_slug', "plp"."product_slug", 'product_images', "plp"."product_images", 'brand_name', "plp"."brand_name", 'brand_slug', "plp"."brand_slug", 'category_name', "plp"."category_name", 'category_slug', "plp"."category_slug", 'price_min', "plp"."price_min", 'price_max', "plp"."price_max", 'offer_count', "plp"."offer_count", 'conditions', "plp"."conditions", 'representative_price', "plp"."representative_price", 'discount_badge', "plp"."discount_badge", 'in_stock', "plp"."in_stock") AS "item_card",
                    "plp"."product_id",
                    "row_number"() OVER (ORDER BY
                        CASE
                            WHEN ("col"."type" = 'manual'::"public"."collection_type") THEN "ci"."display_order"
                            ELSE 0
                        END, "plp"."representative_price", "plp"."product_id") AS "rn"
                   FROM ("public"."collection_items" "ci"
                     JOIN "public"."vw_storefront_plp" "plp" ON (("ci"."product_id" = "plp"."product_id")))
                  WHERE (("ci"."collection_id" = "col"."id") AND ("col"."type" = 'manual'::"public"."collection_type"))
                UNION ALL
                 SELECT "jsonb_build_object"('product_id', "plp"."product_id", 'product_name', "plp"."product_name", 'product_slug', "plp"."product_slug", 'product_images', "plp"."product_images", 'brand_name', "plp"."brand_name", 'brand_slug', "plp"."brand_slug", 'category_name', "plp"."category_name", 'category_slug', "plp"."category_slug", 'price_min', "plp"."price_min", 'price_max', "plp"."price_max", 'offer_count', "plp"."offer_count", 'conditions', "plp"."conditions", 'representative_price', "plp"."representative_price", 'discount_badge', "plp"."discount_badge", 'in_stock', "plp"."in_stock") AS "item_card",
                    "plp"."product_id",
                    "row_number"() OVER (ORDER BY "plp"."representative_price", "plp"."product_id") AS "rn"
                   FROM "public"."vw_storefront_plp" "plp"
                  WHERE (("col"."type" = ANY (ARRAY['automatic'::"public"."collection_type", 'flash_sale'::"public"."collection_type"])) AND (("col"."auto_rules" IS NULL) OR ((("col"."auto_rules" ->> 'has_discount'::"text"))::boolean IS DISTINCT FROM true) OR ("plp"."discount_badge" IS NOT NULL)))) "sub"
          WHERE ("sub"."rn" <= COALESCE("col"."max_items", 12))) "res" ON (true))
  WHERE (("col"."is_active" = true) AND (("col"."starts_at" IS NULL) OR ("col"."starts_at" <= "now"())) AND (("col"."ends_at" IS NULL) OR ("col"."ends_at" >= "now"())))
  ORDER BY "col"."display_order";


ALTER VIEW "public"."vw_homepage_collections" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."vw_order_items" WITH ("security_invoker"='true') AS
 SELECT "oi"."id",
    "oi"."order_id",
    "oi"."quantity" AS "order_quantity",
    "oi"."unit_price",
    "oi"."total_price",
    "oi"."offer_id",
    "product"."name" AS "product_name",
    "offer"."images" AS "offer_images",
    "offer"."sku"
   FROM ((("public"."order_items" "oi"
     LEFT JOIN "public"."offers" "offer" ON (("oi"."offer_id" = "offer"."id")))
     LEFT JOIN "public"."product_variants" "variant" ON (("offer"."variant_id" = "variant"."id")))
     LEFT JOIN "public"."products" "product" ON (("variant"."product_id" = "product"."id")));


ALTER VIEW "public"."vw_order_items" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."vw_order_receipts" WITH ("security_invoker"='true') AS
 SELECT "o"."id",
    "o"."order_number",
    "o"."bag_type",
    "o"."discount_code",
    "o"."discount_amount" AS "discount_value",
    "o"."subtotal_amount" AS "subtotal",
    "o"."shipping_amount" AS "shipping_cost",
    "o"."amount_due_now",
    "o"."balance_due",
    "o"."total_amount" AS "total_due",
    "o"."status",
    "o"."payment_method",
    "o"."created_at",
    "o"."updated_at",
    "p"."id" AS "customer_id",
    COALESCE("p"."email", "o"."contact_email") AS "customer_email",
    COALESCE("p"."first_name", ("o"."shipping_address" ->> 'recipientName'::"text"), ("o"."shipping_address" ->> 'recipient_name'::"text"), ''::"text") AS "customer_first_name",
    COALESCE("p"."last_name", ''::"text") AS "customer_last_name",
    COALESCE("p"."phone", "o"."contact_phone") AS "customer_phone",
    "p"."avatar_url" AS "customer_avatar_url",
    "o"."shipping_address",
    "o"."billing_address"
   FROM ("public"."orders" "o"
     LEFT JOIN "public"."profiles" "p" ON (("o"."user_id" = "p"."id")));


ALTER VIEW "public"."vw_order_receipts" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."vw_order_seo_jsonld" WITH ("security_invoker"='true') AS
 SELECT "id" AS "order_id",
    "jsonb_build_object"('@context', 'https://schema.org', '@type', 'Order', 'merchant', "jsonb_build_object"('@type', 'Organization', 'name', 'Pedie', 'url', 'https://pedie.tech'), 'orderNumber', "order_number", 'orderDate', "created_at", 'orderStatus',
        CASE "status"
            WHEN 'bag'::"public"."order_status" THEN 'https://schema.org/OrderDraft'::"text"
            WHEN 'abandoned'::"public"."order_status" THEN 'https://schema.org/OrderCancelled'::"text"
            WHEN 'payment_due'::"public"."order_status" THEN 'https://schema.org/OrderPaymentDue'::"text"
            WHEN 'processing'::"public"."order_status" THEN 'https://schema.org/OrderProcessing'::"text"
            WHEN 'fulfilled'::"public"."order_status" THEN 'https://schema.org/OrderDelivered'::"text"
            WHEN 'cancelled'::"public"."order_status" THEN 'https://schema.org/OrderCancelled'::"text"
            WHEN 'refunded'::"public"."order_status" THEN 'https://schema.org/OrderReturned'::"text"
            ELSE 'https://schema.org/OrderPaymentDue'::"text"
        END, 'priceCurrency', "currency", 'price', "total_amount", 'acceptedOffer', COALESCE(( SELECT "jsonb_agg"("jsonb_build_object"('@type', 'Offer', 'price', "oi"."unit_price", 'priceCurrency', "o"."currency", 'eligibleQuantity', "jsonb_build_object"('@type', 'QuantitativeValue', 'value', "oi"."quantity"), 'itemOffered', "jsonb_build_object"('@type', 'Product', 'name', "p"."name", 'sku', "off"."sku", 'image', COALESCE("public"."asset_url"("off"."images"[1]), ''::"text")))) AS "jsonb_agg"
           FROM ((("public"."order_items" "oi"
             JOIN "public"."offers" "off" ON (("oi"."offer_id" = "off"."id")))
             JOIN "public"."product_variants" "pv" ON (("off"."variant_id" = "pv"."id")))
             JOIN "public"."products" "p" ON (("pv"."product_id" = "p"."id")))
          WHERE ("oi"."order_id" = "o"."id")), '[]'::"jsonb"), 'customer', "jsonb_build_object"('@type', 'Person', 'email', COALESCE("contact_email", ''::"text"), 'telephone', COALESCE("contact_phone", ''::"text")), 'shippingAddress',
        CASE
            WHEN ("shipping_address" IS NOT NULL) THEN "jsonb_build_object"('@type', 'PostalAddress', 'name', ("shipping_address" ->> 'recipient_name'::"text"), 'telephone', ("shipping_address" ->> 'recipient_phone'::"text"), 'streetAddress', ("shipping_address" ->> 'road_or_street'::"text"), 'addressLocality', ("shipping_address" ->> 'city_or_town'::"text"), 'addressRegion', ("shipping_address" ->> 'county'::"text"), 'addressCountry', COALESCE(("shipping_address" ->> 'address_country'::"text"), 'KE'::"text"), 'description', ("shipping_address" ->> 'landmark'::"text"))
            ELSE NULL::"jsonb"
        END, 'billingAddress',
        CASE
            WHEN ("billing_address" IS NOT NULL) THEN "jsonb_build_object"('@type', 'PostalAddress', 'name', ("billing_address" ->> 'recipient_name'::"text"), 'telephone', ("billing_address" ->> 'recipient_phone'::"text"), 'streetAddress', ("billing_address" ->> 'road_or_street'::"text"), 'addressLocality', ("billing_address" ->> 'city_or_town'::"text"), 'addressRegion', ("billing_address" ->> 'county'::"text"), 'addressCountry', COALESCE(("billing_address" ->> 'address_country'::"text"), 'KE'::"text"), 'description', ("billing_address" ->> 'landmark'::"text"))
            ELSE NULL::"jsonb"
        END, 'discount',
        CASE
            WHEN ("discount_amount" > (0)::numeric) THEN "jsonb_build_object"('@type', 'MonetaryAmount', 'value', "discount_amount", 'currency', "currency")
            ELSE NULL::"jsonb"
        END, 'paymentMethod',
        CASE "payment_method"
            WHEN 'mpesa'::"public"."payment_method" THEN 'M-Pesa'::"text"
            WHEN 'paypal'::"public"."payment_method" THEN 'PayPal'::"text"
            ELSE ("payment_method")::"text"
        END) AS "jsonld"
   FROM "public"."orders" "o";


ALTER VIEW "public"."vw_order_seo_jsonld" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."vw_product_reviews_stats" WITH ("security_invoker"='true') AS
 SELECT "product_id",
    ("count"(*))::integer AS "total_reviews",
    ("round"("avg"("rating"), 1))::double precision AS "average_rating"
   FROM "public"."reviews"
  WHERE ("status" = 'approved'::"text")
  GROUP BY "product_id";


ALTER VIEW "public"."vw_product_reviews_stats" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."vw_product_seo_jsonld" WITH ("security_invoker"='true') AS
 SELECT "p"."id" AS "product_id",
    "p"."slug" AS "product_slug",
    ("jsonb_build_object"('@context', 'https://schema.org', '@type', 'ProductGroup', 'name', "p"."name", 'description', COALESCE("p"."description", ''::"text"), 'image', "public"."asset_url"("p"."image"), 'brand', "jsonb_build_object"('@type', 'Brand', 'name', "b"."name"), 'url', ('https://pedie.tech/products/'::"text" || "p"."slug"), 'hasVariant', COALESCE(( SELECT "jsonb_agg"("jsonb_build_object"('@type', 'Product', 'name', "pv"."name", 'slug', "pv"."slug", 'color', "pv"."color", 'storage', "pv"."storage", 'image', "public"."asset_url"(
                CASE
                    WHEN (("pv"."images" IS NOT NULL) AND ("array_length"("pv"."images", 1) > 0)) THEN "pv"."images"[1]
                    ELSE "p"."image"
                END), 'offers', COALESCE(( SELECT "jsonb_agg"("jsonb_build_object"('@type', 'Offer', 'url', ('https://pedie.tech/products/'::"text" || "p"."slug"), 'sku', "o"."sku", 'price', "o"."price", 'priceCurrency', 'KES', 'availability',
                        CASE
                            WHEN ("o"."status" = 'active'::"public"."offer_status") THEN 'https://schema.org/InStock'::"text"
                            ELSE 'https://schema.org/OutOfStock'::"text"
                        END, 'itemCondition', ('https://schema.org/'::"text" ||
                        CASE "o"."condition"
                            WHEN 'new'::"public"."condition_grade" THEN 'NewCondition'::"text"
                            WHEN 'premium'::"public"."condition_grade" THEN 'LikeNewCondition'::"text"
                            WHEN 'excellent'::"public"."condition_grade" THEN 'RefurbishedCondition'::"text"
                            WHEN 'good'::"public"."condition_grade" THEN 'RefurbishedCondition'::"text"
                            WHEN 'acceptable'::"public"."condition_grade" THEN 'UsedCondition'::"text"
                            WHEN 'for_parts'::"public"."condition_grade" THEN 'DamagedCondition'::"text"
                            ELSE 'RefurbishedCondition'::"text"
                        END)) ORDER BY "o"."price") AS "jsonb_agg"
                   FROM "public"."offers" "o"
                  WHERE (("o"."variant_id" = "pv"."id") AND ("o"."status" = 'active'::"public"."offer_status"))), '[]'::"jsonb")) ORDER BY "pv"."storage", "pv"."color") AS "jsonb_agg"
           FROM "public"."product_variants" "pv"
          WHERE (("pv"."product_id" = "p"."id") AND ("pv"."is_active" = true))), '[]'::"jsonb")) ||
        CASE
            WHEN ("rs"."total_reviews" > 0) THEN "jsonb_build_object"('aggregateRating', "jsonb_build_object"('@type', 'AggregateRating', 'ratingValue', "rs"."average_rating", 'reviewCount', "rs"."total_reviews"))
            ELSE '{}'::"jsonb"
        END) AS "jsonld"
   FROM (("public"."products" "p"
     JOIN "public"."brands" "b" ON (("p"."brand_id" = "b"."id")))
     LEFT JOIN "public"."vw_product_reviews_stats" "rs" ON (("rs"."product_id" = "p"."id")))
  WHERE (("p"."is_active" = true) AND (EXISTS ( SELECT 1
           FROM "public"."product_variants" "pv"
          WHERE (("pv"."product_id" = "p"."id") AND ("pv"."is_active" = true)))));


ALTER VIEW "public"."vw_product_seo_jsonld" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."vw_storefront_bag_items" WITH ("security_invoker"='true') AS
 SELECT "oi"."id" AS "order_item_id",
    "oi"."order_id",
    "oi"."quantity",
    "oi"."created_at" AS "added_at",
    "oi"."updated_at" AS "item_updated_at",
    "off"."id" AS "offer_id",
    "off"."sku",
    "pv"."id" AS "product_variant_id",
    "pv"."name" AS "product_variant_name",
    "pv"."slug" AS "product_variant_slug",
    "off"."condition",
    "pv"."storage",
    "pv"."color",
    "p"."id" AS "product_id",
    "b"."name" AS "brand_name",
    "b"."slug" AS "brand_slug",
    "p"."slug" AS "product_slug",
    "c"."name" AS "category_name",
    "c"."slug" AS "category_slug",
    "public"."offer_image_urls"("off"."images", "pv"."images", "p"."image") AS "offer_images",
    "off"."msrp",
    "off"."list_price",
    "off"."price",
    "off"."offer_type"
   FROM ((((((("public"."order_items" "oi"
     JOIN "public"."orders" "o" ON (("oi"."order_id" = "o"."id")))
     JOIN "public"."offers" "off" ON (("oi"."offer_id" = "off"."id")))
     JOIN "public"."product_variants" "pv" ON (("off"."variant_id" = "pv"."id")))
     JOIN "public"."products" "p" ON (("pv"."product_id" = "p"."id")))
     LEFT JOIN "public"."brands" "b" ON (("p"."brand_id" = "b"."id")))
     LEFT JOIN "public"."product_categories" "pc" ON ((("p"."id" = "pc"."product_id") AND ("pc"."is_primary" = true))))
     LEFT JOIN "public"."categories" "c" ON (("pc"."category_id" = "c"."id")))
  WHERE ("o"."status" = ANY (ARRAY['bag'::"public"."order_status", 'payment_due'::"public"."order_status"]));


ALTER VIEW "public"."vw_storefront_bag_items" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."vw_storefront_categories" WITH ("security_invoker"='true') AS
 SELECT "id",
    "name",
    "slug",
    "description",
    "public"."asset_url"("image") AS "image",
    "parent_id",
    "is_active",
    "sort_order",
    "show_in_nav",
    "created_at",
    "updated_at"
   FROM "public"."categories" "c";


ALTER VIEW "public"."vw_storefront_categories" OWNER TO "postgres";


CREATE OR REPLACE VIEW "public"."vw_storefront_collections" WITH ("security_invoker"='true') AS
 SELECT "id",
    "slug",
    "title",
    "description",
    "type",
    "placement",
    "display_order",
    "max_items",
    "starts_at",
    "ends_at",
    "show_timer",
    "badge_text",
    "auto_rules",
    "is_active",
    "created_at",
    "updated_at"
   FROM "public"."collections" "col"
  WHERE (("is_active" = true) AND (("starts_at" IS NULL) OR ("starts_at" <= "now"())) AND (("ends_at" IS NULL) OR ("ends_at" >= "now"())));


ALTER VIEW "public"."vw_storefront_collections" OWNER TO "postgres";


DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attribute_options_attribute_id_option_value_key' AND conrelid = '"public"."attribute_options"'::regclass) THEN
    ALTER TABLE ONLY "public"."attribute_options"
    ADD CONSTRAINT "attribute_options_attribute_id_option_value_key" UNIQUE ("attribute_id", "option_value");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attribute_options_pkey' AND conrelid = '"public"."attribute_options"'::regclass) THEN
    ALTER TABLE ONLY "public"."attribute_options"
    ADD CONSTRAINT "attribute_options_pkey" PRIMARY KEY ("id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attributes_code_key' AND conrelid = '"public"."attributes"'::regclass) THEN
    ALTER TABLE ONLY "public"."attributes"
    ADD CONSTRAINT "attributes_code_key" UNIQUE ("code");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attributes_pkey' AND conrelid = '"public"."attributes"'::regclass) THEN
    ALTER TABLE ONLY "public"."attributes"
    ADD CONSTRAINT "attributes_pkey" PRIMARY KEY ("id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'brands_pkey' AND conrelid = '"public"."brands"'::regclass) THEN
    ALTER TABLE ONLY "public"."brands"
    ADD CONSTRAINT "brands_pkey" PRIMARY KEY ("id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'brands_slug_key' AND conrelid = '"public"."brands"'::regclass) THEN
    ALTER TABLE ONLY "public"."brands"
    ADD CONSTRAINT "brands_slug_key" UNIQUE ("slug");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'categories_pkey' AND conrelid = '"public"."categories"'::regclass) THEN
    ALTER TABLE ONLY "public"."categories"
    ADD CONSTRAINT "categories_pkey" PRIMARY KEY ("id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'categories_slug_key' AND conrelid = '"public"."categories"'::regclass) THEN
    ALTER TABLE ONLY "public"."categories"
    ADD CONSTRAINT "categories_slug_key" UNIQUE ("slug");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'collection_items_pkey' AND conrelid = '"public"."collection_items"'::regclass) THEN
    ALTER TABLE ONLY "public"."collection_items"
    ADD CONSTRAINT "collection_items_pkey" PRIMARY KEY ("id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'collections_pkey' AND conrelid = '"public"."collections"'::regclass) THEN
    ALTER TABLE ONLY "public"."collections"
    ADD CONSTRAINT "collections_pkey" PRIMARY KEY ("id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'collections_slug_key' AND conrelid = '"public"."collections"'::regclass) THEN
    ALTER TABLE ONLY "public"."collections"
    ADD CONSTRAINT "collections_slug_key" UNIQUE ("slug");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'color_dictionary_pkey' AND conrelid = '"public"."color_dictionary"'::regclass) THEN
    ALTER TABLE ONLY "public"."color_dictionary"
    ADD CONSTRAINT "color_dictionary_pkey" PRIMARY KEY ("name");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'discounts_discount_code_key' AND conrelid = '"public"."discounts"'::regclass) THEN
    ALTER TABLE ONLY "public"."discounts"
    ADD CONSTRAINT "discounts_discount_code_key" UNIQUE ("discount_code");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'discounts_pkey' AND conrelid = '"public"."discounts"'::regclass) THEN
    ALTER TABLE ONLY "public"."discounts"
    ADD CONSTRAINT "discounts_pkey" PRIMARY KEY ("id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offer_discounts_pkey' AND conrelid = '"public"."offer_discounts"'::regclass) THEN
    ALTER TABLE ONLY "public"."offer_discounts"
    ADD CONSTRAINT "offer_discounts_pkey" PRIMARY KEY ("offer_id", "discount_id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offers_pkey' AND conrelid = '"public"."offers"'::regclass) THEN
    ALTER TABLE ONLY "public"."offers"
    ADD CONSTRAINT "offers_pkey" PRIMARY KEY ("id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offers_sku_key' AND conrelid = '"public"."offers"'::regclass) THEN
    ALTER TABLE ONLY "public"."offers"
    ADD CONSTRAINT "offers_sku_key" UNIQUE ("sku");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'order_items_pkey' AND conrelid = '"public"."order_items"'::regclass) THEN
    ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "order_items_pkey" PRIMARY KEY ("id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_gateway_transaction_id_key' AND conrelid = '"public"."orders"'::regclass) THEN
    ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_gateway_transaction_id_key" UNIQUE ("gateway_transaction_id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_order_number_key' AND conrelid = '"public"."orders"'::regclass) THEN
    ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_order_number_key" UNIQUE ("order_number");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_pkey' AND conrelid = '"public"."orders"'::regclass) THEN
    ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_pkey" PRIMARY KEY ("id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'postal_addresses_pkey' AND conrelid = '"public"."postal_addresses"'::regclass) THEN
    ALTER TABLE ONLY "public"."postal_addresses"
    ADD CONSTRAINT "postal_addresses_pkey" PRIMARY KEY ("id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'product_attribute_values_pkey' AND conrelid = '"public"."product_attribute_values"'::regclass) THEN
    ALTER TABLE ONLY "public"."product_attribute_values"
    ADD CONSTRAINT "product_attribute_values_pkey" PRIMARY KEY ("id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'product_attribute_values_product_id_attribute_id_key' AND conrelid = '"public"."product_attribute_values"'::regclass) THEN
    ALTER TABLE ONLY "public"."product_attribute_values"
    ADD CONSTRAINT "product_attribute_values_product_id_attribute_id_key" UNIQUE ("product_id", "attribute_id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'product_categories_pkey' AND conrelid = '"public"."product_categories"'::regclass) THEN
    ALTER TABLE ONLY "public"."product_categories"
    ADD CONSTRAINT "product_categories_pkey" PRIMARY KEY ("product_id", "category_id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'product_variants_pkey' AND conrelid = '"public"."product_variants"'::regclass) THEN
    ALTER TABLE ONLY "public"."product_variants"
    ADD CONSTRAINT "product_variants_pkey" PRIMARY KEY ("id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'product_variants_slug_key' AND conrelid = '"public"."product_variants"'::regclass) THEN
    ALTER TABLE ONLY "public"."product_variants"
    ADD CONSTRAINT "product_variants_slug_key" UNIQUE ("slug");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_pkey' AND conrelid = '"public"."products"'::regclass) THEN
    ALTER TABLE ONLY "public"."products"
    ADD CONSTRAINT "products_pkey" PRIMARY KEY ("id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_slug_key' AND conrelid = '"public"."products"'::regclass) THEN
    ALTER TABLE ONLY "public"."products"
    ADD CONSTRAINT "products_slug_key" UNIQUE ("slug");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_pkey' AND conrelid = '"public"."profiles"'::regclass) THEN
    ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reviews_pkey' AND conrelid = '"public"."reviews"'::regclass) THEN
    ALTER TABLE ONLY "public"."reviews"
    ADD CONSTRAINT "reviews_pkey" PRIMARY KEY ("id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_config_pkey' AND conrelid = '"public"."store_config"'::regclass) THEN
    ALTER TABLE ONLY "public"."store_config"
    ADD CONSTRAINT "store_config_pkey" PRIMARY KEY ("key");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_attribute_options_composite' AND conrelid = '"public"."attribute_options"'::regclass) THEN
    ALTER TABLE ONLY "public"."attribute_options"
    ADD CONSTRAINT "uq_attribute_options_composite" UNIQUE ("attribute_id", "id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_collection_item' AND conrelid = '"public"."collection_items"'::regclass) THEN
    ALTER TABLE ONLY "public"."collection_items"
    ADD CONSTRAINT "uq_collection_item" UNIQUE ("collection_id", "product_id");
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'uq_order_items_order_offer' AND conrelid = '"public"."order_items"'::regclass) THEN
    ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "uq_order_items_order_offer" UNIQUE ("order_id", "offer_id");
  END IF;
END $$;



CREATE INDEX IF NOT EXISTS "idx_attribute_options_attr_id" ON "public"."attribute_options" USING "btree" ("attribute_id");



CREATE INDEX IF NOT EXISTS "idx_categories_parent_id" ON "public"."categories" USING "btree" ("parent_id");



CREATE INDEX IF NOT EXISTS "idx_offers_active_filter" ON "public"."offers" USING "btree" ("quantity") WHERE ("status" = 'active'::"public"."offer_status");



CREATE INDEX IF NOT EXISTS "idx_offers_product_id" ON "public"."offers" USING "btree" ("variant_id");



CREATE INDEX IF NOT EXISTS "idx_order_items_offer_id" ON "public"."order_items" USING "btree" ("offer_id");



CREATE INDEX IF NOT EXISTS "idx_order_items_order_id" ON "public"."order_items" USING "btree" ("order_id");



CREATE INDEX IF NOT EXISTS "idx_orders_discount_id" ON "public"."orders" USING "btree" ("discount_id");



CREATE UNIQUE INDEX IF NOT EXISTS "idx_orders_one_active_per_sid" ON "public"."orders" USING "btree" ("sid", "bag_type") WHERE (("status" = 'bag'::"public"."order_status") AND ("sid" IS NOT NULL));



CREATE UNIQUE INDEX IF NOT EXISTS "idx_orders_one_active_per_user" ON "public"."orders" USING "btree" ("user_id", "bag_type") WHERE ("status" = 'bag'::"public"."order_status");



CREATE INDEX IF NOT EXISTS "idx_orders_sid" ON "public"."orders" USING "btree" ("sid");



CREATE INDEX IF NOT EXISTS "idx_orders_user_id" ON "public"."orders" USING "btree" ("user_id");



CREATE INDEX IF NOT EXISTS "idx_orders_user_status" ON "public"."orders" USING "btree" ("user_id", "status");



CREATE INDEX IF NOT EXISTS "idx_pav_attribute_id" ON "public"."product_attribute_values" USING "btree" ("attribute_id");



CREATE INDEX IF NOT EXISTS "idx_pav_option_id" ON "public"."product_attribute_values" USING "btree" ("option_id");



CREATE INDEX IF NOT EXISTS "idx_pav_product_id" ON "public"."product_attribute_values" USING "btree" ("product_id");



CREATE INDEX IF NOT EXISTS "idx_postal_addresses_default" ON "public"."postal_addresses" USING "btree" ("user_id") WHERE ("is_default" = true);



CREATE UNIQUE INDEX IF NOT EXISTS "idx_postal_addresses_one_default" ON "public"."postal_addresses" USING "btree" ("user_id", "address_type") WHERE ("is_default" = true);



CREATE INDEX IF NOT EXISTS "idx_postal_addresses_user_id" ON "public"."postal_addresses" USING "btree" ("user_id");



CREATE INDEX IF NOT EXISTS "idx_product_variants_product_id" ON "public"."product_variants" USING "btree" ("product_id");



CREATE INDEX IF NOT EXISTS "idx_products_embedding_hnsw" ON "public"."products" USING "hnsw" ("embedding" "extensions"."vector_cosine_ops");



CREATE INDEX IF NOT EXISTS "idx_products_name_trgm" ON "public"."products" USING "gist" ("name" "extensions"."gist_trgm_ops");



CREATE UNIQUE INDEX IF NOT EXISTS "idx_products_one_primary" ON "public"."product_categories" USING "btree" ("product_id") WHERE ("is_primary" = true);



CREATE UNIQUE INDEX IF NOT EXISTS "idx_profiles_unique_phone" ON "public"."profiles" USING "btree" ("phone") WHERE ("phone" <> ''::"text");



CREATE INDEX IF NOT EXISTS "idx_reviews_product_status" ON "public"."reviews" USING "btree" ("product_id", "status");



CREATE INDEX IF NOT EXISTS "idx_reviews_user_id" ON "public"."reviews" USING "btree" ("user_id");



CREATE OR REPLACE VIEW "public"."vw_storefront_plp" WITH ("security_invoker"='true') AS
 SELECT "p"."id" AS "product_id",
    "p"."name" AS "product_name",
    "p"."slug" AS "product_slug",
    ARRAY["public"."asset_url"(COALESCE(NULLIF("p"."image", ''::"text"), "min"(NULLIF("pv"."images"[1], ''::"text")), 'products/generic/default.webp'::"text"))] AS "product_images",
    "b"."name" AS "brand_name",
    "b"."slug" AS "brand_slug",
    "c"."name" AS "category_name",
    "c"."slug" AS "category_slug",
    "min"("o"."price") AS "price_min",
    "max"("o"."price") AS "price_max",
    "count"(DISTINCT "o"."id") AS "offer_count",
    ARRAY( SELECT DISTINCT ("o2"."condition")::"text" AS "condition"
           FROM ("public"."product_variants" "pv2"
             JOIN "public"."offers" "o2" ON (("o2"."variant_id" = "pv2"."id")))
          WHERE (("pv2"."product_id" = "p"."id") AND ("o2"."status" = 'active'::"public"."offer_status") AND ("o2"."quantity" > 0))
          ORDER BY ("o2"."condition")::"text") AS "conditions",
    "min"("o"."price") AS "representative_price",
    ( SELECT
                CASE
                    WHEN ("d"."discount_type" = 'percentage'::"text") THEN (TRIM(TRAILING '.'::"text" FROM TRIM(TRAILING '0'::"text" FROM ("d"."discount_value")::"text")) || '% OFF'::"text")
                    WHEN ("d"."discount_type" = 'fixed'::"text") THEN ('SAVE KES '::"text" || (("d"."discount_value")::integer)::"text")
                    ELSE 'DEAL'::"text"
                END AS "case"
           FROM ((("public"."product_variants" "pv_badge"
             JOIN "public"."offers" "o_badge" ON (("o_badge"."variant_id" = "pv_badge"."id")))
             JOIN "public"."offer_discounts" "od" ON (("od"."offer_id" = "o_badge"."id")))
             JOIN "public"."discounts" "d" ON (("od"."discount_id" = "d"."id")))
          WHERE (("pv_badge"."product_id" = "p"."id") AND ("o_badge"."status" = 'active'::"public"."offer_status") AND ("o_badge"."quantity" > 0) AND ("d"."is_active" = true) AND ("d"."valid_from" <= "now"()) AND (("d"."valid_through" IS NULL) OR ("d"."valid_through" >= "now"())))
          ORDER BY
                CASE
                    WHEN ("d"."discount_type" = 'percentage'::"text") THEN "d"."discount_value"
                    ELSE (0)::numeric
                END DESC
         LIMIT 1) AS "discount_badge",
    COALESCE("bool_or"(("o"."quantity" > 0)), false) AS "in_stock"
   FROM ((((("public"."products" "p"
     JOIN "public"."product_variants" "pv" ON (("pv"."product_id" = "p"."id")))
     JOIN "public"."offers" "o" ON (("o"."variant_id" = "pv"."id")))
     LEFT JOIN "public"."brands" "b" ON (("p"."brand_id" = "b"."id")))
     LEFT JOIN "public"."product_categories" "pc" ON ((("p"."id" = "pc"."product_id") AND ("pc"."is_primary" = true))))
     LEFT JOIN "public"."categories" "c" ON (("pc"."category_id" = "c"."id")))
  WHERE (("p"."is_active" = true) AND ("pv"."is_active" = true) AND (("b"."id" IS NULL) OR ("b"."is_active" = true)) AND ("o"."status" = 'active'::"public"."offer_status") AND ("o"."quantity" > 0))
  GROUP BY "p"."id", "p"."name", "p"."slug", "b"."name", "b"."slug", "c"."name", "c"."slug";



CREATE OR REPLACE TRIGGER "trg_cascade_variant_slug_on_group_update" AFTER UPDATE OF "slug" ON "public"."products" FOR EACH ROW EXECUTE FUNCTION "public"."cascade_variant_slug_on_group_update"();



CREATE OR REPLACE TRIGGER "trg_check_discount_expiry" BEFORE INSERT OR UPDATE ON "public"."discounts" FOR EACH ROW EXECUTE FUNCTION "public"."check_discount_expiry"();



CREATE OR REPLACE TRIGGER "trg_decrement_discount_uses_on_order_cancel" BEFORE UPDATE ON "public"."orders" FOR EACH ROW EXECUTE FUNCTION "public"."decrement_discount_uses_on_order_cancel"();



CREATE OR REPLACE TRIGGER "trg_generate_variant_slug" BEFORE INSERT OR UPDATE OF "color", "storage", "product_id", "slug" ON "public"."product_variants" FOR EACH ROW EXECUTE FUNCTION "public"."generate_variant_slug"();



CREATE OR REPLACE TRIGGER "trg_handle_order_payment_state_transition" BEFORE UPDATE ON "public"."orders" FOR EACH ROW EXECUTE FUNCTION "public"."handle_order_payment_state_transition"();



CREATE OR REPLACE TRIGGER "trg_increment_discount_uses_on_order" BEFORE UPDATE ON "public"."orders" FOR EACH ROW WHEN ((("old"."status" = 'bag'::"public"."order_status") AND ("new"."status" = ANY (ARRAY['payment_due'::"public"."order_status", 'processing'::"public"."order_status"])))) EXECUTE FUNCTION "public"."increment_discount_uses_on_order"();



CREATE OR REPLACE TRIGGER "trg_protect_profiles_privileged_columns" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."protect_profiles_privileged_columns"();



CREATE OR REPLACE TRIGGER "trg_reduce_stock_on_order_conversion" BEFORE UPDATE ON "public"."orders" FOR EACH ROW WHEN ((("old"."status" = 'bag'::"public"."order_status") AND ("new"."status" = ANY (ARRAY['payment_due'::"public"."order_status", 'processing'::"public"."order_status"])))) EXECUTE FUNCTION "public"."reduce_stock_on_order_conversion"();



CREATE OR REPLACE TRIGGER "trg_restore_stock_on_order_cancel" BEFORE UPDATE ON "public"."orders" FOR EACH ROW EXECUTE FUNCTION "public"."restore_stock_on_order_cancel"();



CREATE OR REPLACE TRIGGER "trg_validate_active_order_item_stock" BEFORE INSERT OR UPDATE OF "quantity", "offer_id" ON "public"."order_items" FOR EACH ROW EXECUTE FUNCTION "public"."validate_active_order_item_stock"();



CREATE OR REPLACE TRIGGER "update_attribute_options_updated_at" BEFORE UPDATE ON "public"."attribute_options" FOR EACH ROW EXECUTE FUNCTION "public"."set_current_timestamp_updated_at"();



CREATE OR REPLACE TRIGGER "update_attributes_updated_at" BEFORE UPDATE ON "public"."attributes" FOR EACH ROW EXECUTE FUNCTION "public"."set_current_timestamp_updated_at"();



CREATE OR REPLACE TRIGGER "update_brands_updated_at" BEFORE UPDATE ON "public"."brands" FOR EACH ROW EXECUTE FUNCTION "public"."set_current_timestamp_updated_at"();



CREATE OR REPLACE TRIGGER "update_categories_updated_at" BEFORE UPDATE ON "public"."categories" FOR EACH ROW EXECUTE FUNCTION "public"."set_current_timestamp_updated_at"();



CREATE OR REPLACE TRIGGER "update_collections_updated_at" BEFORE UPDATE ON "public"."collections" FOR EACH ROW EXECUTE FUNCTION "public"."set_current_timestamp_updated_at"();



CREATE OR REPLACE TRIGGER "update_discounts_updated_at" BEFORE UPDATE ON "public"."discounts" FOR EACH ROW EXECUTE FUNCTION "public"."set_current_timestamp_updated_at"();



CREATE OR REPLACE TRIGGER "update_offers_updated_at" BEFORE UPDATE ON "public"."offers" FOR EACH ROW EXECUTE FUNCTION "public"."set_current_timestamp_updated_at"();



CREATE OR REPLACE TRIGGER "update_order_items_updated_at" BEFORE UPDATE ON "public"."order_items" FOR EACH ROW EXECUTE FUNCTION "public"."set_current_timestamp_updated_at"();



CREATE OR REPLACE TRIGGER "update_orders_updated_at" BEFORE UPDATE ON "public"."orders" FOR EACH ROW EXECUTE FUNCTION "public"."set_current_timestamp_updated_at"();



CREATE OR REPLACE TRIGGER "update_postal_addresses_updated_at" BEFORE UPDATE ON "public"."postal_addresses" FOR EACH ROW EXECUTE FUNCTION "public"."set_current_timestamp_updated_at"();



CREATE OR REPLACE TRIGGER "update_product_attribute_values_updated_at" BEFORE UPDATE ON "public"."product_attribute_values" FOR EACH ROW EXECUTE FUNCTION "public"."set_current_timestamp_updated_at"();



CREATE OR REPLACE TRIGGER "update_product_variants_updated_at" BEFORE UPDATE ON "public"."product_variants" FOR EACH ROW EXECUTE FUNCTION "public"."set_current_timestamp_updated_at"();



CREATE OR REPLACE TRIGGER "update_products_updated_at" BEFORE UPDATE ON "public"."products" FOR EACH ROW EXECUTE FUNCTION "public"."set_current_timestamp_updated_at"();



CREATE OR REPLACE TRIGGER "update_profiles_updated_at" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."set_current_timestamp_updated_at"();



CREATE OR REPLACE TRIGGER "update_reviews_updated_at" BEFORE UPDATE ON "public"."reviews" FOR EACH ROW EXECUTE FUNCTION "public"."set_current_timestamp_updated_at"();



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'attribute_options_attribute_id_fkey' AND conrelid = '"public"."attribute_options"'::regclass) THEN
    ALTER TABLE ONLY "public"."attribute_options"
    ADD CONSTRAINT "attribute_options_attribute_id_fkey" FOREIGN KEY ("attribute_id") REFERENCES "public"."attributes"("id") ON DELETE CASCADE;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'categories_parent_id_fkey' AND conrelid = '"public"."categories"'::regclass) THEN
    ALTER TABLE ONLY "public"."categories"
    ADD CONSTRAINT "categories_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id") ON DELETE CASCADE;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'collection_items_collection_id_fkey' AND conrelid = '"public"."collection_items"'::regclass) THEN
    ALTER TABLE ONLY "public"."collection_items"
    ADD CONSTRAINT "collection_items_collection_id_fkey" FOREIGN KEY ("collection_id") REFERENCES "public"."collections"("id") ON DELETE CASCADE;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'collection_items_product_id_fkey' AND conrelid = '"public"."collection_items"'::regclass) THEN
    ALTER TABLE ONLY "public"."collection_items"
    ADD CONSTRAINT "collection_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE CASCADE;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'fk_product_attribute_values_composite' AND conrelid = '"public"."product_attribute_values"'::regclass) THEN
    ALTER TABLE ONLY "public"."product_attribute_values"
    ADD CONSTRAINT "fk_product_attribute_values_composite" FOREIGN KEY ("attribute_id", "option_id") REFERENCES "public"."attribute_options"("attribute_id", "id") ON DELETE CASCADE;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offer_discounts_discount_id_fkey' AND conrelid = '"public"."offer_discounts"'::regclass) THEN
    ALTER TABLE ONLY "public"."offer_discounts"
    ADD CONSTRAINT "offer_discounts_discount_id_fkey" FOREIGN KEY ("discount_id") REFERENCES "public"."discounts"("id") ON DELETE CASCADE;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offer_discounts_offer_id_fkey' AND conrelid = '"public"."offer_discounts"'::regclass) THEN
    ALTER TABLE ONLY "public"."offer_discounts"
    ADD CONSTRAINT "offer_discounts_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE CASCADE;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'offers_variant_id_fkey' AND conrelid = '"public"."offers"'::regclass) THEN
    ALTER TABLE ONLY "public"."offers"
    ADD CONSTRAINT "offers_variant_id_fkey" FOREIGN KEY ("variant_id") REFERENCES "public"."product_variants"("id") ON DELETE RESTRICT;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'order_items_offer_id_fkey' AND conrelid = '"public"."order_items"'::regclass) THEN
    ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "order_items_offer_id_fkey" FOREIGN KEY ("offer_id") REFERENCES "public"."offers"("id") ON DELETE RESTRICT;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'order_items_order_id_fkey' AND conrelid = '"public"."order_items"'::regclass) THEN
    ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE CASCADE;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_discount_id_fkey' AND conrelid = '"public"."orders"'::regclass) THEN
    ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_discount_id_fkey" FOREIGN KEY ("discount_id") REFERENCES "public"."discounts"("id") ON DELETE RESTRICT;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'orders_user_id_fkey' AND conrelid = '"public"."orders"'::regclass) THEN
    ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE RESTRICT;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'postal_addresses_user_id_fkey' AND conrelid = '"public"."postal_addresses"'::regclass) THEN
    ALTER TABLE ONLY "public"."postal_addresses"
    ADD CONSTRAINT "postal_addresses_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'product_attribute_values_attribute_id_fkey' AND conrelid = '"public"."product_attribute_values"'::regclass) THEN
    ALTER TABLE ONLY "public"."product_attribute_values"
    ADD CONSTRAINT "product_attribute_values_attribute_id_fkey" FOREIGN KEY ("attribute_id") REFERENCES "public"."attributes"("id") ON DELETE CASCADE;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'product_attribute_values_product_id_fkey' AND conrelid = '"public"."product_attribute_values"'::regclass) THEN
    ALTER TABLE ONLY "public"."product_attribute_values"
    ADD CONSTRAINT "product_attribute_values_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE CASCADE;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'product_categories_category_id_fkey' AND conrelid = '"public"."product_categories"'::regclass) THEN
    ALTER TABLE ONLY "public"."product_categories"
    ADD CONSTRAINT "product_categories_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE CASCADE;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'product_categories_product_id_fkey' AND conrelid = '"public"."product_categories"'::regclass) THEN
    ALTER TABLE ONLY "public"."product_categories"
    ADD CONSTRAINT "product_categories_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE CASCADE;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'product_variants_color_fkey' AND conrelid = '"public"."product_variants"'::regclass) THEN
    ALTER TABLE ONLY "public"."product_variants"
    ADD CONSTRAINT "product_variants_color_fkey" FOREIGN KEY ("color") REFERENCES "public"."color_dictionary"("name") ON DELETE RESTRICT;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'product_variants_product_id_fkey' AND conrelid = '"public"."product_variants"'::regclass) THEN
    ALTER TABLE ONLY "public"."product_variants"
    ADD CONSTRAINT "product_variants_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE CASCADE;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'products_brand_id_fkey' AND conrelid = '"public"."products"'::regclass) THEN
    ALTER TABLE ONLY "public"."products"
    ADD CONSTRAINT "products_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id") ON DELETE RESTRICT;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'profiles_id_fkey' AND conrelid = '"public"."profiles"'::regclass) THEN
    ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reviews_product_id_fkey' AND conrelid = '"public"."reviews"'::regclass) THEN
    ALTER TABLE ONLY "public"."reviews"
    ADD CONSTRAINT "reviews_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE CASCADE;
  END IF;
END $$;



DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'reviews_user_id_fkey' AND conrelid = '"public"."reviews"'::regclass) THEN
    ALTER TABLE ONLY "public"."reviews"
    ADD CONSTRAINT "reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id") ON DELETE CASCADE;
  END IF;
END $$;



ALTER TABLE "public"."attribute_options" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."attributes" ENABLE ROW LEVEL SECURITY;


DO $$ BEGIN
CREATE POLICY "attributes_admin_all" ON "public"."attributes" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "attributes_public_read" ON "public"."attributes" FOR SELECT USING (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



ALTER TABLE "public"."brands" ENABLE ROW LEVEL SECURITY;


DO $$ BEGIN
CREATE POLICY "brands_admin_all" ON "public"."brands" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "brands_public_read" ON "public"."brands" FOR SELECT USING (("is_active" = true));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



ALTER TABLE "public"."categories" ENABLE ROW LEVEL SECURITY;


DO $$ BEGIN
CREATE POLICY "categories_admin_all" ON "public"."categories" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "categories_public_read" ON "public"."categories" FOR SELECT USING (("is_active" = true));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



ALTER TABLE "public"."collection_items" ENABLE ROW LEVEL SECURITY;


DO $$ BEGIN
CREATE POLICY "collection_items_admin_all" ON "public"."collection_items" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "collection_items_public_read" ON "public"."collection_items" FOR SELECT USING (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



ALTER TABLE "public"."collections" ENABLE ROW LEVEL SECURITY;


DO $$ BEGIN
CREATE POLICY "collections_admin_all" ON "public"."collections" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "collections_public_read" ON "public"."collections" FOR SELECT USING (("is_active" = true));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



ALTER TABLE "public"."color_dictionary" ENABLE ROW LEVEL SECURITY;


DO $$ BEGIN
CREATE POLICY "color_dictionary_admin_all" ON "public"."color_dictionary" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "color_dictionary_public_read" ON "public"."color_dictionary" FOR SELECT USING (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



ALTER TABLE "public"."discounts" ENABLE ROW LEVEL SECURITY;


DO $$ BEGIN
CREATE POLICY "discounts_admin_all" ON "public"."discounts" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "discounts_storefront_read" ON "public"."discounts" FOR SELECT USING ((("is_active" = true) AND ("discount_code" IS NULL)));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



ALTER TABLE "public"."offer_discounts" ENABLE ROW LEVEL SECURITY;


DO $$ BEGIN
CREATE POLICY "offer_discounts_admin_all" ON "public"."offer_discounts" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "offer_discounts_public_read" ON "public"."offer_discounts" FOR SELECT USING (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



ALTER TABLE "public"."offers" ENABLE ROW LEVEL SECURITY;


DO $$ BEGIN
CREATE POLICY "offers_admin_all" ON "public"."offers" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "offers_public_read" ON "public"."offers" FOR SELECT USING ((("status" = 'active'::"public"."offer_status") AND ("quantity" > 0) AND (EXISTS ( SELECT 1
   FROM ("public"."product_variants" "pv"
     JOIN "public"."products" "p" ON (("pv"."product_id" = "p"."id")))
  WHERE (("pv"."id" = "offers"."variant_id") AND ("pv"."is_active" = true) AND ("p"."is_active" = true))))));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "options_admin_all" ON "public"."attribute_options" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "options_public_read" ON "public"."attribute_options" FOR SELECT USING (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



ALTER TABLE "public"."order_items" ENABLE ROW LEVEL SECURITY;


DO $$ BEGIN
CREATE POLICY "order_items_admin_all" ON "public"."order_items" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "order_items_owner_read" ON "public"."order_items" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."orders" "o"
  WHERE (("o"."id" = "order_items"."order_id") AND (("o"."user_id" = "auth"."uid"()) OR ("o"."sid" = "public"."session_id"()))))));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



ALTER TABLE "public"."orders" ENABLE ROW LEVEL SECURITY;


DO $$ BEGIN
CREATE POLICY "orders_admin_all" ON "public"."orders" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "orders_owner_read" ON "public"."orders" FOR SELECT USING ((("auth"."uid"() = "user_id") OR ("sid" = "public"."session_id"())));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "orders_owner_update" ON "public"."orders" FOR UPDATE USING ((("auth"."uid"() = "user_id") OR ("sid" = "public"."session_id"()))) WITH CHECK ((("auth"."uid"() = "user_id") OR ("sid" = "public"."session_id"())));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "pav_admin_all" ON "public"."product_attribute_values" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "pav_public_read" ON "public"."product_attribute_values" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM ("public"."product_variants" "pv"
     JOIN "public"."products" "p" ON (("pv"."product_id" = "p"."id")))
  WHERE (("pv"."product_id" = "product_attribute_values"."product_id") AND ("pv"."is_active" = true) AND ("p"."is_active" = true)))));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "pc_admin_all" ON "public"."product_categories" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "pc_public_read" ON "public"."product_categories" FOR SELECT USING (((EXISTS ( SELECT 1
   FROM "public"."products" "p"
  WHERE (("p"."id" = "product_categories"."product_id") AND ("p"."is_active" = true)))) AND (EXISTS ( SELECT 1
   FROM "public"."categories" "c"
  WHERE (("c"."id" = "product_categories"."category_id") AND ("c"."is_active" = true))))));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



ALTER TABLE "public"."postal_addresses" ENABLE ROW LEVEL SECURITY;


DO $$ BEGIN
CREATE POLICY "postal_addresses_admin_all" ON "public"."postal_addresses" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "postal_addresses_owner_all" ON "public"."postal_addresses" TO "authenticated" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



ALTER TABLE "public"."product_attribute_values" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."product_categories" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."product_variants" ENABLE ROW LEVEL SECURITY;


DO $$ BEGIN
CREATE POLICY "product_variants_admin_all" ON "public"."product_variants" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "product_variants_public_read" ON "public"."product_variants" FOR SELECT USING ((("is_active" = true) AND (EXISTS ( SELECT 1
   FROM "public"."products" "p"
  WHERE (("p"."id" = "product_variants"."product_id") AND ("p"."is_active" = true))))));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



ALTER TABLE "public"."products" ENABLE ROW LEVEL SECURITY;


DO $$ BEGIN
CREATE POLICY "products_admin_all" ON "public"."products" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "products_public_read" ON "public"."products" FOR SELECT USING (("is_active" = true));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


DO $$ BEGIN
CREATE POLICY "profiles_admin_all" ON "public"."profiles" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "profiles_owner_read" ON "public"."profiles" FOR SELECT TO "authenticated" USING (("auth"."uid"() = "id"));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "profiles_owner_update" ON "public"."profiles" FOR UPDATE TO "authenticated" USING (("auth"."uid"() = "id")) WITH CHECK (("auth"."uid"() = "id"));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



ALTER TABLE "public"."reviews" ENABLE ROW LEVEL SECURITY;


DO $$ BEGIN
CREATE POLICY "reviews_admin_all" ON "public"."reviews" TO "authenticated" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "reviews_owner_insert" ON "public"."reviews" FOR INSERT TO "authenticated" WITH CHECK ((("auth"."uid"() = "user_id") AND ("status" = 'pending'::"text")));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "reviews_read_policy" ON "public"."reviews" FOR SELECT USING ((("status" = 'approved'::"text") OR ("auth"."uid"() = "user_id")));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



ALTER TABLE "public"."store_config" ENABLE ROW LEVEL SECURITY;


DO $$ BEGIN
CREATE POLICY "store_config_admin_write" ON "public"."store_config" USING ("public"."is_admin"());
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



DO $$ BEGIN
CREATE POLICY "store_config_read" ON "public"."store_config" FOR SELECT USING (true);
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;



GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";



GRANT ALL ON FUNCTION "public"."add_offer_to_bag"("p_offer_id" "uuid", "p_quantity" integer, "p_user_id" "uuid", "p_session_id" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."add_offer_to_bag"("p_offer_id" "uuid", "p_quantity" integer, "p_user_id" "uuid", "p_session_id" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_offer_to_bag"("p_offer_id" "uuid", "p_quantity" integer, "p_user_id" "uuid", "p_session_id" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."add_to_bag"("p_order_id" "uuid", "p_offer_id" "uuid", "p_quantity" integer, "p_session_id" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."add_to_bag"("p_order_id" "uuid", "p_offer_id" "uuid", "p_quantity" integer, "p_session_id" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."add_to_bag"("p_order_id" "uuid", "p_offer_id" "uuid", "p_quantity" integer, "p_session_id" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."apply_bag_coupon"("p_order_id" "uuid", "p_code" "text", "p_session_id" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."apply_bag_coupon"("p_order_id" "uuid", "p_code" "text", "p_session_id" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."apply_bag_coupon"("p_order_id" "uuid", "p_code" "text", "p_session_id" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."asset_url"("p_key" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."asset_url"("p_key" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."asset_url"("p_key" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."asset_urls"("p_keys" "text"[]) TO "anon";
GRANT ALL ON FUNCTION "public"."asset_urls"("p_keys" "text"[]) TO "authenticated";
GRANT ALL ON FUNCTION "public"."asset_urls"("p_keys" "text"[]) TO "service_role";



REVOKE ALL ON FUNCTION "public"."cascade_variant_slug_on_group_update"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."cascade_variant_slug_on_group_update"() TO "anon";
GRANT ALL ON FUNCTION "public"."cascade_variant_slug_on_group_update"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."cascade_variant_slug_on_group_update"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."check_discount_expiry"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."check_discount_expiry"() TO "anon";
GRANT ALL ON FUNCTION "public"."check_discount_expiry"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."check_discount_expiry"() TO "service_role";



GRANT ALL ON FUNCTION "public"."checkout_bag"("p_order_id" "uuid", "p_session_id" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."checkout_bag"("p_order_id" "uuid", "p_session_id" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."checkout_bag"("p_order_id" "uuid", "p_session_id" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."claim_guest_orders"("p_user_id" "uuid", "p_session_id" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."claim_guest_orders"("p_user_id" "uuid", "p_session_id" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."claim_guest_orders"("p_user_id" "uuid", "p_session_id" "text") TO "authenticated";



GRANT ALL ON FUNCTION "public"."collection_product_ids"("p_collection_slug" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."collection_product_ids"("p_collection_slug" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."collection_product_ids"("p_collection_slug" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."compute_variant_slug"("p_parent_slug" "text", "p_storage" "text", "p_color" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."compute_variant_slug"("p_parent_slug" "text", "p_storage" "text", "p_color" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."compute_variant_slug"("p_parent_slug" "text", "p_storage" "text", "p_color" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."compute_variant_slug"("p_parent_slug" "text", "p_storage" "text", "p_color" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."condition_rank"("p_condition" "public"."condition_grade") TO "anon";
GRANT ALL ON FUNCTION "public"."condition_rank"("p_condition" "public"."condition_grade") TO "authenticated";
GRANT ALL ON FUNCTION "public"."condition_rank"("p_condition" "public"."condition_grade") TO "service_role";



REVOKE ALL ON FUNCTION "public"."decrement_discount_uses_on_order_cancel"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."decrement_discount_uses_on_order_cancel"() TO "anon";
GRANT ALL ON FUNCTION "public"."decrement_discount_uses_on_order_cancel"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."decrement_discount_uses_on_order_cancel"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."email_has_account"("p_email" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."email_has_account"("p_email" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."email_has_account"("p_email" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."email_has_account"("p_email" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."expire_stale_payment_due_orders"("p_interval_minutes" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."expire_stale_payment_due_orders"("p_interval_minutes" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."expire_stale_payment_due_orders"("p_interval_minutes" integer) TO "service_role";



REVOKE ALL ON FUNCTION "public"."gen_random_uuid_v7"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."gen_random_uuid_v7"() TO "anon";
GRANT ALL ON FUNCTION "public"."gen_random_uuid_v7"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."gen_random_uuid_v7"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."generate_variant_slug"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."generate_variant_slug"() TO "anon";
GRANT ALL ON FUNCTION "public"."generate_variant_slug"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."generate_variant_slug"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_bag_item_siblings"("p_order_item_id" "uuid", "p_session_id" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_bag_item_siblings"("p_order_item_id" "uuid", "p_session_id" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_bag_item_siblings"("p_order_item_id" "uuid", "p_session_id" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."get_category_breadcrumb_cte"("p_slug" "text") FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."get_category_breadcrumb_cte"("p_slug" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_category_breadcrumb_cte"("p_slug" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_category_breadcrumb_cte"("p_slug" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_deposit_rate"("p_price" numeric) TO "anon";
GRANT ALL ON FUNCTION "public"."get_deposit_rate"("p_price" numeric) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_deposit_rate"("p_price" numeric) TO "service_role";



GRANT ALL ON FUNCTION "public"."get_facet_counts"("p_category_slug" "text", "p_filter_categories" "text"[], "p_filter_brands" "text"[], "p_filter_colors" "text"[], "p_conditions" "text"[], "p_storage" "text"[], "p_attributes" "jsonb", "p_price_min" numeric, "p_price_max" numeric, "p_search_query" "text", "p_has_discount" boolean, "p_collection_slug" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_facet_counts"("p_category_slug" "text", "p_filter_categories" "text"[], "p_filter_brands" "text"[], "p_filter_colors" "text"[], "p_conditions" "text"[], "p_storage" "text"[], "p_attributes" "jsonb", "p_price_min" numeric, "p_price_max" numeric, "p_search_query" "text", "p_has_discount" boolean, "p_collection_slug" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_facet_counts"("p_category_slug" "text", "p_filter_categories" "text"[], "p_filter_brands" "text"[], "p_filter_colors" "text"[], "p_conditions" "text"[], "p_storage" "text"[], "p_attributes" "jsonb", "p_price_min" numeric, "p_price_max" numeric, "p_search_query" "text", "p_has_discount" boolean, "p_collection_slug" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_filtered_products"("p_category_slug" "text", "p_filter_categories" "text"[], "p_filter_brands" "text"[], "p_filter_colors" "text"[], "p_conditions" "text"[], "p_storage" "text"[], "p_attributes" "jsonb", "p_price_min" numeric, "p_price_max" numeric, "p_has_discount" boolean, "p_sort" "text", "p_limit" integer, "p_offset" integer, "p_search_query" "text", "p_collection_slug" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_filtered_products"("p_category_slug" "text", "p_filter_categories" "text"[], "p_filter_brands" "text"[], "p_filter_colors" "text"[], "p_conditions" "text"[], "p_storage" "text"[], "p_attributes" "jsonb", "p_price_min" numeric, "p_price_max" numeric, "p_has_discount" boolean, "p_sort" "text", "p_limit" integer, "p_offset" integer, "p_search_query" "text", "p_collection_slug" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_filtered_products"("p_category_slug" "text", "p_filter_categories" "text"[], "p_filter_brands" "text"[], "p_filter_colors" "text"[], "p_conditions" "text"[], "p_storage" "text"[], "p_attributes" "jsonb", "p_price_min" numeric, "p_price_max" numeric, "p_has_discount" boolean, "p_sort" "text", "p_limit" integer, "p_offset" integer, "p_search_query" "text", "p_collection_slug" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_or_create_bag"("p_user_id" "uuid", "p_session_id" "text", "p_bag_type" "public"."bag_type") TO "anon";
GRANT ALL ON FUNCTION "public"."get_or_create_bag"("p_user_id" "uuid", "p_session_id" "text", "p_bag_type" "public"."bag_type") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_or_create_bag"("p_user_id" "uuid", "p_session_id" "text", "p_bag_type" "public"."bag_type") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_pdp_data"("p_slug" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_pdp_data"("p_slug" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_pdp_data"("p_slug" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_search_suggestions"("p_query" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."get_search_suggestions"("p_query" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_search_suggestions"("p_query" "text") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_top_brands"("limit_count" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."get_top_brands"("limit_count" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_top_brands"("limit_count" integer) TO "service_role";



REVOKE ALL ON FUNCTION "public"."handle_new_user"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."handle_order_payment_state_transition"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."handle_order_payment_state_transition"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_order_payment_state_transition"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_order_payment_state_transition"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."increment_discount_uses_on_order"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."increment_discount_uses_on_order"() TO "anon";
GRANT ALL ON FUNCTION "public"."increment_discount_uses_on_order"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."increment_discount_uses_on_order"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."is_admin"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."is_admin"() TO "anon";
GRANT ALL ON FUNCTION "public"."is_admin"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_admin"() TO "service_role";



GRANT ALL ON FUNCTION "public"."offer_image_urls"("p_offer_images" "text"[], "p_variant_images" "text"[], "p_product_image" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."offer_image_urls"("p_offer_images" "text"[], "p_variant_images" "text"[], "p_product_image" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."offer_image_urls"("p_offer_images" "text"[], "p_variant_images" "text"[], "p_product_image" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."protect_profiles_privileged_columns"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."protect_profiles_privileged_columns"() TO "anon";
GRANT ALL ON FUNCTION "public"."protect_profiles_privileged_columns"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."protect_profiles_privileged_columns"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."reduce_stock_on_order_conversion"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."reduce_stock_on_order_conversion"() TO "anon";
GRANT ALL ON FUNCTION "public"."reduce_stock_on_order_conversion"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."reduce_stock_on_order_conversion"() TO "service_role";



GRANT ALL ON FUNCTION "public"."remove_bag_item"("p_order_item_id" "uuid", "p_session_id" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."remove_bag_item"("p_order_item_id" "uuid", "p_session_id" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."remove_bag_item"("p_order_item_id" "uuid", "p_session_id" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."restore_stock_on_order_cancel"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."restore_stock_on_order_cancel"() TO "anon";
GRANT ALL ON FUNCTION "public"."restore_stock_on_order_cancel"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."restore_stock_on_order_cancel"() TO "service_role";



GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "anon";
GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."rls_auto_enable"() TO "service_role";



GRANT ALL ON FUNCTION "public"."session_id"() TO "service_role";



REVOKE ALL ON FUNCTION "public"."set_current_timestamp_updated_at"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."set_current_timestamp_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."set_current_timestamp_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_current_timestamp_updated_at"() TO "service_role";



GRANT ALL ON FUNCTION "public"."url_encode"("p_input" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."url_encode"("p_input" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."url_encode"("p_input" "text") TO "service_role";



REVOKE ALL ON FUNCTION "public"."validate_active_order_item_stock"() FROM PUBLIC;
GRANT ALL ON FUNCTION "public"."validate_active_order_item_stock"() TO "anon";
GRANT ALL ON FUNCTION "public"."validate_active_order_item_stock"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."validate_active_order_item_stock"() TO "service_role";



GRANT ALL ON FUNCTION "public"."whatsapp_offer_url"("p_product_name" "text", "p_variant" "text", "p_sku" "text", "p_slug" "text") TO "anon";
GRANT ALL ON FUNCTION "public"."whatsapp_offer_url"("p_product_name" "text", "p_variant" "text", "p_sku" "text", "p_slug" "text") TO "authenticated";
GRANT ALL ON FUNCTION "public"."whatsapp_offer_url"("p_product_name" "text", "p_variant" "text", "p_sku" "text", "p_slug" "text") TO "service_role";



GRANT ALL ON TABLE "public"."attribute_options" TO "anon";
GRANT ALL ON TABLE "public"."attribute_options" TO "authenticated";
GRANT ALL ON TABLE "public"."attribute_options" TO "service_role";



GRANT ALL ON TABLE "public"."attributes" TO "anon";
GRANT ALL ON TABLE "public"."attributes" TO "authenticated";
GRANT ALL ON TABLE "public"."attributes" TO "service_role";



GRANT ALL ON TABLE "public"."brands" TO "anon";
GRANT ALL ON TABLE "public"."brands" TO "authenticated";
GRANT ALL ON TABLE "public"."brands" TO "service_role";



GRANT ALL ON TABLE "public"."categories" TO "anon";
GRANT ALL ON TABLE "public"."categories" TO "authenticated";
GRANT ALL ON TABLE "public"."categories" TO "service_role";



GRANT ALL ON TABLE "public"."collection_items" TO "anon";
GRANT ALL ON TABLE "public"."collection_items" TO "authenticated";
GRANT ALL ON TABLE "public"."collection_items" TO "service_role";



GRANT ALL ON TABLE "public"."collections" TO "anon";
GRANT ALL ON TABLE "public"."collections" TO "authenticated";
GRANT ALL ON TABLE "public"."collections" TO "service_role";



GRANT ALL ON TABLE "public"."color_dictionary" TO "anon";
GRANT ALL ON TABLE "public"."color_dictionary" TO "authenticated";
GRANT ALL ON TABLE "public"."color_dictionary" TO "service_role";



GRANT ALL ON TABLE "public"."discounts" TO "anon";
GRANT ALL ON TABLE "public"."discounts" TO "authenticated";
GRANT ALL ON TABLE "public"."discounts" TO "service_role";



GRANT ALL ON TABLE "public"."offer_discounts" TO "anon";
GRANT ALL ON TABLE "public"."offer_discounts" TO "authenticated";
GRANT ALL ON TABLE "public"."offer_discounts" TO "service_role";



GRANT ALL ON TABLE "public"."offers" TO "anon";
GRANT ALL ON TABLE "public"."offers" TO "authenticated";
GRANT ALL ON TABLE "public"."offers" TO "service_role";



GRANT ALL ON TABLE "public"."order_items" TO "anon";
GRANT ALL ON TABLE "public"."order_items" TO "authenticated";
GRANT ALL ON TABLE "public"."order_items" TO "service_role";



GRANT ALL ON TABLE "public"."orders" TO "anon";
GRANT ALL ON TABLE "public"."orders" TO "authenticated";
GRANT ALL ON TABLE "public"."orders" TO "service_role";



GRANT ALL ON TABLE "public"."postal_addresses" TO "anon";
GRANT ALL ON TABLE "public"."postal_addresses" TO "authenticated";
GRANT ALL ON TABLE "public"."postal_addresses" TO "service_role";



GRANT ALL ON TABLE "public"."product_attribute_values" TO "anon";
GRANT ALL ON TABLE "public"."product_attribute_values" TO "authenticated";
GRANT ALL ON TABLE "public"."product_attribute_values" TO "service_role";



GRANT ALL ON TABLE "public"."product_categories" TO "anon";
GRANT ALL ON TABLE "public"."product_categories" TO "authenticated";
GRANT ALL ON TABLE "public"."product_categories" TO "service_role";



GRANT ALL ON TABLE "public"."product_variants" TO "anon";
GRANT ALL ON TABLE "public"."product_variants" TO "authenticated";
GRANT ALL ON TABLE "public"."product_variants" TO "service_role";



GRANT ALL ON TABLE "public"."products" TO "anon";
GRANT ALL ON TABLE "public"."products" TO "authenticated";
GRANT ALL ON TABLE "public"."products" TO "service_role";



GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



GRANT ALL ON TABLE "public"."reviews" TO "anon";
GRANT ALL ON TABLE "public"."reviews" TO "authenticated";
GRANT ALL ON TABLE "public"."reviews" TO "service_role";



GRANT ALL ON TABLE "public"."store_config" TO "anon";
GRANT ALL ON TABLE "public"."store_config" TO "authenticated";
GRANT ALL ON TABLE "public"."store_config" TO "service_role";



GRANT ALL ON TABLE "public"."vw_admin_inventory_grid" TO "anon";
GRANT ALL ON TABLE "public"."vw_admin_inventory_grid" TO "authenticated";
GRANT ALL ON TABLE "public"."vw_admin_inventory_grid" TO "service_role";



GRANT ALL ON TABLE "public"."vw_admin_products_grid" TO "anon";
GRANT ALL ON TABLE "public"."vw_admin_products_grid" TO "authenticated";
GRANT ALL ON TABLE "public"."vw_admin_products_grid" TO "service_role";



GRANT ALL ON TABLE "public"."vw_bag_totals" TO "anon";
GRANT ALL ON TABLE "public"."vw_bag_totals" TO "authenticated";
GRANT ALL ON TABLE "public"."vw_bag_totals" TO "service_role";



GRANT ALL ON TABLE "public"."vw_category_seo_jsonld" TO "anon";
GRANT ALL ON TABLE "public"."vw_category_seo_jsonld" TO "authenticated";
GRANT ALL ON TABLE "public"."vw_category_seo_jsonld" TO "service_role";



GRANT ALL ON TABLE "public"."vw_storefront_plp" TO "anon";
GRANT ALL ON TABLE "public"."vw_storefront_plp" TO "authenticated";
GRANT ALL ON TABLE "public"."vw_storefront_plp" TO "service_role";



GRANT ALL ON TABLE "public"."vw_collection_seo_jsonld" TO "anon";
GRANT ALL ON TABLE "public"."vw_collection_seo_jsonld" TO "authenticated";
GRANT ALL ON TABLE "public"."vw_collection_seo_jsonld" TO "service_role";



GRANT ALL ON TABLE "public"."vw_global_seo_jsonld" TO "anon";
GRANT ALL ON TABLE "public"."vw_global_seo_jsonld" TO "authenticated";
GRANT ALL ON TABLE "public"."vw_global_seo_jsonld" TO "service_role";



GRANT ALL ON TABLE "public"."vw_homepage_collections" TO "anon";
GRANT ALL ON TABLE "public"."vw_homepage_collections" TO "authenticated";
GRANT ALL ON TABLE "public"."vw_homepage_collections" TO "service_role";



GRANT ALL ON TABLE "public"."vw_order_items" TO "anon";
GRANT ALL ON TABLE "public"."vw_order_items" TO "authenticated";
GRANT ALL ON TABLE "public"."vw_order_items" TO "service_role";



GRANT ALL ON TABLE "public"."vw_order_receipts" TO "anon";
GRANT ALL ON TABLE "public"."vw_order_receipts" TO "authenticated";
GRANT ALL ON TABLE "public"."vw_order_receipts" TO "service_role";



GRANT ALL ON TABLE "public"."vw_order_seo_jsonld" TO "anon";
GRANT ALL ON TABLE "public"."vw_order_seo_jsonld" TO "authenticated";
GRANT ALL ON TABLE "public"."vw_order_seo_jsonld" TO "service_role";



GRANT ALL ON TABLE "public"."vw_product_reviews_stats" TO "anon";
GRANT ALL ON TABLE "public"."vw_product_reviews_stats" TO "authenticated";
GRANT ALL ON TABLE "public"."vw_product_reviews_stats" TO "service_role";



GRANT ALL ON TABLE "public"."vw_product_seo_jsonld" TO "anon";
GRANT ALL ON TABLE "public"."vw_product_seo_jsonld" TO "authenticated";
GRANT ALL ON TABLE "public"."vw_product_seo_jsonld" TO "service_role";



GRANT ALL ON TABLE "public"."vw_storefront_bag_items" TO "anon";
GRANT ALL ON TABLE "public"."vw_storefront_bag_items" TO "authenticated";
GRANT ALL ON TABLE "public"."vw_storefront_bag_items" TO "service_role";



GRANT ALL ON TABLE "public"."vw_storefront_categories" TO "anon";
GRANT ALL ON TABLE "public"."vw_storefront_categories" TO "authenticated";
GRANT ALL ON TABLE "public"."vw_storefront_categories" TO "service_role";



GRANT ALL ON TABLE "public"."vw_storefront_collections" TO "anon";
GRANT ALL ON TABLE "public"."vw_storefront_collections" TO "authenticated";
GRANT ALL ON TABLE "public"."vw_storefront_collections" TO "service_role";



ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";







