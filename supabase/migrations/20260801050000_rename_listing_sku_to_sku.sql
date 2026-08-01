-- Rename the legacy `listing_sku` column on `order_items` to `sku`.
--
-- The column was named after the entity it came from (a "listing", the term
-- predating Schema.org adoption), not after what it holds (an offer SKU). Every
-- view already outputs it as `sku`; the trigger and backfill DML are the only
-- places the old name survived, and they do so inside function bodies that a
-- schema dump preserves.
--
-- One-shot, forward-only migration. The RENAME COLUMN below has no IF EXISTS
-- guard (Postgres offers none), so re-applying on a database that has already
-- run this file fails at step 1 with 42703. The function and view use
-- OR REPLACE so a later schema dump round-trips cleanly, not so this file is
-- re-runnable.

-- 1. Rename the column itself.
ALTER TABLE "public"."order_items"
  RENAME COLUMN "listing_sku" TO "sku";

-- 2. Replace the snapshot trigger function, pointing at the new column name.
CREATE OR REPLACE FUNCTION "public"."snapshot_order_item_label"()
  RETURNS "trigger"
  LANGUAGE "plpgsql"
  SECURITY DEFINER
  SET "search_path" TO ''
AS $$
DECLARE
  v_name text;
  v_sku text;
BEGIN
  RAISE LOG 'snapshot_order_item_label: order_item %, offer %',
    NEW.id, NEW.offer_id;

  IF NEW.product_name IS NULL OR NEW.sku IS NULL THEN
    SELECT COALESCE(p.name, pv.name, off.sku), off.sku
      INTO v_name, v_sku
      FROM public.offers off
      LEFT JOIN public.product_variants pv ON off.variant_id = pv.id
      LEFT JOIN public.products p ON pv.product_id = p.id
     WHERE off.id = NEW.offer_id;

    NEW.product_name := COALESCE(NEW.product_name, v_name);
    NEW.sku := COALESCE(NEW.sku, v_sku);

    RAISE LOG 'snapshot_order_item_label: resolved product_name=%, sku=%',
      NEW.product_name, NEW.sku;
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."snapshot_order_item_label"() OWNER TO "postgres";

-- 3. Recreate the view that references the column.
--    Column order and security_invoker are preserved verbatim.

CREATE OR REPLACE VIEW "public"."vw_order_items"
  WITH ("security_invoker" = 'true') AS
 SELECT "oi"."id",
    "oi"."order_id",
    "oi"."quantity" AS "order_quantity",
    "oi"."unit_price",
    "oi"."total_price",
    "oi"."offer_id",
    COALESCE("oi"."product_name", "product"."name", "variant"."name",
             "offer"."sku", 'Refurbished device') AS "product_name",
    "offer"."images" AS "offer_images",
    COALESCE("oi"."sku", "offer"."sku") AS "sku"
   FROM ((("public"."order_items" "oi"
     LEFT JOIN "public"."offers" "offer" ON (("oi"."offer_id" = "offer"."id")))
     LEFT JOIN "public"."product_variants" "variant"
       ON (("offer"."variant_id" = "variant"."id")))
     LEFT JOIN "public"."products" "product"
       ON (("variant"."product_id" = "product"."id")));
