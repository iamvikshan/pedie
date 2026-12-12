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
    "collected_amount" numeric CHECK ("collected_amount" IS NULL OR "collected_amount" >= 0),
    "refund_required_at" timestamptz,
    "amount" numeric(12,2) NOT NULL CHECK ("amount" >= 0),
    "currency" "text" NOT NULL,
    "raw_payload" "jsonb" CHECK ("raw_payload" IS NULL OR "jsonb_typeof"("raw_payload") = 'object'),
    "seq" bigint GENERATED ALWAYS AS IDENTITY NOT NULL,
    "created_at" timestamp with time zone DEFAULT "clock_timestamp"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

CREATE UNIQUE INDEX "idx_payment_attempts_one_open_per_order"
    ON "public"."payment_attempts" ("order_id")
    WHERE ("status" IN ('initiated'::"public"."payment_attempt_status", 'pending_gateway'::"public"."payment_attempt_status"));

CREATE INDEX "idx_payment_attempts_order_created"
    ON "public"."payment_attempts" ("order_id", "created_at" DESC, "seq" DESC);

CREATE OR REPLACE FUNCTION "public"."set_payment_attempts_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
BEGIN
    NEW.updated_at := clock_timestamp();
    RETURN NEW;
END;
$$;

CREATE OR REPLACE TRIGGER "update_payment_attempts_updated_at"
    BEFORE UPDATE ON "public"."payment_attempts"
    FOR EACH ROW EXECUTE FUNCTION "public"."set_payment_attempts_updated_at"();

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

CREATE TABLE IF NOT EXISTS "public"."unmatched_mpesa_callbacks" (
    "checkout_request_id" "text" NOT NULL PRIMARY KEY,
    "receipt_number" "text",
    "amount" numeric,
    "raw_payload" "jsonb" CHECK ("raw_payload" IS NULL OR ("jsonb_typeof"("raw_payload") = 'object' AND "raw_payload" ? 'checkout_request_id')),
    "resolved_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);

ALTER TABLE "public"."unmatched_mpesa_callbacks" ENABLE ROW LEVEL SECURITY;

-- Add normalized link & reservation TTL to orders
ALTER TABLE "public"."orders"
    ADD COLUMN IF NOT EXISTS "settled_attempt_id" "uuid" REFERENCES "public"."payment_attempts"("id") ON DELETE SET NULL,
    ADD COLUMN IF NOT EXISTS "expires_at" timestamp with time zone,
    ADD COLUMN IF NOT EXISTS "stock_restored_at" timestamp with time zone,
    ADD COLUMN IF NOT EXISTS "discount_restored_at" timestamp with time zone;

REVOKE UPDATE ON "public"."orders" FROM PUBLIC, "anon", "authenticated";
GRANT UPDATE ("contact_email", "contact_phone", "shipping_address", "status") ON "public"."orders" TO "anon", "authenticated";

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
DECLARE
    v_has_unknown boolean := false;
BEGIN
    IF (
        SELECT count(*) = 3
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND table_name = 'orders'
          AND column_name IN ('payment_method', 'gateway_transaction_id', 'payment_metadata')
    ) THEN
        EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.orders WHERE payment_method IS NULL AND (gateway_transaction_id IS NOT NULL OR payment_metadata IS NOT NULL))'
            INTO v_has_unknown;
        IF v_has_unknown THEN
            RAISE LOG 'payment_hardening migration failed: reason=unknown_payment_method';
            RAISE EXCEPTION 'Cannot migrate historical payments with unknown payment method';
        END IF;
    END IF;
END;
$$;

UPDATE public.orders
SET stock_restored_at = COALESCE(stock_restored_at, updated_at, now()),
    discount_restored_at = COALESCE(discount_restored_at, updated_at, now())
WHERE status IN ('cancelled'::public.order_status, 'refunded'::public.order_status);

