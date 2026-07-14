-- 1. Profiles Privilege Protection Trigger
CREATE OR REPLACE FUNCTION public.protect_profiles_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = 'public'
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
SECURITY DEFINER SET search_path = 'public'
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

-- 3. Order Item Stock Validation Trigger
CREATE OR REPLACE FUNCTION public.validate_active_order_item_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
    v_offer record;
    v_order_status public.order_status;
BEGIN
    -- Retrieve parent order status
    SELECT status INTO v_order_status
    FROM public.orders
    WHERE id = NEW.order_id;

    -- Check that parent order is still draft before allowing modifications
    IF v_order_status IS DISTINCT FROM 'draft'::public.order_status THEN
        RAISE EXCEPTION 'Cannot modify items on a non-active order (current status: %)', v_order_status;
    END IF;

    SELECT quantity, status
    INTO v_offer
    FROM public.offers
    WHERE id = NEW.offer_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Offer with ID % not found', NEW.offer_id;
    END IF;

    IF v_offer.status <> 'active'::public.offer_status THEN
        RAISE EXCEPTION 'Offer is not active';
    END IF;

    -- Clamp quantity to offers.quantity
    IF NEW.quantity > v_offer.quantity THEN
        NEW.quantity := v_offer.quantity;
    END IF;

    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.validate_active_order_item_stock() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_validate_active_order_item_stock ON public.order_items;
CREATE TRIGGER trg_validate_active_order_item_stock BEFORE INSERT OR UPDATE OF quantity, offer_id ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.validate_active_order_item_stock();

-- 4. Order Inventory Decrement Trigger
CREATE OR REPLACE FUNCTION public.reduce_stock_on_order_conversion()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
    v_item record;
    v_offer_record record;
BEGIN
    -- Loop through order_items for this order (NEW.id)
    FOR v_item IN 
        SELECT offer_id, quantity 
        FROM public.order_items 
        WHERE order_id = NEW.id
    LOOP
        -- Verify stock and active state directly from offers
        SELECT id, quantity 
        INTO v_offer_record
        FROM public.offers
        WHERE id = v_item.offer_id
          AND status = 'active'::public.offer_status
          AND quantity > 0;

        IF NOT FOUND THEN
            RAISE EXCEPTION 'Offer with ID % is not active in the storefront', v_item.offer_id;
        END IF;

        IF v_offer_record.quantity < v_item.quantity THEN
            RAISE EXCEPTION 'Insufficient inventory for offer %. Requested: %, Available: %', 
                v_item.offer_id, v_item.quantity, v_offer_record.quantity;
        END IF;

        -- Update public.offers to reduce stock
        UPDATE public.offers
        SET quantity = quantity - v_item.quantity,
            updated_at = now()
        WHERE id = v_item.offer_id;
    END LOOP;

    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.reduce_stock_on_order_conversion() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_reduce_stock_on_order_conversion ON public.orders;
CREATE TRIGGER trg_reduce_stock_on_order_conversion
    BEFORE UPDATE ON public.orders
    FOR EACH ROW
    WHEN (OLD.status = 'draft'::public.order_status AND NEW.status IN ('payment_due'::public.order_status, 'processing'::public.order_status))
    EXECUTE FUNCTION public.reduce_stock_on_order_conversion();

-- 5. Order Discount Usage Trigger
CREATE OR REPLACE FUNCTION public.increment_discount_uses_on_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
    v_discount record;
BEGIN
    IF NEW.discount_id IS NULL THEN
        RETURN NEW;
    END IF;

    SELECT id, is_active, current_uses, max_uses, starts_at, valid_through, minimum_order_value
    INTO v_discount
    FROM public.discounts
    WHERE id = NEW.discount_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Discount with ID % not found', NEW.discount_id;
    END IF;

    IF NOT v_discount.is_active THEN
        RAISE EXCEPTION 'Discount code is currently inactive';
    END IF;

    IF now() < v_discount.starts_at THEN
        RAISE EXCEPTION 'Discount has not started yet (scheduled to start at %)', v_discount.starts_at;
    END IF;

    IF v_discount.valid_through IS NOT NULL AND now() > v_discount.valid_through THEN
        RAISE EXCEPTION 'Discount has expired (expired at %)', v_discount.valid_through;
    END IF;

    IF v_discount.max_uses IS NOT NULL AND v_discount.current_uses >= v_discount.max_uses THEN
        RAISE EXCEPTION 'Discount utilization limit has been reached';
    END IF;

    IF NEW.subtotal_amount < v_discount.minimum_order_value THEN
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
REVOKE EXECUTE ON FUNCTION public.increment_discount_uses_on_order() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_increment_discount_uses_on_order ON public.orders;
CREATE TRIGGER trg_increment_discount_uses_on_order
    BEFORE UPDATE ON public.orders
    FOR EACH ROW
    WHEN (OLD.status = 'draft'::public.order_status AND NEW.status IN ('payment_due'::public.order_status, 'processing'::public.order_status))
    EXECUTE FUNCTION public.increment_discount_uses_on_order();

-- 7. Variant Slug Helpers & Collision Resolver Trigger
CREATE OR REPLACE FUNCTION public.compute_variant_slug(
    p_parent_slug text,
    p_storage text,
    p_color text
)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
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
SET search_path = 'public'
AS $$
DECLARE
    v_parent_slug text;
    v_base_slug text;
    v_final_slug text;
    v_counter integer := 1;
