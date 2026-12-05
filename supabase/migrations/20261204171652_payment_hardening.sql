-- Full payment normalization:
-- 1. payment_attempts ledger (single source of truth for gateway interactions)
-- 2. payment_outbox transactional outbox for receipts & quarantine alerts
-- 3. Normalize orders (drop payment_method, gateway_transaction_id, payment_metadata,
--    and trg_handle_order_payment_state_transition; add settled_attempt_id & expires_at)
-- 4. Update vw_order_receipts & vw_order_seo_jsonld to join payment_attempts
-- 5. Atomic two-phase & settlement RPCs (SECURITY DEFINER, SET search_path = '')

CREATE TYPE "public"."payment_attempt_status" AS ENUM (
    'initiated',
    'pending_gateway',
    'succeeded',
    'failed',
    'superseded',
    'expired'
);

CREATE TYPE "public"."outbox_status" AS ENUM (
    'pending',
    'processing',
    'sent',
    'failed'
);

CREATE TABLE IF NOT EXISTS "public"."payment_attempts" (
    "id" "uuid" DEFAULT "public"."gen_random_uuid_v7"() NOT NULL PRIMARY KEY,
    "order_id" "uuid" NOT NULL REFERENCES "public"."orders"("id") ON DELETE CASCADE,
    "method" "public"."payment_method" NOT NULL,
    "status" "public"."payment_attempt_status" DEFAULT 'initiated'::"public"."payment_attempt_status" NOT NULL,
    "gateway_tx_id" "text" UNIQUE,
    "receipt_number" "text",
    "amount" numeric(12,2) NOT NULL CHECK ("amount" >= 0),
    "currency" "text" NOT NULL,
    "raw_payload" "jsonb" CHECK ("raw_payload" IS NULL OR "jsonb_typeof"("raw_payload") = 'object'),
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

CREATE UNIQUE INDEX "idx_payment_attempts_one_open_per_order"
    ON "public"."payment_attempts" ("order_id")
    WHERE ("status" IN ('initiated'::"public"."payment_attempt_status", 'pending_gateway'::"public"."payment_attempt_status"));

CREATE INDEX "idx_payment_attempts_order_created"
    ON "public"."payment_attempts" ("order_id", "created_at" DESC);

CREATE OR REPLACE TRIGGER "update_payment_attempts_updated_at"
    BEFORE UPDATE ON "public"."payment_attempts"
    FOR EACH ROW EXECUTE FUNCTION "public"."set_current_timestamp_updated_at"();

ALTER TABLE "public"."payment_attempts" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payment_attempts_owner_read"
    ON "public"."payment_attempts"
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM "public"."orders" "o"
            WHERE "o"."id" = "order_id"
              AND ("o"."user_id" = "auth"."uid"() OR "o"."sid" = "public"."session_id"())
        )
    );

CREATE POLICY "payment_attempts_staff_read"
    ON "public"."payment_attempts"
    FOR SELECT
    TO "authenticated"
    USING ((SELECT "public"."authorize"('orders.read'::"text")));

CREATE TABLE IF NOT EXISTS "public"."payment_outbox" (
    "id" "uuid" DEFAULT "public"."gen_random_uuid_v7"() NOT NULL PRIMARY KEY,
    "order_id" "uuid" NOT NULL REFERENCES "public"."orders"("id") ON DELETE CASCADE,
    "attempt_id" "uuid" REFERENCES "public"."payment_attempts"("id") ON DELETE SET NULL,
    "event_type" "text" NOT NULL,
    "payload" "jsonb" DEFAULT '{}'::"jsonb" CHECK ("payload" IS NULL OR "jsonb_typeof"("payload") = 'object'),
    "status" "public"."outbox_status" DEFAULT 'pending'::"public"."outbox_status" NOT NULL,
    "attempts" integer DEFAULT 0 NOT NULL CHECK ("attempts" >= 0),
    "next_attempt_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "last_error" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "processed_at" timestamp with time zone
);

