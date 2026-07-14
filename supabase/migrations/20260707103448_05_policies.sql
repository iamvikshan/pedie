-- 1. Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.postal_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.color_dictionary ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attributes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attribute_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_attribute_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.discounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- =============================================================================
-- SESSION ID HELPER FUNCTION
-- =============================================================================
CREATE OR REPLACE FUNCTION public.session_id()
RETURNS text
LANGUAGE plpgsql STABLE
SECURITY DEFINER
SET search_path = 'public'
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

GRANT EXECUTE ON FUNCTION public.session_id() TO authenticated, anon;

-- Table SELECT grants for storefront access (required before RLS evaluation)
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT SELECT ON public.collections TO anon, authenticated;
GRANT SELECT ON public.collection_items TO anon, authenticated;
GRANT SELECT ON public.reviews TO anon, authenticated;
GRANT SELECT ON public.brands TO anon, authenticated;
GRANT SELECT ON public.product_variants TO anon, authenticated;
GRANT SELECT ON public.offers TO anon, authenticated;
GRANT SELECT ON public.color_dictionary TO anon, authenticated;
GRANT SELECT ON public.products TO anon, authenticated;
GRANT SELECT ON public.product_categories TO anon, authenticated;
GRANT SELECT ON public.profiles TO anon, authenticated;
GRANT SELECT ON public.offer_discounts TO anon, authenticated;
GRANT SELECT ON public.discounts TO anon, authenticated;
GRANT SELECT ON public.attributes TO anon, authenticated;
GRANT SELECT ON public.attribute_options TO anon, authenticated;
GRANT SELECT ON public.product_attribute_values TO anon, authenticated;

-- 2. profiles Policies
DROP POLICY IF EXISTS profiles_owner_read ON public.profiles;
CREATE POLICY profiles_owner_read ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);

DROP POLICY IF EXISTS profiles_owner_update ON public.profiles;
CREATE POLICY profiles_owner_update ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

DROP POLICY IF EXISTS profiles_admin_all ON public.profiles;
CREATE POLICY profiles_admin_all ON public.profiles FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 3. brands Policies
DROP POLICY IF EXISTS brands_public_read ON public.brands;
CREATE POLICY brands_public_read ON public.brands FOR SELECT TO public USING (is_active = true);

DROP POLICY IF EXISTS brands_admin_all ON public.brands;
CREATE POLICY brands_admin_all ON public.brands FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 4. categories Policies
DROP POLICY IF EXISTS categories_public_read ON public.categories;
CREATE POLICY categories_public_read ON public.categories FOR SELECT TO public USING (is_active = true);

DROP POLICY IF EXISTS categories_admin_all ON public.categories;
CREATE POLICY categories_admin_all ON public.categories FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 5. products Policies
DROP POLICY IF EXISTS products_public_read ON public.products;
CREATE POLICY products_public_read ON public.products FOR SELECT TO public USING (is_active = true);

DROP POLICY IF EXISTS products_admin_all ON public.products;
CREATE POLICY products_admin_all ON public.products FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 6. reviews Policies
DROP POLICY IF EXISTS reviews_read_policy ON public.reviews;
CREATE POLICY reviews_read_policy ON public.reviews FOR SELECT TO public USING (status = 'approved' OR auth.uid() = user_id);

DROP POLICY IF EXISTS reviews_owner_insert ON public.reviews;
CREATE POLICY reviews_owner_insert ON public.reviews FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND status = 'pending');

DROP POLICY IF EXISTS reviews_admin_all ON public.reviews;
CREATE POLICY reviews_admin_all ON public.reviews FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 7. product_variants Policies
DROP POLICY IF EXISTS product_variants_public_read ON public.product_variants;
CREATE POLICY product_variants_public_read ON public.product_variants FOR SELECT TO public 
USING (
    is_active = true 
    AND EXISTS (
        SELECT 1 FROM public.products p 
        WHERE p.id = product_id AND p.is_active = true
    )
);

DROP POLICY IF EXISTS product_variants_admin_all ON public.product_variants;
CREATE POLICY product_variants_admin_all ON public.product_variants FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 8. offers Policies
DROP POLICY IF EXISTS offers_public_read ON public.offers;
CREATE POLICY offers_public_read ON public.offers FOR SELECT TO public 
USING (
    status = 'active'::public.offer_status 
    AND quantity > 0
    AND EXISTS (
        SELECT 1 FROM public.product_variants pv 
        JOIN public.products p ON pv.product_id = p.id
        WHERE pv.id = offers.product_id AND pv.is_active = true AND p.is_active = true
    )
);

DROP POLICY IF EXISTS offers_admin_all ON public.offers;
CREATE POLICY offers_admin_all ON public.offers FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 9. product_categories Policies
DROP POLICY IF EXISTS pc_public_read ON public.product_categories;
CREATE POLICY pc_public_read ON public.product_categories FOR SELECT TO public 
USING (
    EXISTS (
        SELECT 1 FROM public.products p
        WHERE p.id = product_id AND p.is_active = true
    ) AND EXISTS (
        SELECT 1 FROM public.categories c
        WHERE c.id = category_id AND c.is_active = true
    )
);

