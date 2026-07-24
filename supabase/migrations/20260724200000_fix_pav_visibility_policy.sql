-- Fix pav_public_read visibility join.
--
-- The baseline policy compared "pv.id = pv.product_id" (always false for real
-- rows), so anon storefront reads of product attributes were blocked by RLS
-- even for active products. Relate the attribute row to its product instead.

DROP POLICY IF EXISTS "pav_public_read" ON "public"."product_attribute_values";

DO $$ BEGIN
CREATE POLICY "pav_public_read" ON "public"."product_attribute_values" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM ("public"."product_variants" "pv"
     JOIN "public"."products" "p" ON (("pv"."product_id" = "p"."id")))
  WHERE (("pv"."product_id" = "product_attribute_values"."product_id") AND ("pv"."is_active" = true) AND ("p"."is_active" = true)))));
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