CREATE INDEX "idx_payment_outbox_due"
    ON "public"."payment_outbox" ("next_attempt_at")
    WHERE ("status" IN ('pending'::"public"."outbox_status", 'processing'::"public"."outbox_status"));

CREATE UNIQUE INDEX "idx_payment_outbox_attempt_event"
    ON "public"."payment_outbox" ("attempt_id", "event_type")
    WHERE ("attempt_id" IS NOT NULL);

ALTER TABLE "public"."payment_outbox" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "payment_outbox_staff_read"
    ON "public"."payment_outbox"
    FOR SELECT
    TO "authenticated"
    USING ((SELECT "public"."authorize"('orders.read'::"text")));

-- Add normalized link & reservation TTL to orders
ALTER TABLE "public"."orders"
    ADD COLUMN IF NOT EXISTS "settled_attempt_id" "uuid" REFERENCES "public"."payment_attempts"("id") ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS "expires_at" timestamp with time zone;

-- Re-point vw_order_receipts to payment_attempts before dropping orders payment columns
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
    "pa"."method" AS "payment_method",
    "o"."created_at",
    "o"."updated_at",
    "p"."id" AS "customer_id",
    COALESCE("p"."email", "o"."contact_email") AS "customer_email",
    COALESCE("p"."first_name", ("o"."shipping_address" ->> 'recipientName'::"text"), ("o"."shipping_address" ->> 'recipient_name'::"text"), ''::"text") AS "customer_first_name",
    COALESCE("p"."last_name", ''::"text") AS "customer_last_name",
    COALESCE("p"."phone", "o"."contact_phone") AS "customer_phone",
    "p"."avatar_url" AS "customer_avatar_url",
    "o"."shipping_address",
    "o"."billing_address",
    "pa"."gateway_tx_id",
    "pa"."receipt_number"
   FROM (("public"."orders" "o"
     LEFT JOIN "public"."payment_attempts" "pa" ON (("o"."settled_attempt_id" = "pa"."id")))
     LEFT JOIN "public"."profiles" "p" ON (("o"."user_id" = "p"."id")));