WITH paypal_candidates AS (
    SELECT
        o.id AS order_id,
        CASE
            WHEN o.payment_method = 'paypal'
             AND jsonb_typeof(o.payment_metadata) = 'object'
             AND o.gateway_transaction_id IS NOT NULL
             AND o.payment_metadata ? 'purchase_units'
             AND o.payment_metadata #>> '{purchase_units,0,reference_id}' = o.id::text
             AND o.gateway_transaction_id = (o.payment_metadata #>> '{purchase_units,0,payments,captures,0,id}')
             AND jsonb_typeof(o.payment_metadata->'id') = 'string'
             AND length(o.payment_metadata->>'id') BETWEEN 1 AND 128
             AND (o.payment_metadata->>'id') ~ '^[A-Za-z0-9_-]+$'
                THEN o.payment_metadata->>'id'
        END AS candidate_tx_id
    FROM public.orders o
    WHERE o.payment_method IS NOT NULL
),
taken_refs AS (
    SELECT o2.id AS order_id, o2.gateway_transaction_id AS tx_id
    FROM public.orders o2
    WHERE o2.gateway_transaction_id IS NOT NULL
    UNION ALL
    SELECT o2.id AS order_id, o2.payment_metadata->>'checkout_request_id' AS tx_id
    FROM public.orders o2
    WHERE o2.payment_method = 'mpesa'
      AND jsonb_typeof(o2.payment_metadata) = 'object'
      AND o2.payment_metadata->>'checkout_request_id' IS NOT NULL
),
unique_paypal_candidates AS (
    SELECT
        pc.order_id,
        CASE
            WHEN pc.candidate_tx_id IS NOT NULL
             AND count(*) OVER (PARTITION BY pc.candidate_tx_id) = 1
             AND NOT EXISTS (
                 SELECT 1
                 FROM taken_refs tr
                 WHERE tr.tx_id = pc.candidate_tx_id
                   AND tr.order_id <> pc.order_id
             )
            THEN pc.candidate_tx_id
        END AS safe_paypal_tx_id
    FROM paypal_candidates pc
),
mpesa_candidates AS (
    SELECT
        o.id AS order_id,
        CASE
            WHEN o.payment_method = 'mpesa'
             AND jsonb_typeof(o.payment_metadata) = 'object'
             AND o.payment_metadata->>'checkout_request_id' IS NOT NULL
                THEN o.payment_metadata->>'checkout_request_id'
        END AS candidate_tx_id
    FROM public.orders o
    WHERE o.payment_method IS NOT NULL
),
unique_mpesa_candidates AS (
    SELECT
        mc.order_id,
        CASE
            WHEN mc.candidate_tx_id IS NOT NULL
             AND count(*) OVER (PARTITION BY mc.candidate_tx_id) = 1
             AND NOT EXISTS (
                 SELECT 1
                 FROM taken_refs tr
                 WHERE tr.tx_id = mc.candidate_tx_id
                   AND tr.order_id <> mc.order_id
             )
            THEN mc.candidate_tx_id
        END AS safe_mpesa_tx_id
    FROM mpesa_candidates mc
),
migrated AS (
    INSERT INTO public.payment_attempts
        (order_id, method, status, gateway_tx_id, receipt_number, amount, currency, raw_payload, created_at)
    SELECT o.id, o.payment_method,
           CASE WHEN o.status IN ('processing','fulfilled','refunded','paid_refund_required')
                     OR (o.status = 'cancelled' AND o.payment_metadata IS NOT NULL)
                THEN 'succeeded'
                WHEN o.status = 'payment_due' THEN 'pending_gateway'
                ELSE 'expired' END::public.payment_attempt_status,
           COALESCE(
               CASE
                   WHEN o.payment_method = 'mpesa'
                       THEN umc.safe_mpesa_tx_id
                   WHEN o.payment_method = 'paypal'
                       THEN upc.safe_paypal_tx_id
               END,
               o.gateway_transaction_id
           ),
           CASE
               WHEN o.payment_method = 'mpesa' AND o.payment_metadata IS NOT NULL
                   THEN o.gateway_transaction_id
               WHEN o.payment_method = 'paypal' AND jsonb_typeof(o.payment_metadata) = 'object'
                   THEN COALESCE(
                       o.payment_metadata #>> '{purchase_units,0,payments,captures,0,id}',
                       CASE
                           WHEN o.payment_metadata->>'event_type' = 'PAYMENT.CAPTURE.COMPLETED'
                               THEN o.payment_metadata #>> '{resource,id}'
                       END
                   )
           END,
           CASE WHEN o.payment_method = 'mpesa' THEN o.amount_due_now ELSE COALESCE(o.gateway_amount,o.amount_due_now) END,
           CASE WHEN o.payment_method = 'mpesa' THEN o.currency::text ELSE COALESCE(o.gateway_currency,o.currency::text) END,
           CASE
               WHEN o.payment_metadata IS NULL THEN NULL
               WHEN jsonb_typeof(o.payment_metadata) = 'object' THEN o.payment_metadata
               ELSE jsonb_build_object('legacy_payload', o.payment_metadata)
           END,
           o.updated_at
    FROM public.orders o
    LEFT JOIN unique_paypal_candidates upc ON upc.order_id = o.id
    LEFT JOIN unique_mpesa_candidates umc ON umc.order_id = o.id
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
    v_discount_id uuid;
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

    SELECT status, discount_id INTO v_status, v_discount_id
    FROM public.orders
    WHERE id = p_order_id AND (user_id = auth.uid() OR sid = p_session_id)
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE LOG 'checkout_bag failed: order=%, reason=not_found_or_denied', p_order_id;
        RAISE EXCEPTION 'Order not found or access denied'
            USING ERRCODE = 'P0404';
    END IF;

    IF v_status IS DISTINCT FROM 'bag'::public.order_status THEN
        RAISE LOG 'checkout_bag failed: order=%, status=%, reason=not_a_bag', p_order_id, v_status;
        RAISE EXCEPTION 'Order is not a bag'
            USING ERRCODE = 'P0409';
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.order_items WHERE order_id = p_order_id) THEN
        RAISE LOG 'checkout_bag failed: order=%, reason=empty_order', p_order_id;
        RAISE EXCEPTION 'Cannot checkout an empty order'
            USING ERRCODE = 'P0400';
    END IF;

    IF v_discount_id IS NOT NULL THEN
        PERFORM 1 FROM public.discounts WHERE id = v_discount_id FOR UPDATE;
    END IF;

    PERFORM off.id FROM public.offers off
    WHERE off.id IN (SELECT offer_id FROM public.order_items WHERE order_id = p_order_id)
    ORDER BY off.id
    FOR UPDATE OF off;

    IF EXISTS (
        SELECT 1 FROM public.order_items oi
        LEFT JOIN public.offers off
          ON oi.offer_id = off.id
         AND off.status = 'active'::public.offer_status
         AND (
             (off.quantity >= oi.quantity AND off.quantity > 0)
             OR off.offer_type <> 'standard'::public.offer_type
         )
         AND EXISTS (
             SELECT 1
             FROM public.product_variants pv
             JOIN public.products p ON p.id = pv.product_id
             LEFT JOIN public.brands b ON b.id = p.brand_id
             WHERE pv.id = off.variant_id
               AND pv.is_active = true
               AND p.is_active = true
               AND (p.brand_id IS NULL OR (b.id IS NOT NULL AND b.is_active = true))
         )
        WHERE oi.order_id = p_order_id AND off.id IS NULL
    ) THEN
        RAISE LOG 'checkout_bag failed: order=%, reason=items_unavailable', p_order_id;
        RAISE EXCEPTION 'One or more items in your cart are no longer available'
            USING ERRCODE = 'P0409';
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
        RAISE EXCEPTION 'Cannot checkout an empty order'
            USING ERRCODE = 'P0400';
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
        expires_at = clock_timestamp() + interval '30 minutes',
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
    SELECT o.status, COALESCE(o.expires_at, o.created_at + interval '30 minutes')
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
        RAISE EXCEPTION 'Order % is not in payment_due state', p_order_id USING ERRCODE = 'PM003';
    END IF;

    IF v_expires_at <= clock_timestamp() THEN
        RAISE LOG 'init_payment_attempt rejected: order=%, expires_at=%, reason=order_expired', p_order_id, v_expires_at;
        RAISE EXCEPTION 'Order % payment window has expired', p_order_id USING ERRCODE = 'PM002';
    END IF;

    IF p_amount IS NULL OR p_amount < 0 THEN
        RAISE LOG 'init_payment_attempt rejected: order=%, amount=%, reason=invalid_amount', p_order_id, p_amount;
        RAISE EXCEPTION 'Invalid payment attempt amount' USING ERRCODE = '22023';
    END IF;

    IF EXISTS (
           SELECT 1
           FROM public.payment_attempts pa
           WHERE pa.order_id = p_order_id
             AND pa.method = 'mpesa'::public.payment_method
             AND pa.status IN ('initiated'::public.payment_attempt_status, 'pending_gateway'::public.payment_attempt_status)
             AND (
                 pa.updated_at > clock_timestamp() - interval '2 minutes'
                 OR (
                     jsonb_typeof(pa.raw_payload) = 'object'
                     AND COALESCE((pa.raw_payload->>'reconciliation_required')::boolean, false)
                 )
             )
       ) THEN
        RAISE LOG 'init_payment_attempt rejected: order=%, method=%, reason=pending_mpesa_attempt', p_order_id, p_method;
        RAISE EXCEPTION 'An M-Pesa payment is already in progress for order %', p_order_id USING ERRCODE = 'PM001';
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
        currency,
        created_at,
        updated_at
    ) VALUES (
        p_order_id,
        p_method,
        'initiated'::public.payment_attempt_status,
        p_amount,
        p_currency,
        clock_timestamp(),
        clock_timestamp()
    )
    RETURNING id INTO v_attempt_id;

    RETURN v_attempt_id;
END;
$$;

CREATE OR REPLACE FUNCTION "public"."order_has_open_payment_attempt"("p_order_id" "uuid") RETURNS boolean
    LANGUAGE "sql" VOLATILE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
    SELECT pg_trigger_depth() > 0
       AND EXISTS (
           SELECT 1
           FROM public.payment_attempts pa
           JOIN public.orders o ON o.id = pa.order_id
           WHERE pa.order_id = p_order_id
             AND COALESCE(o.expires_at, o.created_at + interval '30 minutes') > clock_timestamp()
             AND pa.status IN (
                 'initiated'::public.payment_attempt_status,
                 'pending_gateway'::public.payment_attempt_status
             )
       );
