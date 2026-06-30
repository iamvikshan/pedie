-- ==========================================
-- PHASE 1.6.1: PRICING AND LIFECYCLE COMPENSATION FIXES
-- ==========================================

-- 1. Compute storefront checkout price at the database layer.
--    Mirrors the pricing contract in wiki/catalog.md: rounded sale/retail price
--    drives checkout_price and is_sale, clamped to never exceed the source
--    price so half-hundred boundaries (e.g. KES 1050) cannot overcharge.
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

-- 2. Restore inventory when an order is cancelled or returned.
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

-- 3. Decrement promotion usage when an order is cancelled or returned.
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
