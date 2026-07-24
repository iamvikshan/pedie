-- Harden vw_order_items so product_name is never null.
--
-- Fat DB, dumb UI: the order-item view is the single source of the line-item
-- label for every client (Next.js, Flutter, WhatsApp mini-apps). A broken or
-- absent offer -> variant -> product join must never surface as a null that a
-- client papers over with "Unknown Product"; the DB emits the best available
-- label and the client renders it verbatim.
--
-- Idempotent: CREATE OR REPLACE VIEW keeps the same column set/order/types and
-- preserves existing grants, so replay is a safe no-op.

CREATE OR REPLACE VIEW "public"."vw_order_items" WITH ("security_invoker" = 'true') AS
 SELECT "oi"."id",
    "oi"."order_id",
    "oi"."quantity" AS "order_quantity",
    "oi"."unit_price",
    "oi"."total_price",
    "oi"."offer_id",
    COALESCE("product"."name", "variant"."name", "offer"."sku", 'Refurbished device') AS "product_name",
    "offer"."images" AS "offer_images",
    "offer"."sku"
   FROM ((("public"."order_items" "oi"
     LEFT JOIN "public"."offers" "offer" ON (("oi"."offer_id" = "offer"."id")))
     LEFT JOIN "public"."product_variants" "variant" ON (("offer"."variant_id" = "variant"."id")))
     LEFT JOIN "public"."products" "product" ON (("variant"."product_id" = "product"."id")));