BEGIN
    SELECT slug INTO v_parent_slug FROM public.products WHERE id = NEW.product_id FOR UPDATE;
    IF v_parent_slug IS NULL THEN
        RAISE EXCEPTION 'Parent product with id % not found', NEW.product_id;
    END IF;

    v_base_slug := public.compute_variant_slug(v_parent_slug, NEW.storage, NEW.color);
    v_final_slug := v_base_slug;

    LOOP
        IF NEW.id IS NOT NULL THEN
            IF NOT EXISTS (
                SELECT 1 FROM public.product_variants 
                WHERE slug = v_final_slug AND id IS DISTINCT FROM NEW.id
            ) THEN
                EXIT;
            END IF;
        ELSE
            IF NOT EXISTS (
                SELECT 1 FROM public.product_variants 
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

DROP TRIGGER IF EXISTS trg_generate_variant_slug ON public.product_variants;
CREATE TRIGGER trg_generate_variant_slug
    BEFORE INSERT OR UPDATE OF color, storage, product_id, slug ON public.product_variants
    FOR EACH ROW
    EXECUTE FUNCTION public.generate_variant_slug();

-- 8. Cascade Variant Slugs on Group Slug Change Trigger
CREATE OR REPLACE FUNCTION public.cascade_variant_slug_on_group_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
    IF OLD.slug IS DISTINCT FROM NEW.slug THEN
        UPDATE public.product_variants
        SET slug = ''
        WHERE product_id = NEW.id;
    END IF;
    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.cascade_variant_slug_on_group_update() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_cascade_variant_slug_on_group_update ON public.products;
CREATE TRIGGER trg_cascade_variant_slug_on_group_update
    AFTER UPDATE OF slug ON public.products
    FOR EACH ROW
    EXECUTE FUNCTION public.cascade_variant_slug_on_group_update();



-- 10. Order Cancellation Stock Recovery Trigger
CREATE OR REPLACE FUNCTION public.restore_stock_on_order_cancel()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
    v_item record;
BEGIN
    IF OLD.status IN ('cancelled'::public.order_status, 'refunded'::public.order_status) THEN
        RETURN NEW;
    END IF;

    IF NEW.status IN ('cancelled'::public.order_status, 'refunded'::public.order_status) THEN
        FOR v_item IN
            SELECT offer_id, quantity
            FROM public.order_items
            WHERE order_id = NEW.id
            FOR UPDATE
        LOOP
            UPDATE public.offers
            SET quantity = quantity + v_item.quantity,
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

-- 11. Order Cancellation Discount Compensation Trigger
CREATE OR REPLACE FUNCTION public.decrement_discount_uses_on_order_cancel()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
    IF OLD.status IN ('cancelled'::public.order_status, 'refunded'::public.order_status) THEN
        RETURN NEW;
    END IF;

    IF OLD.discount_id IS NOT NULL
       AND NEW.status IN ('cancelled'::public.order_status, 'refunded'::public.order_status) THEN
        UPDATE public.discounts
        SET current_uses = GREATEST(current_uses - 1, 0),
            updated_at = now()
        WHERE id = OLD.discount_id;
    END IF;

    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.decrement_discount_uses_on_order_cancel() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_decrement_discount_uses_on_order_cancel ON public.orders;
CREATE TRIGGER trg_decrement_discount_uses_on_order_cancel
    BEFORE UPDATE ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.decrement_discount_uses_on_order_cancel();

-- 12. Standard updated_at triggers for all tables
DROP TRIGGER IF EXISTS update_profiles_updated_at ON public.profiles;
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_brands_updated_at ON public.brands;
CREATE TRIGGER update_brands_updated_at BEFORE UPDATE ON public.brands FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_categories_updated_at ON public.categories;
CREATE TRIGGER update_categories_updated_at BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_products_updated_at ON public.products;
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_reviews_updated_at ON public.reviews;
CREATE TRIGGER update_reviews_updated_at BEFORE UPDATE ON public.reviews FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_product_variants_updated_at ON public.product_variants;
CREATE TRIGGER update_product_variants_updated_at BEFORE UPDATE ON public.product_variants FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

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

DROP TRIGGER IF EXISTS update_discounts_updated_at ON public.discounts;
CREATE TRIGGER update_discounts_updated_at BEFORE UPDATE ON public.discounts FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_collections_updated_at ON public.collections;
CREATE TRIGGER update_collections_updated_at BEFORE UPDATE ON public.collections FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_orders_updated_at ON public.orders;
CREATE TRIGGER update_orders_updated_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_order_items_updated_at ON public.order_items;
CREATE TRIGGER update_order_items_updated_at BEFORE UPDATE ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

-- 15. Order Payment State Transition Trigger
CREATE OR REPLACE FUNCTION public.handle_order_payment_state_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
    -- When payment_metadata is newly attached, automatically transition status to 'processing'
    IF NEW.payment_metadata IS NOT NULL AND OLD.payment_metadata IS NULL AND NEW.status = 'payment_due'::public.order_status THEN
        NEW.status := 'processing'::public.order_status;
    END IF;
    RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.handle_order_payment_state_transition() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_handle_order_payment_state_transition ON public.orders;
CREATE TRIGGER trg_handle_order_payment_state_transition
    BEFORE UPDATE ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.handle_order_payment_state_transition();

