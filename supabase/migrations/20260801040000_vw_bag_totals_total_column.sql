-- vw_bag_totals: expose the order total as a column.
--
-- WHY: three surfaces each derived "the total" differently, and two were wrong.
-- `order-summary` rendered `gateway_amount`, which is USD
-- (`amount_due_now / kes_usd_rate`, rate 130) formatted through `formatPrice`,
-- which prefixes `KES` — so checkout displayed roughly 1/130th of the real
-- amount. `bag-summary` rendered raw `subtotal` for a standard bag, so an
-- applied coupon never reached the total. Both are price calculations, which
-- the UI is not allowed to perform (AGENTS.md, fat DB / dumb UI), so the fix is
-- a column rather than corrected arithmetic at each call site.
--
-- `gateway_amount` and `gateway_currency` keep their current meaning: they are
-- the payment-gateway payload, not a display value.
--
-- Forward-only and idempotent. `CREATE OR REPLACE VIEW` may only append
-- columns, and `total` is appended last in both arms of the UNION, so the
-- existing column order is untouched. `security_invoker=true` is restated
-- because CREATE OR REPLACE resets options that the WITH clause omits.

CREATE OR REPLACE VIEW "public"."vw_bag_totals" WITH ("security_invoker" = 'true') AS
 WITH "live" AS (
         SELECT "o"."id" AS "order_id",
            "o"."user_id",
            "o"."sid",
            "o"."discount_id",
            "o"."bag_type",
            COALESCE("sum"((("oi"."quantity")::numeric * "off"."price")), (0)::numeric) AS "subtotal",
            COALESCE("sum"("round"((("oi"."quantity")::numeric * "off"."price" * "public"."get_deposit_rate"("off"."price")), 2)), (0)::numeric) AS "deposit_sum"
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
          WHERE ("store_config"."key" = 'kes_usd_rate'::"text"))), 2) AS "gateway_amount",
    (GREATEST((0)::numeric, ("lt"."subtotal" - "lt"."discount_total")) + "lt"."shipping_cost") AS "total"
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
    "o"."gateway_amount",
    "o"."total_amount" AS "total"
   FROM "public"."orders" "o"
  WHERE ("o"."status" = 'payment_due'::"public"."order_status");