-- Re-point vw_order_seo_jsonld to payment_attempts before dropping orders.payment_method
CREATE OR REPLACE VIEW "public"."vw_order_seo_jsonld" WITH ("security_invoker"='true') AS
 SELECT "o"."id" AS "order_id",
    "jsonb_build_object"(
        '@context', 'https://schema.org',
        '@type', 'Order',
        'merchant', "jsonb_build_object"('@type', 'Organization', 'name', 'Pedie', 'url', 'https://pedie.tech'),
        'orderNumber', "o"."order_number",
        'orderDate', "o"."created_at",
        'orderStatus',
        CASE "o"."status"
            WHEN 'bag'::"public"."order_status" THEN 'https://schema.org/OrderDraft'::"text"
            WHEN 'abandoned'::"public"."order_status" THEN 'https://schema.org/OrderCancelled'::"text"
            WHEN 'payment_due'::"public"."order_status" THEN 'https://schema.org/OrderPaymentDue'::"text"
            WHEN 'processing'::"public"."order_status" THEN 'https://schema.org/OrderProcessing'::"text"
            WHEN 'fulfilled'::"public"."order_status" THEN 'https://schema.org/OrderDelivered'::"text"
            WHEN 'cancelled'::"public"."order_status" THEN 'https://schema.org/OrderCancelled'::"text"
            WHEN 'refunded'::"public"."order_status" THEN 'https://schema.org/OrderReturned'::"text"
            WHEN 'paid_refund_required'::"public"."order_status" THEN 'https://schema.org/OrderProblem'::"text"
            ELSE 'https://schema.org/OrderPaymentDue'::"text"
        END,
        'priceCurrency', "o"."currency",
        'price', "o"."total_amount",
        'acceptedOffer', COALESCE((
            SELECT "jsonb_agg"(
                "jsonb_build_object"(
                    '@type', 'Offer',
                    'price', "oi"."unit_price",
                    'priceCurrency', "o"."currency",
                    'eligibleQuantity', "jsonb_build_object"('@type', 'QuantitativeValue', 'value', "oi"."quantity"),
                    'itemOffered', "jsonb_build_object"(
                        '@type', 'Product',
                        'name', "p"."name",
                        'sku', "off"."sku",
                        'image', COALESCE("public"."asset_url"("off"."images"[1]), ''::"text")
                    )
                )
            ) AS "jsonb_agg"
            FROM ((("public"."order_items" "oi"
              JOIN "public"."offers" "off" ON (("oi"."offer_id" = "off"."id")))
              JOIN "public"."product_variants" "pv" ON (("off"."variant_id" = "pv"."id")))
              JOIN "public"."products" "p" ON (("pv"."product_id" = "p"."id")))
            WHERE ("oi"."order_id" = "o"."id")
        ), '[]'::"jsonb"),
        'customer', "jsonb_build_object"('@type', 'Person', 'email', COALESCE("o"."contact_email", ''::"text"), 'telephone', COALESCE("o"."contact_phone", ''::"text")),
        'shippingAddress',
        CASE
            WHEN ("o"."shipping_address" IS NOT NULL) THEN "jsonb_build_object"('@type', 'PostalAddress', 'name', ("o"."shipping_address" ->> 'recipient_name'::"text"), 'telephone', ("o"."shipping_address" ->> 'recipient_phone'::"text"), 'streetAddress', ("o"."shipping_address" ->> 'road_or_street'::"text"), 'addressLocality', ("o"."shipping_address" ->> 'city_or_town'::"text"), 'addressRegion', ("o"."shipping_address" ->> 'county'::"text"), 'addressCountry', COALESCE(("o"."shipping_address" ->> 'address_country'::"text"), 'KE'::"text"), 'description', ("o"."shipping_address" ->> 'landmark'::"text"))
            ELSE NULL::"jsonb"
        END,
        'billingAddress',
        CASE
            WHEN ("o"."billing_address" IS NOT NULL) THEN "jsonb_build_object"('@type', 'PostalAddress', 'name', ("o"."billing_address" ->> 'recipient_name'::"text"), 'telephone', ("o"."billing_address" ->> 'recipient_phone'::"text"), 'streetAddress', ("o"."billing_address" ->> 'road_or_street'::"text"), 'addressLocality', ("o"."billing_address" ->> 'city_or_town'::"text"), 'addressRegion', ("o"."billing_address" ->> 'county'::"text"), 'addressCountry', COALESCE(("o"."billing_address" ->> 'address_country'::"text"), 'KE'::"text"), 'description', ("o"."billing_address" ->> 'landmark'::"text"))
            ELSE NULL::"jsonb"
        END,
        'discount',
        CASE
            WHEN ("o"."discount_amount" > (0)::numeric) THEN "jsonb_build_object"('@type', 'MonetaryAmount', 'value', "o"."discount_amount", 'currency', "o"."currency")
            ELSE NULL::"jsonb"
        END,
        'paymentMethod',
        CASE "pa"."method"
            WHEN 'mpesa'::"public"."payment_method" THEN 'M-Pesa'::"text"
            WHEN 'paypal'::"public"."payment_method" THEN 'PayPal'::"text"
            ELSE ("pa"."method")::"text"
        END
    ) AS "jsonld"
   FROM ("public"."orders" "o"
     LEFT JOIN "public"."payment_attempts" "pa" ON (("o"."settled_attempt_id" = "pa"."id")));

-- Backfill payment_attempts from orders payment columns before dropping them.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM public.orders WHERE payment_method IS NULL
               AND (gateway_transaction_id IS NOT NULL OR payment_metadata IS NOT NULL
                    OR status IN ('processing','fulfilled','refunded','paid_refund_required'))) THEN
        RAISE EXCEPTION 'Cannot migrate historical payments with unknown payment method';
    END IF;
END;
$$;