$$;

REVOKE ALL ON FUNCTION "public"."order_has_open_payment_attempt"("uuid") FROM PUBLIC;
GRANT EXECUTE ON FUNCTION "public"."order_has_open_payment_attempt"("uuid") TO "anon", "authenticated", "service_role";

CREATE OR REPLACE FUNCTION "public"."guard_order_status_transition"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    SET "search_path" TO ''
    AS $$
BEGIN
    IF NEW.status IS DISTINCT FROM OLD.status
       AND current_user IN ('anon', 'authenticated') THEN
        IF OLD.status = 'payment_due'::public.order_status
           AND NEW.status = 'cancelled'::public.order_status THEN
            IF public.order_has_open_payment_attempt(NEW.id) THEN
                RAISE LOG 'guard_order_status_transition blocked by open attempt: order=%, role=%',
                    NEW.id, current_user;
                RAISE EXCEPTION 'Cannot cancel order while a payment attempt is still in progress.'
                    USING ERRCODE = 'P0001';
            END IF;
        ELSE
            RAISE LOG 'guard_order_status_transition denied: order=%, role=%, old_status=%, new_status=%',
                NEW.id, current_user, OLD.status, NEW.status;
            RAISE EXCEPTION 'Unauthorized order status transition'
                USING ERRCODE = '42501';
        END IF;
    END IF;

    RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS "guard_order_status_transition" ON "public"."orders";
CREATE TRIGGER "guard_order_status_transition"
    BEFORE UPDATE ON "public"."orders"
    FOR EACH ROW
    EXECUTE FUNCTION "public"."guard_order_status_transition"();

CREATE OR REPLACE FUNCTION "public"."restore_stock_on_order_cancel"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
    v_item record;
    v_offer_type public.offer_type;
BEGIN
    IF OLD.stock_restored_at IS NOT NULL
       OR OLD.status IN ('cancelled'::public.order_status, 'refunded'::public.order_status) THEN
        RETURN NEW;
    END IF;

    IF NEW.status IN ('cancelled'::public.order_status, 'refunded'::public.order_status) THEN
        FOR v_item IN
            SELECT offer_id, quantity
            FROM public.order_items
            WHERE order_id = NEW.id
            ORDER BY offer_id
            FOR UPDATE
        LOOP
            SELECT offer_type INTO v_offer_type FROM public.offers WHERE id = v_item.offer_id;
            IF v_offer_type = 'standard'::public.offer_type THEN
                UPDATE public.offers
                SET quantity = quantity + v_item.quantity, updated_at = now()
                WHERE id = v_item.offer_id;
            END IF;
        END LOOP;
        NEW.stock_restored_at := now();
    END IF;

    RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION "public"."increment_discount_uses_on_order"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
    v_discount record;
BEGIN
    NEW.discount_restored_at := NULL;

    IF NEW.discount_id IS NULL THEN
        RETURN NEW;
    END IF;

    SELECT id, is_active, current_uses, max_uses, starts_at, valid_through, minimum_order_value
    INTO v_discount
    FROM public.discounts
    WHERE id = NEW.discount_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE LOG 'increment_discount_uses_on_order failed: order=%, discount=%, reason=discount_not_found', NEW.id, NEW.discount_id;
        RAISE EXCEPTION 'Discount with ID % not found', NEW.discount_id;
    END IF;

    IF NOT v_discount.is_active THEN
        RAISE LOG 'increment_discount_uses_on_order rejected: order=%, discount=%, reason=discount_inactive', NEW.id, NEW.discount_id;
        RAISE EXCEPTION 'Discount code is currently inactive';
    END IF;

    IF now() < v_discount.starts_at THEN
        RAISE LOG 'increment_discount_uses_on_order rejected: order=%, discount=%, starts_at=%, reason=discount_not_started', NEW.id, NEW.discount_id, v_discount.starts_at;
        RAISE EXCEPTION 'Discount has not started yet (scheduled to start at %)', v_discount.starts_at;
    END IF;

    IF v_discount.valid_through IS NOT NULL AND now() > v_discount.valid_through THEN
        RAISE LOG 'increment_discount_uses_on_order rejected: order=%, discount=%, valid_through=%, reason=discount_expired', NEW.id, NEW.discount_id, v_discount.valid_through;
        RAISE EXCEPTION 'Discount has expired (expired at %)', v_discount.valid_through;
    END IF;

    IF v_discount.max_uses IS NOT NULL AND v_discount.current_uses >= v_discount.max_uses THEN
        RAISE LOG 'increment_discount_uses_on_order rejected: order=%, discount=%, current_uses=%, max_uses=%, reason=max_uses_reached', NEW.id, NEW.discount_id, v_discount.current_uses, v_discount.max_uses;
        RAISE EXCEPTION 'Discount utilization limit has been reached';
    END IF;

    IF NEW.subtotal_amount < v_discount.minimum_order_value THEN
        RAISE LOG 'increment_discount_uses_on_order rejected: order=%, discount=%, subtotal=%, min_value=%, reason=below_minimum_order_value', NEW.id, NEW.discount_id, NEW.subtotal_amount, v_discount.minimum_order_value;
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

CREATE OR REPLACE FUNCTION "public"."decrement_discount_uses_on_order_cancel"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
BEGIN
    IF OLD.discount_restored_at IS NOT NULL
       OR OLD.status IN (
           'bag'::public.order_status,
           'abandoned'::public.order_status,
           'cancelled'::public.order_status,
           'refunded'::public.order_status
       ) THEN
        RETURN NEW;
    END IF;

    IF NEW.status IS DISTINCT FROM OLD.status
       AND NEW.status IN (
           'cancelled'::public.order_status,
           'refunded'::public.order_status,
           'paid_refund_required'::public.order_status
       ) THEN
        IF OLD.discount_id IS NOT NULL THEN
            UPDATE public.discounts
            SET current_uses = GREATEST(current_uses - 1, 0),
                updated_at = now()
            WHERE id = OLD.discount_id;
        END IF;
        NEW.discount_restored_at := clock_timestamp();
    END IF;

    RETURN NEW;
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
    v_order_id uuid;
    v_settled_attempt_id uuid;
    v_amount_due_now numeric;
    v_amount_valid boolean;
    v_unmatched record;
