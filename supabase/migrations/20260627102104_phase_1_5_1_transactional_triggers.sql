-- ==========================================
-- PHASE 1.5.1: TRANSACTIONAL TRIGGERS
-- ==========================================

-- 1. Inventory Decrement Trigger
-- NOTE (Code Review Resolved): Compensating trigger for inventory restoration on cancellation/return is resolved and implemented in Phase 1.6.1 (20260627120000_phase_1_6_1_pricing_and_lifecycle_fixes.sql).
CREATE OR REPLACE FUNCTION public.reduce_stock_on_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = '' -- Enforced!
AS $$
DECLARE
    v_offer record;
BEGIN
    SELECT quantity, checkout_price INTO v_offer
    FROM public.offers
    WHERE id = NEW.offer_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Offer with ID % not found', NEW.offer_id;
    END IF;

    -- Enforce order_items.unit_price matches current offer checkout_price
    IF NEW.unit_price IS DISTINCT FROM v_offer.checkout_price THEN
        RAISE EXCEPTION 'Order item unit_price (%) does not match current offer checkout_price (%)',
            NEW.unit_price, v_offer.checkout_price;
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

-- 2. Promotion Uses Increment Trigger
-- NOTE (Code Review Resolved): Compensating trigger for promotion current_uses decrement on cancellation/return is resolved and implemented in Phase 1.6.1 (20260627120000_phase_1_6_1_pricing_and_lifecycle_fixes.sql).
CREATE OR REPLACE FUNCTION public.increment_promotion_uses_on_order()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = '' -- Enforced!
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