WITH migrated AS (
    INSERT INTO public.payment_attempts
        (order_id, method, status, gateway_tx_id, receipt_number, amount, currency, raw_payload, created_at)
    SELECT o.id, o.payment_method,
           CASE WHEN o.status IN ('processing','fulfilled','refunded','paid_refund_required')
                THEN 'succeeded'
                WHEN o.status = 'payment_due' THEN 'pending_gateway'
                ELSE 'expired' END::public.payment_attempt_status,
           COALESCE(CASE WHEN o.payment_method = 'mpesa' THEN o.payment_metadata->>'checkout_request_id' END,
                    o.gateway_transaction_id),
           CASE WHEN o.payment_metadata IS NOT NULL THEN o.gateway_transaction_id END,
           CASE WHEN o.payment_method = 'mpesa' THEN o.amount_due_now ELSE COALESCE(o.gateway_amount,o.amount_due_now) END,
           CASE WHEN o.payment_method = 'mpesa' THEN o.currency::text ELSE COALESCE(o.gateway_currency,o.currency::text) END,
           o.payment_metadata, o.updated_at
    FROM public.orders o
    WHERE o.payment_method IS NOT NULL
    RETURNING id, order_id, status
)
UPDATE public.orders o SET settled_attempt_id = m.id
FROM migrated m WHERE m.order_id = o.id AND m.status = 'succeeded';

-- Drop payment columns and state-transition trigger from orders
DROP TRIGGER IF EXISTS "trg_handle_order_payment_state_transition" ON "public"."orders";
DROP FUNCTION IF EXISTS "public"."handle_order_payment_state_transition"();

ALTER TABLE "public"."orders"
    DROP CONSTRAINT IF EXISTS "orders_gateway_transaction_id_key",
    DROP COLUMN IF EXISTS "payment_method",
    DROP COLUMN IF EXISTS "gateway_transaction_id",
    DROP COLUMN IF EXISTS "payment_metadata";

-- Update checkout_bag to stamp reservation expiry (30 minutes)
CREATE OR REPLACE FUNCTION "public"."checkout_bag"("p_order_id" "uuid", "p_session_id" "text" DEFAULT NULL::"text") RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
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
        RAISE LOG 'checkout_bag failed: order=%, reason=not_found_or_denied', p_order_id;
        RAISE EXCEPTION 'Order not found or access denied';
    END IF;

    IF v_status IS DISTINCT FROM 'bag'::public.order_status THEN
        RAISE LOG 'checkout_bag failed: order=%, status=%, reason=not_a_bag', p_order_id, v_status;
        RAISE EXCEPTION 'Order is not a bag';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.order_items WHERE order_id = p_order_id) THEN
        RAISE LOG 'checkout_bag failed: order=%, reason=empty_order', p_order_id;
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
        RAISE LOG 'checkout_bag failed: order=%, reason=items_unavailable', p_order_id;
        RAISE EXCEPTION 'One or more items in your cart are no longer available';
    END IF;

    UPDATE public.order_items oi
    SET unit_price = off.sale_price, updated_at = now()
    FROM public.offers off
    WHERE oi.offer_id = off.id AND oi.order_id = p_order_id;

    SELECT subtotal, discount_total, shipping_cost, amount_due_now, balance_due, kes_usd_rate, gateway_currency
    INTO v_sub, v_disc, v_ship, v_due, v_balance, v_rate, v_gateway_currency
    FROM public.vw_bag_totals
    WHERE order_id = p_order_id;

    IF v_sub = 0 THEN
        RAISE LOG 'checkout_bag failed: order=%, reason=zero_subtotal', p_order_id;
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
        expires_at = now() + interval '30 minutes',
        updated_at = now()
    WHERE id = p_order_id;

    RETURN p_order_id;
END;
$$;

