-- 1. Profiles Privilege Protection Trigger
CREATE OR REPLACE FUNCTION public.protect_profiles_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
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
REVOKE EXECUTE ON FUNCTION public.protect_profiles_privileged_columns() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_protect_profiles_privileged_columns ON public.profiles;
CREATE TRIGGER trg_protect_profiles_privileged_columns
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.protect_profiles_privileged_columns();

-- 2. Auth Registration Sync Trigger
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger 
LANGUAGE plpgsql 
SECURITY DEFINER SET search_path = ''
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
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM PUBLIC;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 3. Cart Status Transition Trigger
CREATE OR REPLACE FUNCTION public.enforce_cart_status_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NEW.status IS DISTINCT FROM OLD.status THEN
        IF OLD.status = 'active' AND NEW.status = 'converted' THEN
            -- Allowed transition via the checkout RPC
        ELSIF NOT public.is_admin() THEN
            RAISE EXCEPTION 'Only administrators can manually update cart status.';
        END IF;
    END IF;
    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.enforce_cart_status_transition() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_enforce_cart_status_transition ON public.carts;
CREATE TRIGGER trg_enforce_cart_status_transition
    BEFORE UPDATE ON public.carts
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_cart_status_transition();

-- 4. Cart Item Stock Validation Trigger
CREATE OR REPLACE FUNCTION public.validate_cart_item_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_offer record;
BEGIN
    SELECT quantity, is_active
    INTO v_offer
    FROM public.offers
    WHERE id = NEW.offer_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Offer with ID % not found', NEW.offer_id;
    END IF;

    IF NOT v_offer.is_active THEN
        RAISE EXCEPTION 'Offer is not active';
    END IF;

    IF NEW.quantity > v_offer.quantity THEN
        RAISE EXCEPTION 'Quantity exceeds available stock';
    END IF;

    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.validate_cart_item_stock() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_validate_cart_item_stock ON public.cart_items;
CREATE TRIGGER trg_validate_cart_item_stock BEFORE INSERT OR UPDATE OF quantity, offer_id ON public.cart_items FOR EACH ROW EXECUTE FUNCTION public.validate_cart_item_stock();

-- 5. Order Inventory Decrement Trigger
CREATE OR REPLACE FUNCTION public.reduce_stock_on_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_offer record;
    v_price numeric;
BEGIN
    -- Lock the offer row to prevent concurrent stock modifications
    SELECT quantity INTO v_offer
    FROM public.offers
    WHERE id = NEW.offer_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Offer with ID % not found', NEW.offer_id;
    END IF;

    -- Retrieve price dynamically from the storefront view
    SELECT price INTO v_price
    FROM public.vw_storefront_offer_grid
    WHERE offer_id = NEW.offer_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Offer with ID % is not active in the storefront', NEW.offer_id;
    END IF;

    -- Enforce order_items.unit_price matches current computed price
    IF NEW.unit_price IS DISTINCT FROM v_price THEN
        RAISE EXCEPTION 'Order item unit_price (%) does not match current offer price (%)',
            NEW.unit_price, v_price;
    END IF;

    IF v_offer.quantity < NEW.order_quantity THEN
        RAISE EXCEPTION 'Insufficient inventory for offer %. Requested: %, Available: %', 
            NEW.offer_id, NEW.order_quantity, v_offer.quantity;
    END IF;

    UPDATE public.offers
    SET quantity = quantity - NEW.order_quantity,
        updated_at = now()
    WHERE id = NEW.offer_id;

    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.reduce_stock_on_order() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_reduce_stock_on_order ON public.order_items;
CREATE TRIGGER trg_reduce_stock_on_order
    BEFORE INSERT ON public.order_items
    FOR EACH ROW
    EXECUTE FUNCTION public.reduce_stock_on_order();

