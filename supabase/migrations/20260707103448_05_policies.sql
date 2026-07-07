-- 1. Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_groups ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_group_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.postal_addresses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.color_dictionary ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attributes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attribute_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_attribute_values ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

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

-- 5. product_groups Policies
DROP POLICY IF EXISTS product_groups_public_read ON public.product_groups;
CREATE POLICY product_groups_public_read ON public.product_groups FOR SELECT TO public USING (is_active = true);

DROP POLICY IF EXISTS product_groups_admin_all ON public.product_groups;
CREATE POLICY product_groups_admin_all ON public.product_groups FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 6. reviews Policies
DROP POLICY IF EXISTS reviews_read_policy ON public.reviews;
CREATE POLICY reviews_read_policy ON public.reviews FOR SELECT TO public USING (status = 'approved' OR auth.uid() = user_id);

DROP POLICY IF EXISTS reviews_owner_insert ON public.reviews;
CREATE POLICY reviews_owner_insert ON public.reviews FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id AND status = 'pending');

DROP POLICY IF EXISTS reviews_admin_all ON public.reviews;
CREATE POLICY reviews_admin_all ON public.reviews FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 7. products Policies
DROP POLICY IF EXISTS products_public_read ON public.products;
CREATE POLICY products_public_read ON public.products FOR SELECT TO public 
USING (
    is_active = true 
    AND EXISTS (
        SELECT 1 FROM public.product_groups pg 
        WHERE pg.id = product_group_id AND pg.is_active = true
    )
);

DROP POLICY IF EXISTS products_admin_all ON public.products;
CREATE POLICY products_admin_all ON public.products FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 8. offers Policies
DROP POLICY IF EXISTS offers_public_read ON public.offers;
CREATE POLICY offers_public_read ON public.offers FOR SELECT TO public 
USING (
    status = 'active'::public.offer_status 
    AND quantity > 0
    AND EXISTS (
        SELECT 1 FROM public.products p 
        JOIN public.product_groups pg ON p.product_group_id = pg.id
        WHERE p.id = product_id AND p.is_active = true AND pg.is_active = true
    )
);

DROP POLICY IF EXISTS offers_admin_all ON public.offers;
CREATE POLICY offers_admin_all ON public.offers FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 9. product_group_categories Policies
DROP POLICY IF EXISTS pgc_public_read ON public.product_group_categories;
CREATE POLICY pgc_public_read ON public.product_group_categories FOR SELECT TO public 
USING (
    EXISTS (
        SELECT 1 FROM public.product_groups pg
        WHERE pg.id = product_group_id AND pg.is_active = true
    ) AND EXISTS (
        SELECT 1 FROM public.categories c
        WHERE c.id = category_id AND c.is_active = true
    )
);

DROP POLICY IF EXISTS pgc_admin_all ON public.product_group_categories;
CREATE POLICY pgc_admin_all ON public.product_group_categories FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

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
        SELECT 1 FROM public.products p 
        JOIN public.product_groups pg ON p.product_group_id = pg.id
        WHERE p.id = product_id AND p.is_active = true AND pg.is_active = true
    )
);

DROP POLICY IF EXISTS pav_admin_all ON public.product_attribute_values;
CREATE POLICY pav_admin_all ON public.product_attribute_values FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 14. carts Policies
DROP POLICY IF EXISTS carts_owner_select ON public.carts;
CREATE POLICY carts_owner_select ON public.carts FOR SELECT TO public USING (
    auth.uid() = user_id
    OR (sid IS NOT NULL AND sid = current_setting('request.headers', true)::json->>'x-store-session')
);

DROP POLICY IF EXISTS carts_owner_insert ON public.carts;
CREATE POLICY carts_owner_insert ON public.carts FOR INSERT TO public WITH CHECK (
    auth.uid() = user_id
    OR (sid IS NOT NULL AND sid = current_setting('request.headers', true)::json->>'x-store-session')
);