-- Phase 1: lock order, supersede any open attempt, insert initiated attempt
CREATE OR REPLACE FUNCTION "public"."init_payment_attempt"(
    "p_order_id" "uuid",
    "p_method" "public"."payment_method",
    "p_amount" numeric,
    "p_currency" "text"
) RETURNS "uuid"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
    v_order_status public.order_status;
    v_expires_at timestamptz;
    v_attempt_id uuid;
BEGIN
    SELECT o.status, o.expires_at
    INTO v_order_status, v_expires_at
    FROM public.orders o
    WHERE o.id = p_order_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE LOG 'init_payment_attempt failed: order=%, reason=order_not_found', p_order_id;
        RAISE EXCEPTION 'Order % not found', p_order_id USING ERRCODE = 'P0002';
    END IF;

    IF v_order_status IS DISTINCT FROM 'payment_due'::public.order_status THEN
        RAISE LOG 'init_payment_attempt rejected: order=%, status=%, reason=not_payment_due', p_order_id, v_order_status;
        RAISE EXCEPTION 'Order % is not in payment_due state', p_order_id USING ERRCODE = '22023';
    END IF;

    IF v_expires_at IS NOT NULL AND v_expires_at <= clock_timestamp() THEN
        RAISE LOG 'init_payment_attempt rejected: order=%, expires_at=%, reason=order_expired', p_order_id, v_expires_at;
        RAISE EXCEPTION 'Order % payment window has expired', p_order_id USING ERRCODE = '22023';
    END IF;

    IF p_amount IS NULL OR p_amount < 0 THEN
        RAISE LOG 'init_payment_attempt rejected: order=%, amount=%, reason=invalid_amount', p_order_id, p_amount;
        RAISE EXCEPTION 'Invalid payment attempt amount' USING ERRCODE = '22023';
    END IF;

    UPDATE public.payment_attempts
    SET status = 'superseded'::public.payment_attempt_status,
        updated_at = now()
    WHERE order_id = p_order_id
      AND status IN ('initiated'::public.payment_attempt_status, 'pending_gateway'::public.payment_attempt_status);

    INSERT INTO public.payment_attempts (
        order_id,
        method,
        status,
        amount,
        currency
    ) VALUES (
        p_order_id,
        p_method,
        'initiated'::public.payment_attempt_status,
        p_amount,
        p_currency
    )
    RETURNING id INTO v_attempt_id;

    RETURN v_attempt_id;
END;
$$;

-- Phase 2: attach gateway transaction reference after Daraja/PayPal initiation
CREATE OR REPLACE FUNCTION "public"."complete_payment_attempt"(
    "p_attempt_id" "uuid",
    "p_gateway_tx_id" "text"
) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
    v_status public.payment_attempt_status;
    v_gateway_tx_id text;
BEGIN
    SELECT pa.status, pa.gateway_tx_id
    INTO v_status, v_gateway_tx_id
    FROM public.payment_attempts pa
    WHERE pa.id = p_attempt_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE LOG 'complete_payment_attempt failed: attempt=%, reason=not_found', p_attempt_id;
        RAISE EXCEPTION 'Payment attempt % not found', p_attempt_id USING ERRCODE = 'P0002';
    END IF;

    IF p_gateway_tx_id IS NULL OR trim(p_gateway_tx_id) = '' THEN
        RAISE LOG 'complete_payment_attempt failed: attempt=%, reason=empty_gateway_tx_id', p_attempt_id;
        RAISE EXCEPTION 'Gateway transaction ID is required' USING ERRCODE = '22023';
    END IF;

    IF v_status = 'succeeded'::public.payment_attempt_status THEN
        RAISE LOG 'complete_payment_attempt noop: attempt=%, status=%, stored_gateway_tx_id=%, incoming_gateway_tx_id=%', p_attempt_id, v_status, v_gateway_tx_id, p_gateway_tx_id;
        RETURN;
    END IF;

    IF v_status = 'superseded' THEN
        UPDATE public.payment_attempts SET gateway_tx_id = p_gateway_tx_id
        WHERE id = p_attempt_id AND (gateway_tx_id IS NULL OR gateway_tx_id = p_gateway_tx_id);
        IF NOT FOUND THEN
            RAISE LOG 'complete_payment_attempt rejected: attempt=%, reason=conflicting_reference', p_attempt_id;
            RAISE EXCEPTION 'Conflicting gateway reference';
        END IF;
        RETURN;
    END IF;

    IF v_status NOT IN ('initiated'::public.payment_attempt_status, 'pending_gateway'::public.payment_attempt_status) THEN
        RAISE LOG 'complete_payment_attempt rejected: attempt=%, status=%, reason=invalid_state', p_attempt_id, v_status;
        RAISE EXCEPTION 'Payment attempt % is in state %', p_attempt_id, v_status USING ERRCODE = '22023';
    END IF;

    UPDATE public.payment_attempts
    SET status = 'pending_gateway'::public.payment_attempt_status,
        gateway_tx_id = p_gateway_tx_id,
        updated_at = now()
    WHERE id = p_attempt_id;