-- 6. Order Promotion Usage Trigger
CREATE OR REPLACE FUNCTION public.increment_promotion_uses_on_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_promo record;
BEGIN
    IF NEW.promotion_id IS NULL THEN
        RETURN NEW;
    END IF;

    SELECT id, is_active, current_uses, max_uses, starts_at, expires_at, minimum_order_value
    INTO v_promo
    FROM public.promotions
    WHERE id = NEW.promotion_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Promotion with ID % not found', NEW.promotion_id;
    END IF;

    IF NOT v_promo.is_active THEN
        RAISE EXCEPTION 'Promotion code is currently inactive';
    END IF;

    IF now() < v_promo.starts_at THEN
        RAISE EXCEPTION 'Promotion has not started yet (scheduled to start at %)', v_promo.starts_at;
    END IF;

    IF v_promo.expires_at IS NOT NULL AND now() > v_promo.expires_at THEN
        RAISE EXCEPTION 'Promotion has expired (expired at %)', v_promo.expires_at;
    END IF;

    IF v_promo.max_uses IS NOT NULL AND v_promo.current_uses >= v_promo.max_uses THEN
        RAISE EXCEPTION 'Promotion utilization limit has been reached';
    END IF;

    IF NEW.subtotal < v_promo.minimum_order_value THEN
        RAISE EXCEPTION 'Order subtotal (%) is below the minimum required order value (%) for this promotion',
            NEW.subtotal, v_promo.minimum_order_value;
    END IF;

    UPDATE public.promotions
    SET current_uses = current_uses + 1,
        updated_at = now()
    WHERE id = NEW.promotion_id;

    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.increment_promotion_uses_on_order() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_increment_promotion_uses_on_order ON public.orders;
CREATE TRIGGER trg_increment_promotion_uses_on_order
    BEFORE INSERT ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.increment_promotion_uses_on_order();

