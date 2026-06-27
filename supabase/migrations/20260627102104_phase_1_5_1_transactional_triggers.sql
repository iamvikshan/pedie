-- ==========================================
-- PHASE 1.5.1: TRANSACTIONAL TRIGGERS
-- ==========================================

-- 1. Inventory Decrement Trigger
CREATE OR REPLACE FUNCTION public.reduce_offer_stock_on_order_item_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_available_qty integer;
BEGIN
    SELECT quantity INTO v_available_qty
    FROM public.offers
    WHERE id = NEW.offer_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Offer with ID % not found', NEW.offer_id;
    END IF;

    IF v_available_qty < NEW.order_quantity THEN
        RAISE EXCEPTION 'Insufficient inventory for offer %. Requested: %, Available: %', 
            NEW.offer_id, NEW.order_quantity, v_available_qty;
    END IF;

    UPDATE public.offers
    SET quantity = quantity - NEW.order_quantity,
        updated_at = now()
    WHERE id = NEW.offer_id;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_reduce_offer_stock_on_order_item_insert
    BEFORE INSERT ON public.order_items
    FOR EACH ROW
    EXECUTE FUNCTION public.reduce_offer_stock_on_order_item_insert();

-- 2. Promotion Uses Increment Trigger
CREATE OR REPLACE FUNCTION public.increment_promotion_uses_on_order_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
    v_promo record;
BEGIN
    IF NEW.promotion_id IS NULL THEN
        RETURN NEW;
    END IF;

    SELECT id, is_active, current_uses, max_uses, starts_at, expires_at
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

    UPDATE public.promotions
    SET current_uses = current_uses + 1,
        updated_at = now()
    WHERE id = NEW.promotion_id;

    RETURN NEW;
END;
$$;

CREATE TRIGGER trg_increment_promotion_uses_on_order_insert
    BEFORE INSERT ON public.orders
    FOR EACH ROW
    EXECUTE FUNCTION public.increment_promotion_uses_on_order_insert();