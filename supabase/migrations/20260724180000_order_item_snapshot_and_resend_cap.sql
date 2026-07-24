-- Snapshot the product name + SKU onto each order line at creation, and cap
-- customer resends.
--
-- vw_order_items resolved item names by joining the live catalog under a
-- security_invoker view. Once a unique-inventory offer sells out (quantity -> 0)
-- the offers_public_read policy hides it from the buyer, so a guest's receipt
-- showed the generic fallback while the admin-sent email (RLS bypassed) showed
-- the real device. An order is an immutable record: capture the label at
-- purchase so the receipt never depends on live catalog visibility.

ALTER TABLE "public"."order_items"
  ADD COLUMN IF NOT EXISTS "product_name" "text";
ALTER TABLE "public"."order_items"
  ADD COLUMN IF NOT EXISTS "listing_sku" "text";

-- Populate the snapshot on insert, bypassing RLS (SECURITY DEFINER) so it
-- captures the catalog label even for guest inserts.
CREATE OR REPLACE FUNCTION "public"."snapshot_order_item_label"()
  RETURNS "trigger"
  LANGUAGE "plpgsql"
  SECURITY DEFINER
  SET "search_path" TO 'public'
AS $$
DECLARE
  v_name "text";
  v_sku "text";
BEGIN
  IF NEW.product_name IS NULL OR NEW.listing_sku IS NULL THEN
    SELECT COALESCE(p.name, pv.name, off.sku), off.sku
      INTO v_name, v_sku
      FROM public.offers off
      LEFT JOIN public.product_variants pv ON off.variant_id = pv.id
      LEFT JOIN public.products p ON pv.product_id = p.id
     WHERE off.id = NEW.offer_id;
    NEW.product_name := COALESCE(NEW.product_name, v_name);
    NEW.listing_sku := COALESCE(NEW.listing_sku, v_sku);
  END IF;
  RETURN NEW;
END;
$$;

ALTER FUNCTION "public"."snapshot_order_item_label"() OWNER TO "postgres";

DROP TRIGGER IF EXISTS "trg_snapshot_order_item_label" ON "public"."order_items";
CREATE TRIGGER "trg_snapshot_order_item_label"
  BEFORE INSERT ON "public"."order_items"
  FOR EACH ROW EXECUTE FUNCTION "public"."snapshot_order_item_label"();

-- Backfill existing rows from the current catalog.
UPDATE "public"."order_items" "oi"
   SET "product_name" = COALESCE("oi"."product_name", "p"."name", "pv"."name", "off"."sku"),
       "listing_sku" = COALESCE("oi"."listing_sku", "off"."sku")
  FROM "public"."offers" "off"
  LEFT JOIN "public"."product_variants" "pv" ON "off"."variant_id" = "pv"."id"
  LEFT JOIN "public"."products" "p" ON "pv"."product_id" = "p"."id"
 WHERE "off"."id" = "oi"."offer_id"
   AND ("oi"."product_name" IS NULL OR "oi"."listing_sku" IS NULL);

-- Prefer the immutable snapshot; fall back to the live join (defensive) and a
-- generic label only if all are missing.
CREATE OR REPLACE VIEW "public"."vw_order_items" WITH ("security_invoker" = 'true') AS
 SELECT "oi"."id",
    "oi"."order_id",
    "oi"."quantity" AS "order_quantity",
    "oi"."unit_price",
    "oi"."total_price",
    "oi"."offer_id",
    COALESCE("oi"."product_name", "product"."name", "variant"."name", "offer"."sku", 'Refurbished device') AS "product_name",
    "offer"."images" AS "offer_images",
    COALESCE("oi"."listing_sku", "offer"."sku") AS "sku"
   FROM ((("public"."order_items" "oi"
     LEFT JOIN "public"."offers" "offer" ON (("oi"."offer_id" = "offer"."id")))
     LEFT JOIN "public"."product_variants" "variant" ON (("offer"."variant_id" = "variant"."id")))
     LEFT JOIN "public"."products" "product" ON (("variant"."product_id" = "product"."id")));

-- Resend cap: how many times a customer has re-requested a notification.
ALTER TABLE "public"."notification_log"
  ADD COLUMN IF NOT EXISTS "resend_count" integer DEFAULT 0 NOT NULL;