-- 7. Variant Slug Helpers & Collision Resolver Trigger
CREATE OR REPLACE FUNCTION public.compute_variant_slug(
    p_parent_slug text,
    p_storage text,
    p_color text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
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
REVOKE EXECUTE ON FUNCTION public.compute_variant_slug(text, text, text) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.generate_variant_slug()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_parent_slug text;
    v_base_slug text;
    v_final_slug text;
    v_counter integer := 1;
BEGIN
    SELECT slug INTO v_parent_slug FROM public.product_groups WHERE id = NEW.product_group_id FOR UPDATE;
    IF v_parent_slug IS NULL THEN
        RAISE EXCEPTION 'Parent product_group with id % not found', NEW.product_group_id;
    END IF;

    v_base_slug := public.compute_variant_slug(v_parent_slug, NEW.storage, NEW.color);
    v_final_slug := v_base_slug;

    LOOP
        IF NEW.id IS NOT NULL THEN
            IF NOT EXISTS (
                SELECT 1 FROM public.products 
                WHERE slug = v_final_slug AND id IS DISTINCT FROM NEW.id
            ) THEN
                EXIT;
            END IF;
        ELSE
            IF NOT EXISTS (
                SELECT 1 FROM public.products 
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
REVOKE EXECUTE ON FUNCTION public.generate_variant_slug() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_generate_variant_slug ON public.products;
CREATE TRIGGER trg_generate_variant_slug
    BEFORE INSERT OR UPDATE OF color, storage, product_group_id, slug ON public.products
    FOR EACH ROW
    EXECUTE FUNCTION public.generate_variant_slug();

-- 8. Cascade Variant Slugs on Group Slug Change Trigger
CREATE OR REPLACE FUNCTION public.cascade_variant_slug_on_group_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF OLD.slug IS DISTINCT FROM NEW.slug THEN
        UPDATE public.products
        SET slug = ''
        WHERE product_group_id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.cascade_variant_slug_on_group_update() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_cascade_variant_slug_on_group_update ON public.product_groups;
CREATE TRIGGER trg_cascade_variant_slug_on_group_update
    AFTER UPDATE OF slug ON public.product_groups
    FOR EACH ROW
    EXECUTE FUNCTION public.cascade_variant_slug_on_group_update();

-- 9. Offer Checkout Price Trigger
CREATE OR REPLACE FUNCTION public.compute_offer_checkout_price()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_rounded_retail numeric;
    v_rounded_sale numeric;
BEGIN
    v_rounded_retail := LEAST(
        GREATEST(ROUND(NEW.retail_price / 100.0) * 100 - 1, 0),
        NEW.retail_price
    );

    IF NEW.sale_price IS NOT NULL AND NEW.sale_price > 0 THEN
        v_rounded_sale := LEAST(
            GREATEST(ROUND(NEW.sale_price / 100.0) * 100 - 1, 0),
            NEW.sale_price
        );
        NEW.checkout_price := v_rounded_sale;
        NEW.is_sale := true;
    ELSE
        NEW.checkout_price := v_rounded_retail;
        NEW.is_sale := false;
        NEW.sale_price := NULL;
    END IF;

    NEW.featured_override := COALESCE(NEW.featured_override, false);

    IF NEW.featured_override = true THEN
        NEW.featured_deal := true;
    ELSIF NEW.is_sale AND NEW.retail_price > 0 THEN
        NEW.featured_deal := ROUND(((NEW.retail_price - NEW.checkout_price) / NEW.retail_price) * 100) >= 5;
    ELSE
        NEW.featured_deal := false;
    END IF;

    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.compute_offer_checkout_price() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_compute_offer_checkout_price ON public.offers;
CREATE TRIGGER trg_compute_offer_checkout_price
    BEFORE INSERT OR UPDATE ON public.offers
    FOR EACH ROW
    EXECUTE FUNCTION public.compute_offer_checkout_price();

-- 10. Order Cancellation Stock Recovery Trigger
CREATE OR REPLACE FUNCTION public.restore_stock_on_order_cancel()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_item record;
BEGIN
    IF OLD.status IN ('cancelled'::public.order_status, 'returned'::public.order_status) THEN
        RETURN NEW;
    END IF;

    IF NEW.status IN ('cancelled'::public.order_status, 'returned'::public.order_status) THEN
        FOR v_item IN
            SELECT offer_id, order_quantity
            FROM public.order_items
            WHERE order_id = NEW.id
            FOR UPDATE
        LOOP
            UPDATE public.offers
            SET quantity = quantity + v_item.order_quantity,
                updated_at = now()
            WHERE id = v_item.offer_id;
        END LOOP;
    END IF;

    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.restore_stock_on_order_cancel() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_restore_stock_on_order_cancel ON public.orders;
CREATE TRIGGER trg_restore_stock_on_order_cancel
    BEFORE UPDATE ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.restore_stock_on_order_cancel();

-- 11. Order Cancellation Promotion Compensation Trigger
CREATE OR REPLACE FUNCTION public.decrement_promotion_uses_on_order_cancel()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF OLD.status IN ('cancelled'::public.order_status, 'returned'::public.order_status) THEN
        RETURN NEW;
    END IF;

    IF OLD.promotion_id IS NOT NULL
       AND NEW.status IN ('cancelled'::public.order_status, 'returned'::public.order_status) THEN
        UPDATE public.promotions
        SET current_uses = GREATEST(current_uses - 1, 0),
            updated_at = now()
        WHERE id = OLD.promotion_id;
    END IF;

    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.decrement_promotion_uses_on_order_cancel() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_decrement_promotion_uses_on_order_cancel ON public.orders;
CREATE TRIGGER trg_decrement_promotion_uses_on_order_cancel
    BEFORE UPDATE ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.decrement_promotion_uses_on_order_cancel();

-- 12. Standard updated_at triggers for all tables
DROP TRIGGER IF EXISTS update_profiles_updated_at ON public.profiles;
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_brands_updated_at ON public.brands;
CREATE TRIGGER update_brands_updated_at BEFORE UPDATE ON public.brands FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_categories_updated_at ON public.categories;
CREATE TRIGGER update_categories_updated_at BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_product_groups_updated_at ON public.product_groups;
CREATE TRIGGER update_product_groups_updated_at BEFORE UPDATE ON public.product_groups FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_reviews_updated_at ON public.reviews;
CREATE TRIGGER update_reviews_updated_at BEFORE UPDATE ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_products_updated_at ON public.products;
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_offers_updated_at ON public.offers;
CREATE TRIGGER update_offers_updated_at BEFORE UPDATE ON public.offers FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_postal_addresses_updated_at ON public.postal_addresses;
CREATE TRIGGER update_postal_addresses_updated_at BEFORE UPDATE ON public.postal_addresses FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_attributes_updated_at ON public.attributes;
CREATE TRIGGER update_attributes_updated_at BEFORE UPDATE ON public.attributes FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_attribute_options_updated_at ON public.attribute_options;
CREATE TRIGGER update_attribute_options_updated_at BEFORE UPDATE ON public.attribute_options FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_product_attribute_values_updated_at ON public.product_attribute_values;
CREATE TRIGGER update_product_attribute_values_updated_at BEFORE UPDATE ON public.product_attribute_values FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_carts_updated_at ON public.carts;
CREATE TRIGGER update_carts_updated_at BEFORE UPDATE ON public.carts FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_cart_items_updated_at ON public.cart_items;
CREATE TRIGGER update_cart_items_updated_at BEFORE UPDATE ON public.cart_items FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_promotions_updated_at ON public.promotions;
CREATE TRIGGER update_promotions_updated_at BEFORE UPDATE ON public.promotions FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_orders_updated_at ON public.orders;
CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_order_items_updated_at ON public.order_items;
CREATE TRIGGER update_order_items_updated_at BEFORE UPDATE ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();