DROP POLICY IF EXISTS carts_owner_update ON public.carts;
CREATE POLICY carts_owner_update ON public.carts FOR UPDATE TO public USING (
    auth.uid() = user_id
    OR (sid IS NOT NULL AND sid = current_setting('request.headers', true)::json->>'x-store-session')
) WITH CHECK (
    auth.uid() = user_id
    OR (sid IS NOT NULL AND sid = current_setting('request.headers', true)::json->>'x-store-session')
);

DROP POLICY IF EXISTS carts_owner_delete ON public.carts;
CREATE POLICY carts_owner_delete ON public.carts FOR DELETE TO public USING (
    auth.uid() = user_id
    OR (sid IS NOT NULL AND sid = current_setting('request.headers', true)::json->>'x-store-session')
);

DROP POLICY IF EXISTS carts_admin_all ON public.carts;
CREATE POLICY carts_admin_all ON public.carts FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 15. cart_items Policies
DROP POLICY IF EXISTS cart_items_owner_select ON public.cart_items;
CREATE POLICY cart_items_owner_select ON public.cart_items FOR SELECT TO public 
USING (
    EXISTS (
        SELECT 1 FROM public.carts c 
        WHERE c.id = cart_id
          AND (
              c.user_id = auth.uid()
              OR (c.sid IS NOT NULL AND c.sid = current_setting('request.headers', true)::json->>'x-store-session')
          )
    )
);

DROP POLICY IF EXISTS cart_items_owner_insert ON public.cart_items;
CREATE POLICY cart_items_owner_insert ON public.cart_items FOR INSERT TO public 
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.carts c 
        WHERE c.id = cart_id
          AND (
              c.user_id = auth.uid()
              OR (c.sid IS NOT NULL AND c.sid = current_setting('request.headers', true)::json->>'x-store-session')
          )
    )
);

DROP POLICY IF EXISTS cart_items_owner_update ON public.cart_items;
CREATE POLICY cart_items_owner_update ON public.cart_items FOR UPDATE TO public 
USING (
    EXISTS (
        SELECT 1 FROM public.carts c 
        WHERE c.id = cart_id
          AND (
              c.user_id = auth.uid()
              OR (c.sid IS NOT NULL AND c.sid = current_setting('request.headers', true)::json->>'x-store-session')
          )
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.carts c 
        WHERE c.id = cart_id
          AND (
              c.user_id = auth.uid()
              OR (c.sid IS NOT NULL AND c.sid = current_setting('request.headers', true)::json->>'x-store-session')
          )
    )
);

DROP POLICY IF EXISTS cart_items_owner_delete ON public.cart_items;
CREATE POLICY cart_items_owner_delete ON public.cart_items FOR DELETE TO public 
USING (
    EXISTS (
        SELECT 1 FROM public.carts c 
        WHERE c.id = cart_id
          AND (
              c.user_id = auth.uid()
              OR (c.sid IS NOT NULL AND c.sid = current_setting('request.headers', true)::json->>'x-store-session')
          )
    )
);

DROP POLICY IF EXISTS cart_items_admin_all ON public.cart_items;
CREATE POLICY cart_items_admin_all ON public.cart_items FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 16. promotions Policies
DROP POLICY IF EXISTS promotions_admin_all ON public.promotions;
CREATE POLICY promotions_admin_all ON public.promotions FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 17. orders Policies
DROP POLICY IF EXISTS orders_owner_read ON public.orders;
CREATE POLICY orders_owner_read ON public.orders FOR SELECT TO authenticated USING (auth.uid() = user_id);

DROP POLICY IF EXISTS orders_admin_all ON public.orders;
CREATE POLICY orders_admin_all ON public.orders FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 18. order_items Policies
DROP POLICY IF EXISTS order_items_owner_read ON public.order_items;
CREATE POLICY order_items_owner_read ON public.order_items FOR SELECT TO authenticated 
USING (
    EXISTS (
        SELECT 1 FROM public.orders o 
        WHERE o.id = order_id AND o.user_id = auth.uid()
    )
);

DROP POLICY IF EXISTS order_items_admin_all ON public.order_items;
CREATE POLICY order_items_admin_all ON public.order_items FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