BEGIN
    IF p_gateway_tx_id IS NULL OR trim(p_gateway_tx_id) = '' THEN
        RAISE LOG 'complete_payment_attempt failed: attempt=%, reason=empty_gateway_tx_id', p_attempt_id;
        RAISE EXCEPTION 'Gateway transaction ID is required' USING ERRCODE = '22023';
    END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtext('mpesa_cb:' || p_gateway_tx_id)
    );

    SELECT pa.order_id
    INTO v_order_id
    FROM public.payment_attempts pa
    WHERE pa.id = p_attempt_id;

    IF NOT FOUND THEN
        RAISE LOG 'complete_payment_attempt failed: attempt=%, reason=not_found', p_attempt_id;
        RAISE EXCEPTION 'Payment attempt % not found', p_attempt_id USING ERRCODE = 'P0002';
    END IF;

    SELECT o.settled_attempt_id, o.amount_due_now
    INTO v_settled_attempt_id, v_amount_due_now
    FROM public.orders o
    WHERE o.id = v_order_id
    FOR UPDATE;

    SELECT pa.status, pa.gateway_tx_id
    INTO v_status, v_gateway_tx_id
    FROM public.payment_attempts pa
    WHERE pa.id = p_attempt_id
    FOR UPDATE;

    IF v_status = 'succeeded'::public.payment_attempt_status THEN
        RAISE LOG 'complete_payment_attempt noop: attempt=%, status=%, stored_gateway_tx_id=%, incoming_gateway_tx_id=%', p_attempt_id, v_status, v_gateway_tx_id, p_gateway_tx_id;
        RETURN;
    END IF;

    -- If settlement already created/settled a sibling attempt with this gateway_tx_id, supersede cleanly instead of 23505
    IF EXISTS (
        SELECT 1 FROM public.payment_attempts pa2
        WHERE pa2.gateway_tx_id = p_gateway_tx_id
          AND pa2.id <> p_attempt_id
          AND pa2.order_id = v_order_id
    ) THEN
        UPDATE public.payment_attempts
        SET status = 'superseded'::public.payment_attempt_status,
            updated_at = now()
        WHERE id = p_attempt_id
          AND status IN ('initiated'::public.payment_attempt_status, 'pending_gateway'::public.payment_attempt_status);
        RETURN;
    END IF;

    IF v_status = 'superseded'::public.payment_attempt_status THEN
        UPDATE public.payment_attempts
        SET gateway_tx_id = p_gateway_tx_id,
            updated_at = now()
        WHERE id = p_attempt_id AND (gateway_tx_id IS NULL OR gateway_tx_id = p_gateway_tx_id);
        IF NOT FOUND THEN
            RAISE LOG 'complete_payment_attempt rejected: attempt=%, reason=conflicting_reference', p_attempt_id;
            RAISE EXCEPTION 'Conflicting gateway reference' USING ERRCODE = '22023';
        END IF;
    ELSE
        IF v_status NOT IN ('initiated'::public.payment_attempt_status, 'pending_gateway'::public.payment_attempt_status) THEN
            RAISE LOG 'complete_payment_attempt rejected: attempt=%, status=%, reason=invalid_state', p_attempt_id, v_status;
            RAISE EXCEPTION 'Payment attempt % is in state %', p_attempt_id, v_status USING ERRCODE = '22023';
        END IF;

        IF v_gateway_tx_id IS NOT NULL THEN
            IF v_gateway_tx_id = p_gateway_tx_id THEN
                RETURN;
            END IF;
            RAISE LOG 'complete_payment_attempt rejected: attempt=%, stored_gateway_tx_id=%, incoming_gateway_tx_id=%, reason=conflicting_reference', p_attempt_id, v_gateway_tx_id, p_gateway_tx_id;
            RAISE EXCEPTION 'Conflicting gateway reference' USING ERRCODE = '22023';
        END IF;

        UPDATE public.payment_attempts
        SET status = 'pending_gateway'::public.payment_attempt_status,
            gateway_tx_id = p_gateway_tx_id,
            raw_payload = CASE
                WHEN jsonb_typeof(raw_payload) = 'object'
                     AND COALESCE((raw_payload->>'dispatch_in_progress')::boolean, false)
                THEN NULLIF(raw_payload - 'reconciliation_required' - 'dispatch_in_progress', '{}'::jsonb)
                ELSE raw_payload
            END,
            updated_at = now()
        WHERE id = p_attempt_id;
    END IF;

    SELECT umc.checkout_request_id, umc.receipt_number, umc.amount, umc.raw_payload
    INTO v_unmatched
    FROM public.unmatched_mpesa_callbacks umc
    WHERE umc.checkout_request_id = p_gateway_tx_id
      AND umc.resolved_at IS NULL
    FOR UPDATE;

    IF FOUND THEN
        UPDATE public.unmatched_mpesa_callbacks
        SET resolved_at = now()
        WHERE checkout_request_id = p_gateway_tx_id;

        IF (v_unmatched.raw_payload->'Body'->'stkCallback'->>'ResultCode') IS NOT NULL
           AND (v_unmatched.raw_payload->'Body'->'stkCallback'->>'ResultCode') <> '0' THEN
            UPDATE public.payment_attempts
            SET status = 'failed'::public.payment_attempt_status,
                raw_payload = COALESCE(v_unmatched.raw_payload, raw_payload),
                updated_at = now()
            WHERE id = p_attempt_id
              AND status IN ('initiated'::public.payment_attempt_status, 'pending_gateway'::public.payment_attempt_status);
        ELSE
            v_amount_valid := (
                v_unmatched.amount IS NOT NULL
                AND v_amount_due_now IS NOT NULL
                AND v_unmatched.amount = ceil(v_amount_due_now)
            );
            IF NOT v_amount_valid THEN
                RAISE LOG '[SECURITY] Early M-Pesa callback amount mismatch on complete_payment_attempt: order=%, expected=%, received=%',
                    v_order_id, ceil(v_amount_due_now), v_unmatched.amount;
            END IF;

            PERFORM public.settle_payment_attempt(
                p_gateway_tx_id,
                'mpesa'::public.payment_method,
                v_unmatched.receipt_number,
                v_unmatched.raw_payload,
                v_order_id,
                false,
                NOT v_amount_valid,
                v_unmatched.amount
            );
        END IF;
    END IF;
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
    "p_order_id" "uuid" DEFAULT NULL::"uuid",
    "p_verified_order_binding" boolean DEFAULT false,
    "p_force_quarantine" boolean DEFAULT false,
    "p_collected_amount" numeric DEFAULT NULL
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
    v_item record;
    v_offer_type public.offer_type;
    v_has_replacement_attempt boolean := false;
