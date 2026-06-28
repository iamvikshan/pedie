-- ==========================================
-- PHASE 1.4: HYBRID CART ENGINE
-- ==========================================

-- 1. Cart Status Enum
DO $$ BEGIN
    CREATE TYPE public.cart_status AS ENUM ('active', 'converted', 'abandoned');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. Carts Table
CREATE TABLE IF NOT EXISTS public.carts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    person_id uuid REFERENCES public.profiles(id) ON DELETE CASCADE,
    sid text,
    CONSTRAINT carts_owner_required CHECK (person_id IS NOT NULL OR sid IS NOT NULL),
    status public.cart_status DEFAULT 'active'::public.cart_status NOT NULL,
    expires_at timestamp with time zone DEFAULT (now() + interval '7 days') NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Enforce strictly one active cart per person
CREATE UNIQUE INDEX IF NOT EXISTS idx_carts_one_active_per_person 
ON public.carts (person_id) 
WHERE (status = 'active'::public.cart_status);

-- Enforce strictly one active cart per anonymous session
CREATE UNIQUE INDEX IF NOT EXISTS idx_carts_one_active_per_sid
ON public.carts (sid)
WHERE (status = 'active'::public.cart_status AND sid IS NOT NULL);

-- 3. Cart Items Table
CREATE TABLE IF NOT EXISTS public.cart_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    cart_id uuid NOT NULL REFERENCES public.carts(id) ON DELETE CASCADE,
    offer_id uuid NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
    quantity integer DEFAULT 1 NOT NULL CHECK (quantity > 0),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    -- Prevent duplicate offers in the same cart (frontend should increment quantity instead)
    UNIQUE (cart_id, offer_id)
);

-- 4. Attach Update Triggers
-- Cart status transitions are restricted to administrators/system operations.
-- Non-admin owners may mutate cart items and metadata, but they cannot change
-- status themselves; `converted` and `abandoned` are system-managed outcomes.
CREATE OR REPLACE FUNCTION public.enforce_cart_status_transition()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
    IF NOT public.is_admin() AND NEW.status IS DISTINCT FROM OLD.status THEN
        RAISE EXCEPTION 'Cart status transitions are restricted to administrators';
    END IF;
    RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.enforce_cart_status_transition() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_enforce_cart_status_transition ON public.carts;
CREATE OR REPLACE TRIGGER trg_enforce_cart_status_transition
    BEFORE UPDATE ON public.carts
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_cart_status_transition();

DROP TRIGGER IF EXISTS update_carts_updated_at ON public.carts;
CREATE OR REPLACE TRIGGER update_carts_updated_at BEFORE UPDATE ON public.carts FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();
DROP TRIGGER IF EXISTS update_cart_items_updated_at ON public.cart_items;
CREATE OR REPLACE TRIGGER update_cart_items_updated_at BEFORE UPDATE ON public.cart_items FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

-- 5. Foreign Key Performance Indexes
CREATE INDEX IF NOT EXISTS idx_carts_person_id ON public.carts(person_id);
CREATE INDEX IF NOT EXISTS idx_cart_items_cart_id ON public.cart_items(cart_id);
CREATE INDEX IF NOT EXISTS idx_cart_items_offer_id ON public.cart_items(offer_id);

-- 6. Row Level Security (RLS)
ALTER TABLE public.carts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_items ENABLE ROW LEVEL SECURITY;

-- Carts: Owners (including Anonymous via sid) can select/insert/update/delete their own carts
DROP POLICY IF EXISTS carts_owner_select ON public.carts;
CREATE POLICY carts_owner_select ON public.carts FOR SELECT TO public USING (
    auth.uid() = person_id
    OR (sid IS NOT NULL AND sid = current_setting('request.headers', true)::json->>'x-pedie-sid')
);
DROP POLICY IF EXISTS carts_owner_insert ON public.carts;
CREATE POLICY carts_owner_insert ON public.carts FOR INSERT TO public WITH CHECK (
    auth.uid() = person_id
    OR (sid IS NOT NULL AND sid = current_setting('request.headers', true)::json->>'x-pedie-sid')
);
DROP POLICY IF EXISTS carts_owner_update ON public.carts;
CREATE POLICY carts_owner_update ON public.carts FOR UPDATE TO public USING (
    auth.uid() = person_id
    OR (sid IS NOT NULL AND sid = current_setting('request.headers', true)::json->>'x-pedie-sid')
) WITH CHECK (
    auth.uid() = person_id
    OR (sid IS NOT NULL AND sid = current_setting('request.headers', true)::json->>'x-pedie-sid')
);
DROP POLICY IF EXISTS carts_owner_delete ON public.carts;
CREATE POLICY carts_owner_delete ON public.carts FOR DELETE TO public USING (
    auth.uid() = person_id
    OR (sid IS NOT NULL AND sid = current_setting('request.headers', true)::json->>'x-pedie-sid')
);

-- Cart Items: Owners can select/insert/update/delete items if they own the parent cart
DROP POLICY IF EXISTS cart_items_owner_select ON public.cart_items;
CREATE POLICY cart_items_owner_select ON public.cart_items FOR SELECT TO public 
USING (
    EXISTS (
        SELECT 1 FROM public.carts c 
        WHERE c.id = cart_id
          AND (
              c.person_id = auth.uid()
              OR (c.sid IS NOT NULL AND c.sid = current_setting('request.headers', true)::json->>'x-pedie-sid')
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
              c.person_id = auth.uid()
              OR (c.sid IS NOT NULL AND c.sid = current_setting('request.headers', true)::json->>'x-pedie-sid')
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
              c.person_id = auth.uid()
              OR (c.sid IS NOT NULL AND c.sid = current_setting('request.headers', true)::json->>'x-pedie-sid')
          )
    )
)
WITH CHECK (
    EXISTS (
        SELECT 1 FROM public.carts c 
        WHERE c.id = cart_id
          AND (
              c.person_id = auth.uid()
              OR (c.sid IS NOT NULL AND c.sid = current_setting('request.headers', true)::json->>'x-pedie-sid')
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
              c.person_id = auth.uid()
              OR (c.sid IS NOT NULL AND c.sid = current_setting('request.headers', true)::json->>'x-pedie-sid')
          )
    )
);

-- Admin Overrides: Full access to all carts
DROP POLICY IF EXISTS carts_admin_all ON public.carts;
CREATE POLICY carts_admin_all ON public.carts FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS cart_items_admin_all ON public.cart_items;
CREATE POLICY cart_items_admin_all ON public.cart_items FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE INDEX IF NOT EXISTS idx_carts_sid ON public.carts (sid);

CREATE OR REPLACE FUNCTION public.validate_cart_item_stock()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
    v_offer record;
BEGIN
    SELECT quantity, status
    INTO v_offer
    FROM public.offers
    WHERE id = NEW.offer_id
    FOR UPDATE;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Offer with ID % not found', NEW.offer_id;
    END IF;

    IF v_offer.status IS DISTINCT FROM 'active' THEN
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
CREATE OR REPLACE TRIGGER trg_validate_cart_item_stock BEFORE INSERT OR UPDATE OF quantity, offer_id ON public.cart_items FOR EACH ROW EXECUTE FUNCTION public.validate_cart_item_stock();