DROP POLICY IF EXISTS pc_admin_all ON public.product_categories;
CREATE POLICY pc_admin_all ON public.product_categories FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 10. postal_addresses Policies
DROP POLICY IF EXISTS postal_addresses_owner_all ON public.postal_addresses;
CREATE POLICY postal_addresses_owner_all ON public.postal_addresses FOR ALL TO authenticated 
USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS postal_addresses_admin_all ON public.postal_addresses;
CREATE POLICY postal_addresses_admin_all ON public.postal_addresses FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 11. color_dictionary Policies
DROP POLICY IF EXISTS color_dictionary_public_read ON public.color_dictionary;
CREATE POLICY color_dictionary_public_read ON public.color_dictionary FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS color_dictionary_admin_all ON public.color_dictionary;
CREATE POLICY color_dictionary_admin_all ON public.color_dictionary FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 12. attributes & options Policies
DROP POLICY IF EXISTS attributes_public_read ON public.attributes;
CREATE POLICY attributes_public_read ON public.attributes FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS options_public_read ON public.attribute_options;
CREATE POLICY options_public_read ON public.attribute_options FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS attributes_admin_all ON public.attributes;
CREATE POLICY attributes_admin_all ON public.attributes FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS options_admin_all ON public.attribute_options;
CREATE POLICY options_admin_all ON public.attribute_options FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 13. product_attribute_values Policies
DROP POLICY IF EXISTS pav_public_read ON public.product_attribute_values;
CREATE POLICY pav_public_read ON public.product_attribute_values FOR SELECT TO public 
USING (
    EXISTS (
        SELECT 1 FROM public.product_variants pv 
        JOIN public.products p ON pv.product_id = p.id
        WHERE pv.id = product_id AND pv.is_active = true AND p.is_active = true
    )
);

DROP POLICY IF EXISTS pav_admin_all ON public.product_attribute_values;
CREATE POLICY pav_admin_all ON public.product_attribute_values FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 16. discounts Policies
DROP POLICY IF EXISTS discounts_storefront_read ON public.discounts;
CREATE POLICY discounts_storefront_read ON public.discounts
  FOR SELECT TO public
  USING (is_active = true AND discount_code IS NULL);

DROP POLICY IF EXISTS discounts_admin_all ON public.discounts;
CREATE POLICY discounts_admin_all ON public.discounts FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 17. orders Policies
DROP POLICY IF EXISTS orders_owner_read ON public.orders;
CREATE POLICY orders_owner_read
  ON public.orders
  FOR SELECT TO public
  USING (
    auth.uid() = user_id
    OR sid = public.session_id()
  );

DROP POLICY IF EXISTS orders_admin_all ON public.orders;
CREATE POLICY orders_admin_all ON public.orders FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS orders_owner_update ON public.orders;
CREATE POLICY orders_owner_update
  ON public.orders
  FOR UPDATE TO public
  USING (auth.uid() = user_id OR sid = public.session_id())
  WITH CHECK (auth.uid() = user_id OR sid = public.session_id());

-- 18. order_items Policies
DROP POLICY IF EXISTS order_items_owner_read ON public.order_items;
CREATE POLICY order_items_owner_read
  ON public.order_items
  FOR SELECT TO public
  USING (
    EXISTS (
      SELECT 1 FROM public.orders o
      WHERE o.id = order_id
        AND (
          o.user_id = auth.uid()
          OR o.sid = public.session_id()
        )
    )
  );

DROP POLICY IF EXISTS order_items_admin_all ON public.order_items;
CREATE POLICY order_items_admin_all ON public.order_items FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 19. offer_discounts Policies
ALTER TABLE public.offer_discounts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS offer_discounts_public_read
  ON public.offer_discounts;
CREATE POLICY offer_discounts_public_read
  ON public.offer_discounts
  FOR SELECT TO public
  USING (true);

DROP POLICY IF EXISTS offer_discounts_admin_all
  ON public.offer_discounts;
CREATE POLICY offer_discounts_admin_all
  ON public.offer_discounts
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 20. collections Policies
ALTER TABLE public.collections ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS collections_public_read ON public.collections;
CREATE POLICY collections_public_read ON public.collections
  FOR SELECT TO public
  USING (is_active = true);

DROP POLICY IF EXISTS collections_admin_all ON public.collections;
CREATE POLICY collections_admin_all ON public.collections
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 21. collection_items Policies
ALTER TABLE public.collection_items ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS collection_items_public_read ON public.collection_items;
CREATE POLICY collection_items_public_read ON public.collection_items
  FOR SELECT TO public
  USING (true);

DROP POLICY IF EXISTS collection_items_admin_all ON public.collection_items;
CREATE POLICY collection_items_admin_all ON public.collection_items
  FOR ALL TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());