BEGIN
    IF p_gateway_tx_id IS NULL OR trim(p_gateway_tx_id) = '' THEN
        RAISE LOG 'settle_payment_attempt failed: order=%, reason=empty_gateway_tx_id', p_order_id;
        RAISE EXCEPTION 'Gateway transaction ID is required' USING ERRCODE = '22023';
    END IF;

    IF p_collected_amount IS NOT NULL AND p_collected_amount < 0 THEN
        RAISE LOG 'settle_payment_attempt failed: order=%, reason=negative_collected_amount', p_order_id;
        RAISE EXCEPTION 'Collected amount cannot be negative' USING ERRCODE = '22023';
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
        -- bind an unreferenced local attempt. Never guess which attempt it was.
        IF NOT COALESCE(p_method = 'paypal' AND (
            (p_raw_payload->>'status' = 'COMPLETED' AND p_raw_payload->>'id' = p_gateway_tx_id
             AND p_raw_payload #>> '{purchase_units,0,reference_id}' = v_order.id::text)
            OR (p_raw_payload->>'event_type' = 'PAYMENT.CAPTURE.COMPLETED'
                AND p_raw_payload #>> '{resource,supplementary_data,related_ids,order_id}' = p_gateway_tx_id
                AND (
                    COALESCE(p_raw_payload #>> '{resource,custom_id}',p_raw_payload #>> '{resource,purchase_units,0,reference_id}') = v_order.id::text
                    OR (p_verified_order_binding IS TRUE AND p_order_id = v_order.id)
                ))
        ), false) THEN
            RAISE LOG 'settle_payment_attempt rejected: order=%, reason=unresolved_attempt', p_order_id;
            RAISE EXCEPTION 'Unresolved payment attempt' USING ERRCODE = 'P0002';
        END IF;

        -- PayPal echoes the attempt UUID supplied as invoice_id at creation.
        SELECT pa.* INTO v_attempt FROM public.payment_attempts pa
        WHERE pa.order_id = v_order.id AND pa.method = p_method
          AND pa.gateway_tx_id IS NULL
          AND pa.id::text = COALESCE(p_raw_payload #>> '{resource,invoice_id}',
                                     p_raw_payload #>> '{purchase_units,0,invoice_id}')
        FOR UPDATE;
        IF NOT FOUND THEN
            RAISE LOG 'settle_payment_attempt rejected: order=%, reason=unresolved_paypal_attempt', v_order.id;
            RAISE EXCEPTION 'Unresolved PayPal payment attempt' USING ERRCODE = 'P0002';
        END IF;
    END IF;

    IF v_attempt.refund_required_at IS NOT NULL THEN
        RETURN QUERY SELECT v_order.id, v_attempt.id, 'quarantined_refund_required'::text, v_order.status;
        RETURN;
    END IF;

    IF v_attempt.status = 'succeeded' AND v_order.settled_attempt_id = v_attempt.id THEN
        RETURN QUERY SELECT v_order.id, v_attempt.id, 'already_settled'::text, v_order.status;
        RETURN;
    END IF;

    IF v_order.discount_id IS NOT NULL THEN
        PERFORM 1 FROM public.discounts WHERE id = v_order.discount_id FOR UPDATE;
    END IF;

    PERFORM off.id
    FROM public.offers off
    JOIN public.order_items oi ON oi.offer_id = off.id
    WHERE oi.order_id = v_order.id
    ORDER BY off.id
    FOR UPDATE OF off;

    SELECT EXISTS (
        SELECT 1
        FROM public.order_items oi
        WHERE oi.order_id = v_order.id
    ) AND NOT EXISTS (
        SELECT 1
        FROM public.order_items oi
        LEFT JOIN public.offers off
          ON oi.offer_id = off.id
         AND off.status = 'active'::public.offer_status
        WHERE oi.order_id = v_order.id
          AND off.id IS NULL
    ) INTO v_items_available;

    IF v_attempt.status IN ('superseded'::public.payment_attempt_status, 'failed'::public.payment_attempt_status)
       AND v_order.settled_attempt_id IS NULL
       AND v_order.status = 'payment_due'::public.order_status
       AND v_order.stock_restored_at IS NULL
       AND v_items_available
       AND COALESCE(v_order.expires_at, v_order.created_at + interval '30 minutes') > clock_timestamp() THEN
        SELECT EXISTS (
            SELECT 1
            FROM public.payment_attempts pa
            WHERE pa.order_id = v_order.id
              AND pa.id <> v_attempt.id
              AND pa.status IN (
                  'initiated'::public.payment_attempt_status,
                  'pending_gateway'::public.payment_attempt_status
              )
        ) INTO v_has_replacement_attempt;
    END IF;

    IF NOT p_force_quarantine
       AND NOT v_has_replacement_attempt
       AND v_attempt.status IS DISTINCT FROM 'superseded'::public.payment_attempt_status
       AND v_order.status = 'payment_due'::public.order_status
       AND v_order.settled_attempt_id IS NULL
       AND v_order.stock_restored_at IS NULL
       AND COALESCE(v_order.expires_at, v_order.created_at + interval '30 minutes') > clock_timestamp()
       AND v_items_available THEN
        UPDATE public.payment_attempts
        SET status = 'succeeded'::public.payment_attempt_status,
            collected_amount = p_collected_amount,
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

    -- Late callback after expiry, cancellation, or refund: quarantine instead of dropping.
    -- When quarantining a superseded attempt while an unexpired payment_due order still has
    -- an active replacement attempt, keep the order payable and its stock/coupon intact.
    UPDATE public.payment_attempts
    SET status = 'succeeded'::public.payment_attempt_status,
        collected_amount = p_collected_amount,
        refund_required_at = clock_timestamp(),
        gateway_tx_id = COALESCE(gateway_tx_id, p_gateway_tx_id),
        receipt_number = COALESCE(p_receipt_number, receipt_number),
        raw_payload = COALESCE(p_raw_payload, raw_payload),
        updated_at = now()
    WHERE id = v_attempt.id;

    IF NOT v_has_replacement_attempt THEN
        IF v_order.settled_attempt_id IS NULL
           AND v_order.status = 'payment_due'::public.order_status
           AND v_order.stock_restored_at IS NULL THEN
            FOR v_item IN
                SELECT offer_id, quantity
                FROM public.order_items
                WHERE order_id = v_order.id
            LOOP
                SELECT offer_type INTO v_offer_type FROM public.offers WHERE id = v_item.offer_id;
                IF v_offer_type = 'standard'::public.offer_type THEN
                    UPDATE public.offers
                    SET quantity = quantity + v_item.quantity, updated_at = now()
                    WHERE id = v_item.offer_id;
                END IF;
            END LOOP;
        END IF;

        UPDATE public.orders
        SET status = 'paid_refund_required'::public.order_status,
            settled_attempt_id = COALESCE(v_order.settled_attempt_id, v_attempt.id),
            stock_restored_at = CASE
                WHEN v_order.status IN ('payment_due'::public.order_status, 'cancelled'::public.order_status)
                    THEN COALESCE(stock_restored_at, now())
                ELSE stock_restored_at
            END,
            updated_at = now()
        WHERE id = v_order.id AND v_order.settled_attempt_id IS NULL
          AND v_order.status NOT IN ('processing','fulfilled','refunded');
    END IF;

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
            'requested_amount', v_attempt.amount,
            'collected_amount', p_collected_amount,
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
DROP FUNCTION IF EXISTS "public"."claim_payment_outbox"(integer);

CREATE OR REPLACE FUNCTION "public"."claim_payment_outbox"(
    "p_limit" integer DEFAULT 10,
    "p_max_attempts" integer DEFAULT 5
) RETURNS SETOF "public"."payment_outbox"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
    v_lease CONSTANT interval := interval '5 minutes';
    v_now CONSTANT timestamptz := clock_timestamp();
    v_max_attempts CONSTANT integer := GREATEST(1, COALESCE(p_max_attempts, 5));
    v_swept record;
BEGIN
    WITH already_sent AS (
        SELECT po.id
        FROM public.payment_outbox po
        JOIN public.notification_log nl
          ON nl.dedupe_key = 'payment_confirmation:' || po.order_id::text
         AND nl.status = 'sent'::public.notification_status
        WHERE po.event_type = 'payment_receipt'
          AND po.attempts >= v_max_attempts
          AND (
              po.status = 'pending'::public.outbox_status
              OR (
                  po.status = 'processing'::public.outbox_status
                  AND po.next_attempt_at <= v_now
              )
              OR po.status = 'failed'::public.outbox_status
          )
        FOR UPDATE OF po SKIP LOCKED
    )
    UPDATE public.payment_outbox po
    SET status = 'sent'::public.outbox_status,
        last_error = NULL,
        processed_at = v_now
    FROM already_sent
    WHERE po.id = already_sent.id;

    FOR v_swept IN
        WITH exhausted AS (
            SELECT po.id
            FROM public.payment_outbox po
            WHERE po.attempts >= v_max_attempts
              AND (
                  po.status = 'pending'::public.outbox_status
                  OR (
                      po.status = 'processing'::public.outbox_status
                      AND po.next_attempt_at <= v_now
                  )
              )
              AND NOT (
                  po.event_type = 'payment_receipt'
                  AND EXISTS (
                      SELECT 1
                      FROM public.notification_log nl
                      WHERE nl.dedupe_key = 'payment_confirmation:' || po.order_id::text
                        AND nl.status = 'sent'::public.notification_status
                  )
              )
            FOR UPDATE SKIP LOCKED
        )
        UPDATE public.payment_outbox po
        SET status = 'failed'::public.outbox_status,
            last_error = COALESCE(po.last_error, 'Outbox lease expired after max attempts (delivery status unknown)'),
            processed_at = v_now
        FROM exhausted
        WHERE po.id = exhausted.id
        RETURNING po.id, po.order_id, po.event_type, po.attempts
    LOOP
        RAISE LOG 'claim_payment_outbox swept exhausted job: id=%, order=%, event=%, attempts=%',
            v_swept.id, v_swept.order_id, v_swept.event_type, v_swept.attempts;
    END LOOP;

    RETURN QUERY
    WITH due AS (
        SELECT po.id
        FROM public.payment_outbox po
        WHERE po.status IN ('pending'::public.outbox_status, 'processing'::public.outbox_status)
          AND po.next_attempt_at <= v_now
          AND po.attempts < v_max_attempts
        ORDER BY po.created_at ASC
        LIMIT GREATEST(1, LEAST(p_limit, 100))
        FOR UPDATE SKIP LOCKED
    )
    UPDATE public.payment_outbox po
    SET status = 'processing'::public.outbox_status,
        next_attempt_at = clock_timestamp() + v_lease
    FROM due
    WHERE po.id = due.id
    RETURNING po.*;
END;
$$;

DROP FUNCTION IF EXISTS "public"."start_payment_outbox_attempt"("uuid", timestamp with time zone);

CREATE OR REPLACE FUNCTION "public"."start_payment_outbox_attempt"(
    "p_outbox_id" "uuid",
    "p_expected_lease_at" timestamp with time zone,
    "p_max_attempts" integer DEFAULT 5
) RETURNS TABLE("started" boolean, "attempts" integer, "lease_expires_at" timestamp with time zone)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
    v_lease CONSTANT interval := interval '5 minutes';
    v_max_attempts CONSTANT integer := GREATEST(1, COALESCE(p_max_attempts, 5));
    v_row record;
    v_now timestamptz;
    v_new_lease timestamptz;
    v_updated_attempts integer;
    v_updated_lease timestamptz;
BEGIN
    IF p_outbox_id IS NULL OR p_expected_lease_at IS NULL THEN
        RETURN QUERY SELECT false, 0, NULL::timestamptz;
        RETURN;
    END IF;

    SELECT po.status, po.next_attempt_at, po.attempts, po.event_type, po.order_id
    INTO v_row
    FROM public.payment_outbox po
    WHERE po.id = p_outbox_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RETURN QUERY SELECT false, 0, NULL::timestamptz;
        RETURN;
    END IF;

    v_now := clock_timestamp();

    IF v_row.status <> 'processing'::public.outbox_status
       OR v_row.next_attempt_at IS DISTINCT FROM p_expected_lease_at
       OR v_row.next_attempt_at <= v_now
       OR v_row.attempts >= v_max_attempts THEN
        RETURN QUERY SELECT false, v_row.attempts, v_row.next_attempt_at;
        RETURN;
    END IF;

    IF v_row.event_type = 'payment_receipt' THEN
        IF EXISTS (
            SELECT 1
            FROM public.notification_log nl
            WHERE nl.dedupe_key = 'payment_confirmation:' || v_row.order_id::text
              AND nl.status <> 'sent'::public.notification_status
              AND nl.send_lease_expires_at IS NOT NULL
              AND nl.send_lease_expires_at > v_now
        ) THEN
            UPDATE public.payment_outbox po
            SET status = 'pending'::public.outbox_status,
                next_attempt_at = LEAST(
                    (SELECT nl.send_lease_expires_at + interval '1 second'
                     FROM public.notification_log nl
                     WHERE nl.dedupe_key = 'payment_confirmation:' || v_row.order_id::text),
                    v_now + interval '2 minutes'
                )
            WHERE po.id = p_outbox_id;

            RETURN QUERY SELECT false, v_row.attempts, NULL::timestamptz;
            RETURN;
        END IF;
    END IF;

    v_new_lease := GREATEST(v_now + v_lease, p_expected_lease_at + interval '1 millisecond');

    UPDATE public.payment_outbox po
    SET attempts = po.attempts + 1,
        next_attempt_at = v_new_lease
    WHERE po.id = p_outbox_id
    RETURNING po.attempts, po.next_attempt_at
    INTO v_updated_attempts, v_updated_lease;

    RETURN QUERY SELECT true, v_updated_attempts, v_updated_lease;
END;
$$;

-- Restrict internal payment/outbox RPCs to service_role only
REVOKE ALL ON FUNCTION "public"."init_payment_attempt"("uuid", "public"."payment_method", numeric, "text") FROM PUBLIC, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."init_payment_attempt"("uuid", "public"."payment_method", numeric, "text") TO "service_role";

REVOKE ALL ON FUNCTION "public"."complete_payment_attempt"("uuid", "text") FROM PUBLIC, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."complete_payment_attempt"("uuid", "text") TO "service_role";

REVOKE ALL ON FUNCTION "public"."fail_payment_attempt"("uuid", "jsonb") FROM PUBLIC, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."fail_payment_attempt"("uuid", "jsonb") TO "service_role";

CREATE OR REPLACE FUNCTION "public"."record_unmatched_mpesa_callback"(
    "p_checkout_request_id" "text",
    "p_receipt_number" "text" DEFAULT NULL::"text",
    "p_amount" numeric DEFAULT NULL::numeric,
    "p_raw_payload" "jsonb" DEFAULT NULL::"jsonb"
) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
    v_order_id uuid;
    v_amount_due_now numeric;
    v_amount_valid boolean;
BEGIN
    IF p_checkout_request_id IS NULL OR trim(p_checkout_request_id) = '' THEN
        RAISE LOG 'record_unmatched_mpesa_callback failed: reason=empty_checkout_request_id';
        RAISE EXCEPTION 'CheckoutRequestID is required' USING ERRCODE = '22023';
    END IF;

    PERFORM pg_catalog.pg_advisory_xact_lock(
        pg_catalog.hashtext('mpesa_cb:' || p_checkout_request_id)
    );

    SELECT pa.order_id, o.amount_due_now
    INTO v_order_id, v_amount_due_now
    FROM public.payment_attempts pa
    JOIN public.orders o ON o.id = pa.order_id
    WHERE pa.gateway_tx_id = p_checkout_request_id
    LIMIT 1;

    IF FOUND THEN
        IF (p_raw_payload->'Body'->'stkCallback'->>'ResultCode') IS NOT NULL
           AND (p_raw_payload->'Body'->'stkCallback'->>'ResultCode') <> '0' THEN
            UPDATE public.payment_attempts
            SET status = 'failed'::public.payment_attempt_status,
                raw_payload = COALESCE(p_raw_payload, raw_payload),
                updated_at = now()
            WHERE gateway_tx_id = p_checkout_request_id
              AND status IN ('initiated'::public.payment_attempt_status, 'pending_gateway'::public.payment_attempt_status);
            RETURN;
        END IF;

        v_amount_valid := (
            p_amount IS NOT NULL
            AND v_amount_due_now IS NOT NULL
            AND p_amount = ceil(v_amount_due_now)
        );
        IF NOT v_amount_valid THEN
            RAISE LOG '[SECURITY] Late M-Pesa callback amount mismatch on record_unmatched_mpesa_callback: order=%, expected=%, received=%',
                v_order_id, ceil(v_amount_due_now), p_amount;
        END IF;

        PERFORM public.settle_payment_attempt(
            p_checkout_request_id,
            'mpesa'::public.payment_method,
            p_receipt_number,
            COALESCE(p_raw_payload, jsonb_build_object('checkout_request_id', p_checkout_request_id)),
            v_order_id,
            false,
            NOT v_amount_valid,
            p_amount
        );
        RETURN;
    END IF;

    INSERT INTO public.unmatched_mpesa_callbacks (
        checkout_request_id,
        receipt_number,
        amount,
        raw_payload
    ) VALUES (
        p_checkout_request_id,
        p_receipt_number,
        p_amount,
        COALESCE(p_raw_payload, jsonb_build_object('checkout_request_id', p_checkout_request_id))
    )
    ON CONFLICT (checkout_request_id) DO NOTHING;
END;
$$;

ALTER TABLE public.notification_log
    ADD COLUMN IF NOT EXISTS resend_reserved_at timestamptz,
    ADD COLUMN IF NOT EXISTS send_lease_expires_at timestamptz,
    ADD COLUMN IF NOT EXISTS lease_token uuid;

DROP FUNCTION IF EXISTS "public"."reserve_receipt_resend"("uuid", "text", integer, integer);
CREATE OR REPLACE FUNCTION "public"."reserve_receipt_resend"(
    "p_order_id" "uuid",
    "p_recipient" "text",
    "p_cooldown_seconds" integer DEFAULT 60,
    "p_max_resends" integer DEFAULT 3
) RETURNS TABLE(
    "allowed" boolean,
    "retry_after_seconds" integer,
    "reason" "text",
    "reservation_token" timestamp with time zone,
    "lease_token" "uuid"
)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
    v_dedupe_key text := 'payment_confirmation:' || p_order_id::text;
    v_status public.notification_status;
    v_last_error text;
    v_resend_count integer;
    v_last_attempt_at timestamptz;
    v_resend_reserved_at timestamptz;
    v_send_lease_expires_at timestamptz;
    v_remaining integer;
    v_reserved_at timestamptz;
    v_lease_token uuid;
BEGIN
    INSERT INTO public.notification_log (
        dedupe_key,
        kind,
        order_id,
        recipient,
        status,
        resend_count,
        last_attempt_at
    ) VALUES (
        v_dedupe_key,
        'payment_confirmation',
        p_order_id,
        COALESCE(p_recipient, ''),
        'pending',
        0,
        NULL
    )
    ON CONFLICT (dedupe_key) DO NOTHING;

    SELECT nl.status, nl.last_error, nl.resend_count, nl.last_attempt_at, nl.resend_reserved_at, nl.send_lease_expires_at
    INTO v_status, v_last_error, v_resend_count, v_last_attempt_at, v_resend_reserved_at, v_send_lease_expires_at
    FROM public.notification_log nl
    WHERE nl.dedupe_key = v_dedupe_key
    FOR UPDATE;

    IF v_send_lease_expires_at IS NOT NULL
       AND v_send_lease_expires_at > clock_timestamp() THEN
        v_remaining := GREATEST(
            1,
            ceil(extract(epoch from (v_send_lease_expires_at - clock_timestamp())))::integer
        );
        RETURN QUERY SELECT false, v_remaining, 'in_progress'::text, NULL::timestamptz, NULL::uuid;
        RETURN;
    END IF;

    IF v_last_error IS NOT NULL
       AND v_last_error NOT LIKE 'definitive_rejection:%'
       AND (
           v_status = 'pending'::public.notification_status
           OR (v_status = 'sent'::public.notification_status AND v_resend_reserved_at IS NOT NULL)
       ) THEN
        RETURN QUERY SELECT false, NULL::integer, 'uncertain_pending'::text, NULL::timestamptz, NULL::uuid;
        RETURN;
    END IF;

    IF COALESCE(v_resend_count, 0) >= p_max_resends THEN
        RETURN QUERY SELECT false, NULL::integer, 'max_resends'::text, NULL::timestamptz, NULL::uuid;
        RETURN;
    END IF;

    IF v_resend_reserved_at IS NOT NULL
       AND v_resend_reserved_at + make_interval(secs => p_cooldown_seconds) > clock_timestamp() THEN
        v_remaining := GREATEST(
            1,
            ceil(extract(epoch from (v_resend_reserved_at + make_interval(secs => p_cooldown_seconds) - clock_timestamp())))::integer
        );
        RETURN QUERY SELECT false, v_remaining, 'cooldown'::text, NULL::timestamptz, NULL::uuid;
        RETURN;
    END IF;

    IF v_last_attempt_at IS NOT NULL
       AND v_last_attempt_at + make_interval(secs => p_cooldown_seconds) > clock_timestamp() THEN
        v_remaining := GREATEST(
            1,
            ceil(extract(epoch from (v_last_attempt_at + make_interval(secs => p_cooldown_seconds) - clock_timestamp())))::integer
        );
        RETURN QUERY SELECT false, v_remaining, 'cooldown'::text, NULL::timestamptz, NULL::uuid;
        RETURN;
    END IF;

    v_reserved_at := clock_timestamp();
    v_lease_token := gen_random_uuid();
    UPDATE public.notification_log
    SET resend_count = COALESCE(resend_count, 0) + 1,
        resend_reserved_at = v_reserved_at,
        send_lease_expires_at = v_reserved_at + interval '2 minutes',
        lease_token = v_lease_token,
        last_attempt_at = v_reserved_at,
        updated_at = v_reserved_at
    WHERE dedupe_key = v_dedupe_key;

    RETURN QUERY SELECT true, 0, 'reserved'::text, v_reserved_at, v_lease_token;
END;
$$;

REVOKE ALL ON FUNCTION "public"."settle_payment_attempt"("text", "public"."payment_method", "text", "jsonb", "uuid", boolean, boolean, numeric) FROM PUBLIC, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."settle_payment_attempt"("text", "public"."payment_method", "text", "jsonb", "uuid", boolean, boolean, numeric) TO "service_role";

REVOKE ALL ON FUNCTION "public"."claim_payment_outbox"(integer, integer) FROM PUBLIC, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."claim_payment_outbox"(integer, integer) TO "service_role";

REVOKE ALL ON FUNCTION "public"."start_payment_outbox_attempt"("uuid", timestamp with time zone, integer) FROM PUBLIC, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."start_payment_outbox_attempt"("uuid", timestamp with time zone, integer) TO "service_role";

REVOKE ALL ON FUNCTION "public"."record_unmatched_mpesa_callback"("text", "text", numeric, "jsonb") FROM PUBLIC, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."record_unmatched_mpesa_callback"("text", "text", numeric, "jsonb") TO "service_role";

REVOKE ALL ON FUNCTION "public"."reserve_receipt_resend"("uuid", "text", integer, integer) FROM PUBLIC, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."reserve_receipt_resend"("uuid", "text", integer, integer) TO "service_role";

CREATE OR REPLACE FUNCTION "public"."release_receipt_resend"(
    "p_order_id" "uuid",
    "p_reservation_token" timestamp with time zone
) RETURNS "void"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
BEGIN
    IF p_reservation_token IS NULL THEN
        RETURN;
    END IF;

    UPDATE public.notification_log
    SET resend_count = GREATEST(0, COALESCE(resend_count, 0) - 1),
        resend_reserved_at = NULL,
        send_lease_expires_at = CASE
            WHEN send_lease_expires_at = p_reservation_token + interval '2 minutes' THEN NULL
            ELSE send_lease_expires_at
        END,
        lease_token = CASE
            WHEN send_lease_expires_at = p_reservation_token + interval '2 minutes' THEN NULL
            ELSE lease_token
        END,
        last_attempt_at = NULLIF(last_attempt_at, p_reservation_token),
        updated_at = now()
    WHERE dedupe_key = 'payment_confirmation:' || p_order_id::text
      AND resend_reserved_at = p_reservation_token;
END;
$$;

REVOKE ALL ON FUNCTION "public"."release_receipt_resend"("uuid", timestamp with time zone) FROM PUBLIC, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."release_receipt_resend"("uuid", timestamp with time zone) TO "service_role";

DROP FUNCTION IF EXISTS "public"."claim_notification_send"("text", "public"."notification_kind", "uuid", "text", integer);
CREATE OR REPLACE FUNCTION "public"."claim_notification_send"(
    "p_dedupe_key" "text",
    "p_kind" "public"."notification_kind",
    "p_order_id" "uuid",
    "p_recipient" "text",
    "p_lease_seconds" integer DEFAULT 120
) RETURNS TABLE(
    "claimed" boolean,
    "lease_token" "uuid"
)
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
    v_now timestamptz;
    v_lease_token uuid := gen_random_uuid();
BEGIN
    INSERT INTO public.notification_log (
        dedupe_key,
        kind,
        order_id,
        recipient,
        status,
        resend_count,
        last_attempt_at
    ) VALUES (
        p_dedupe_key,
        p_kind,
        p_order_id,
        COALESCE(p_recipient, ''),
        'pending',
        0,
        NULL
    )
    ON CONFLICT (dedupe_key) DO NOTHING;

    PERFORM 1
    FROM public.notification_log
    WHERE dedupe_key = p_dedupe_key
    FOR UPDATE;

    v_now := clock_timestamp();

    UPDATE public.notification_log
    SET status = 'pending'::public.notification_status,
        send_lease_expires_at = v_now + make_interval(secs => GREATEST(10, COALESCE(p_lease_seconds, 120))),
        lease_token = v_lease_token,
        last_attempt_at = v_now,
        updated_at = v_now
    WHERE dedupe_key = p_dedupe_key
      AND status <> 'sent'::public.notification_status
      AND (send_lease_expires_at IS NULL OR send_lease_expires_at <= v_now);

    IF FOUND THEN
        RETURN QUERY SELECT true, v_lease_token;
    ELSE
        RETURN QUERY SELECT false, NULL::uuid;
    END IF;
END;
$$;

REVOKE ALL ON FUNCTION "public"."claim_notification_send"("text", "public"."notification_kind", "uuid", "text", integer) FROM PUBLIC, "anon", "authenticated";
GRANT EXECUTE ON FUNCTION "public"."claim_notification_send"("text", "public"."notification_kind", "uuid", "text", integer) TO "service_role";


CREATE OR REPLACE FUNCTION "public"."expire_stale_payment_due_orders"("p_interval_minutes" integer DEFAULT 30) RETURNS integer
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
    v_count int;
    v_stale_ids uuid[];
BEGIN
    IF p_interval_minutes IS DISTINCT FROM 30 THEN
        RAISE LOG 'expire_stale_payment_due_orders rejected: interval=%, reason=nonstandard_deadline', p_interval_minutes;
        RAISE EXCEPTION 'Payment deadline is fixed at 30 minutes' USING ERRCODE = '22023';
    END IF;

    SELECT array_agg(s.id ORDER BY s.id)
    INTO v_stale_ids
    FROM (
        SELECT o.id
        FROM public.orders o
        WHERE o.status = 'payment_due'::public.order_status
          AND COALESCE(o.expires_at, o.created_at + interval '30 minutes') <= clock_timestamp()
        ORDER BY o.id
        FOR UPDATE OF o SKIP LOCKED
    ) s;

    IF v_stale_ids IS NULL THEN
        RETURN 0;
    END IF;

    -- Acquire all batch discount locks before any offer locks to match checkout_bag and settle_payment_attempt.
    PERFORM d.id
    FROM public.discounts d
    WHERE d.id IN (
        SELECT DISTINCT o.discount_id
        FROM public.orders o
        WHERE o.id = ANY(v_stale_ids)
          AND o.discount_id IS NOT NULL
    )
    ORDER BY d.id
    FOR UPDATE OF d;

    PERFORM off.id
    FROM public.offers off
    WHERE off.offer_type = 'standard'::public.offer_type
      AND off.id IN (
          SELECT DISTINCT oi.offer_id
          FROM public.order_items oi
          WHERE oi.order_id = ANY(v_stale_ids)
      )
    ORDER BY off.id
    FOR UPDATE OF off;

    UPDATE public.orders o
    SET status = 'cancelled'::public.order_status,
        updated_at = clock_timestamp()
    WHERE o.id = ANY(v_stale_ids);

    GET DIAGNOSTICS v_count = ROW_COUNT;
    IF v_count > 0 THEN
        RAISE LOG 'expire_stale_payment_due_orders: expired=%', v_count;
    END IF;
    RETURN v_count;
END;
$$;