END;
$$;

CREATE OR REPLACE FUNCTION "public"."fail_payment_attempt"(
    "p_attempt_id" "uuid",
    "p_raw_payload" "jsonb" DEFAULT NULL::"jsonb"
) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
BEGIN
    UPDATE public.payment_attempts
    SET status = 'failed'::public.payment_attempt_status,
        raw_payload = COALESCE(p_raw_payload, raw_payload),
        updated_at = now()
    WHERE id = p_attempt_id
      AND status IN ('initiated'::public.payment_attempt_status, 'pending_gateway'::public.payment_attempt_status);
END;
$$;

-- Phase 3: idempotent atomic settlement + outbox enqueue + late-callback quarantine
CREATE OR REPLACE FUNCTION "public"."settle_payment_attempt"(
    "p_gateway_tx_id" "text",
    "p_method" "public"."payment_method",
    "p_receipt_number" "text" DEFAULT NULL::"text",
    "p_raw_payload" "jsonb" DEFAULT NULL::"jsonb",
    "p_order_id" "uuid" DEFAULT NULL::"uuid"
) RETURNS TABLE(
    "settled_order_id" "uuid",
    "settled_attempt_id" "uuid",
    "outcome" "text",
    "order_status" "public"."order_status"
)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
    v_attempt public.payment_attempts%ROWTYPE;
    v_order public.orders%ROWTYPE;
    v_items_available boolean;
BEGIN
    IF p_gateway_tx_id IS NULL OR trim(p_gateway_tx_id) = '' THEN
        RAISE LOG 'settle_payment_attempt failed: order=%, reason=empty_gateway_tx_id', p_order_id;
        RAISE EXCEPTION 'Gateway transaction ID is required' USING ERRCODE = '22023';
    END IF;

    SELECT pa.order_id INTO v_order.id FROM public.payment_attempts pa
    WHERE pa.gateway_tx_id = p_gateway_tx_id;

    SELECT o.* INTO v_order FROM public.orders o
    WHERE o.id = COALESCE(v_order.id, p_order_id) FOR UPDATE;
    IF NOT FOUND OR (p_order_id IS NOT NULL AND p_order_id <> v_order.id) THEN
        RAISE LOG 'settle_payment_attempt rejected: order=%, reason=order_mismatch_or_missing', p_order_id;
        RAISE EXCEPTION 'Payment order mismatch or missing' USING ERRCODE = 'P0002';
    END IF;

    SELECT pa.* INTO v_attempt FROM public.payment_attempts pa
    WHERE pa.gateway_tx_id = p_gateway_tx_id AND pa.order_id = v_order.id FOR UPDATE;
    IF FOUND THEN
        IF v_attempt.method <> p_method THEN
            RAISE LOG 'settle_payment_attempt rejected: attempt=%, reason=method_mismatch', v_attempt.id;
            RAISE EXCEPTION 'Payment method mismatch';
        END IF;
    ELSE
        -- Only a completed provider response binding both identifiers can
        -- introduce a new ledger entry. Never guess which open attempt it was.
        IF NOT COALESCE(p_method = 'paypal' AND (
            (p_raw_payload->>'status' = 'COMPLETED' AND p_raw_payload->>'id' = p_gateway_tx_id
             AND p_raw_payload #>> '{purchase_units,0,reference_id}' = v_order.id::text)
            OR (p_raw_payload->>'event_type' = 'PAYMENT.CAPTURE.COMPLETED'
                AND p_raw_payload #>> '{resource,supplementary_data,related_ids,order_id}' = p_gateway_tx_id
                AND COALESCE(p_raw_payload #>> '{resource,custom_id}',p_raw_payload #>> '{resource,purchase_units,0,reference_id}') = v_order.id::text)
        ), false) THEN
            RAISE LOG 'settle_payment_attempt rejected: order=%, reason=unresolved_attempt', p_order_id;
            RAISE EXCEPTION 'Unresolved payment attempt' USING ERRCODE = 'P0002';
        END IF;

        INSERT INTO public.payment_attempts (
            order_id,
            method,
            status,
            gateway_tx_id,
            receipt_number,
            amount,
            currency,
            raw_payload
        ) VALUES (
            v_order.id,
            p_method,
            'succeeded'::public.payment_attempt_status,
            p_gateway_tx_id,
            p_receipt_number,
            COALESCE(v_order.gateway_amount, v_order.amount_due_now),
            COALESCE(v_order.gateway_currency, v_order.currency::text),
            p_raw_payload
        )
        RETURNING * INTO v_attempt;
    END IF;

    IF v_attempt.status = 'succeeded' AND v_order.settled_attempt_id = v_attempt.id THEN
        RETURN QUERY SELECT v_order.id, v_attempt.id, 'already_settled'::text, v_order.status;
        RETURN;
    END IF;

    PERFORM off.id
    FROM public.offers off
    JOIN public.order_items oi ON oi.offer_id = off.id
    WHERE oi.order_id = v_order.id
    FOR UPDATE OF off;

    SELECT NOT EXISTS (
        SELECT 1
        FROM public.order_items oi
        LEFT JOIN public.offers off
          ON oi.offer_id = off.id
         AND off.status = 'active'::public.offer_status
        WHERE oi.order_id = v_order.id
          AND off.id IS NULL
    ) INTO v_items_available;

    IF v_order.status = 'payment_due'::public.order_status
       AND v_order.settled_attempt_id IS NULL
       AND (v_order.expires_at IS NULL OR v_order.expires_at > clock_timestamp())
       AND v_items_available THEN
        UPDATE public.payment_attempts
        SET status = 'succeeded'::public.payment_attempt_status,
            gateway_tx_id = COALESCE(gateway_tx_id, p_gateway_tx_id),
            receipt_number = COALESCE(p_receipt_number, receipt_number),
            raw_payload = COALESCE(p_raw_payload, raw_payload),
            updated_at = now()
        WHERE id = v_attempt.id;

        UPDATE public.orders
        SET status = 'processing'::public.order_status,
            settled_attempt_id = v_attempt.id,
            updated_at = now()
        WHERE id = v_order.id;

        INSERT INTO public.payment_outbox (
            order_id,
            attempt_id,
            event_type,
            payload
        ) VALUES (
            v_order.id,
            v_attempt.id,
            'payment_receipt',
            jsonb_build_object(
                'method', p_method::text,
                'receipt_number', COALESCE(p_receipt_number, p_gateway_tx_id),
                'gateway_tx_id', p_gateway_tx_id
            )
        )
        ON CONFLICT (attempt_id, event_type) WHERE (attempt_id IS NOT NULL) DO NOTHING;

        RETURN QUERY SELECT v_order.id, v_attempt.id, 'settled'::text, 'processing'::public.order_status;
        RETURN;
    END IF;

    IF v_order.status = 'payment_due'::public.order_status THEN
        RAISE LOG 'settle_payment_attempt quarantining: order=%, attempt=%, expires_at=%, items_available=%',
            v_order.id, v_attempt.id, v_order.expires_at, v_items_available;
    END IF;

    -- Late callback after expiry, cancellation, or refund: quarantine instead of dropping
    UPDATE public.payment_attempts
    SET status = 'succeeded'::public.payment_attempt_status,
        gateway_tx_id = COALESCE(gateway_tx_id, p_gateway_tx_id),
        receipt_number = COALESCE(p_receipt_number, receipt_number),
        raw_payload = COALESCE(p_raw_payload, raw_payload),
        updated_at = now()
    WHERE id = v_attempt.id;

    UPDATE public.orders
    SET status = 'paid_refund_required'::public.order_status,
        settled_attempt_id = COALESCE(v_order.settled_attempt_id, v_attempt.id),
        updated_at = now()
    WHERE id = v_order.id AND v_order.settled_attempt_id IS NULL
      AND v_order.status NOT IN ('processing','fulfilled','refunded');

    INSERT INTO public.payment_outbox (
        order_id,
        attempt_id,
        event_type,
        payload
    ) VALUES (
        v_order.id,
        v_attempt.id,
        'late_payment_refund_required',
        jsonb_build_object(
            'method', p_method::text,
            'previous_status', v_order.status::text,
            'receipt_number', COALESCE(p_receipt_number, p_gateway_tx_id),
            'gateway_tx_id', p_gateway_tx_id
        )
    )
    ON CONFLICT (attempt_id, event_type) WHERE (attempt_id IS NOT NULL) DO NOTHING;

    RETURN QUERY SELECT v_order.id, v_attempt.id, 'quarantined_refund_required'::text, o.status
        FROM public.orders o WHERE o.id = v_order.id;
END;
$$;

-- Outbox claim helper: due pending rows plus processing rows whose lease
-- expired, so a crash after claim cannot strand a job.
CREATE OR REPLACE FUNCTION "public"."claim_payment_outbox"(
    "p_limit" integer DEFAULT 10
) RETURNS SETOF "public"."payment_outbox"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
    v_lease CONSTANT interval := interval '5 minutes';
BEGIN
    RETURN QUERY
    WITH due AS (
        SELECT po.id
        FROM public.payment_outbox po
        WHERE po.status IN ('pending'::public.outbox_status, 'processing'::public.outbox_status)
          AND po.next_attempt_at <= now()
        ORDER BY po.created_at ASC
        LIMIT GREATEST(1, LEAST(p_limit, 100))
        FOR UPDATE SKIP LOCKED
    )
    UPDATE public.payment_outbox po
    SET status = 'processing'::public.outbox_status,
        attempts = po.attempts + 1,
        next_attempt_at = now() + v_lease
    FROM due
    WHERE po.id = due.id
    RETURNING po.*;
END;
$$;

-- Restrict internal payment/outbox RPCs to service_role only
REVOKE ALL ON FUNCTION "public"."init_payment_attempt"("uuid", "public"."payment_method", numeric, "text") FROM PUBLIC, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."init_payment_attempt"("uuid", "public"."payment_method", numeric, "text") TO "service_role";

REVOKE ALL ON FUNCTION "public"."complete_payment_attempt"("uuid", "text") FROM PUBLIC, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."complete_payment_attempt"("uuid", "text") TO "service_role";

REVOKE ALL ON FUNCTION "public"."fail_payment_attempt"("uuid", "jsonb") FROM PUBLIC, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."fail_payment_attempt"("uuid", "jsonb") TO "service_role";

REVOKE ALL ON FUNCTION "public"."settle_payment_attempt"("text", "public"."payment_method", "text", "jsonb", "uuid") FROM PUBLIC, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."settle_payment_attempt"("text", "public"."payment_method", "text", "jsonb", "uuid") TO "service_role";

REVOKE ALL ON FUNCTION "public"."claim_payment_outbox"(integer) FROM PUBLIC, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."claim_payment_outbox"(integer) TO "service_role";
