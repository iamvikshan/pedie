-- ==========================================
-- PHASE 1.5: PROMOTIONS & ORDER ENGINE
-- ==========================================

-- 1. Schema.org Order Status Enum
DO $$ BEGIN
    CREATE TYPE public.order_status AS ENUM (
        'payment_due', 
        'processing', 
        'in_transit', 
        'delivered', 
        'cancelled', 
        'problem', 
        'returned'
    );
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. Promotions (The Rules Engine for Schema.org discountCodes)
CREATE TABLE IF NOT EXISTS public.promotions (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    code text NOT NULL UNIQUE, -- Maps to Schema.org discountCode
    description text DEFAULT ''::text NOT NULL,
    discount_type text CHECK (discount_type IN ('percentage', 'fixed_amount')) NOT NULL,
    discount_value numeric NOT NULL CHECK (discount_value > 0),
    minimum_order_value numeric DEFAULT 0 NOT NULL CHECK (minimum_order_value >= 0),
    max_uses integer,
    current_uses integer DEFAULT 0 NOT NULL CHECK (current_uses >= 0),
    is_active boolean DEFAULT true NOT NULL,
    starts_at timestamp with time zone DEFAULT now() NOT NULL,
    expires_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT check_promotions_percentage_limit CHECK (discount_type != 'percentage' OR discount_value <= 100),
    CONSTRAINT check_promotions_date_order CHECK (expires_at IS NULL OR expires_at > starts_at),
    CONSTRAINT check_promotions_usage_limit CHECK (max_uses IS NULL OR current_uses <= max_uses)
);

-- 3. Orders (Schema.org: Order)
CREATE TABLE IF NOT EXISTS public.orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    order_number text NOT NULL UNIQUE, -- Schema.org: orderNumber
    person_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT, -- Schema.org: customer
    billing_address_id uuid NOT NULL REFERENCES public.postal_addresses(id) ON DELETE RESTRICT, -- Schema.org: billingAddress
    shipping_address_id uuid NOT NULL REFERENCES public.postal_addresses(id) ON DELETE RESTRICT,
    promotion_id uuid REFERENCES public.promotions(id) ON DELETE RESTRICT,
    discount_code text, -- Schema.org: discountCode (Snapshot)
    discount_value numeric DEFAULT 0 NOT NULL CHECK (discount_value >= 0), -- Schema.org: discount (Snapshot)
    subtotal numeric NOT NULL CHECK (subtotal >= 0),
    shipping_cost numeric DEFAULT 0 NOT NULL CHECK (shipping_cost >= 0),
    total_due numeric GENERATED ALWAYS AS (subtotal + shipping_cost - discount_value) STORED NOT NULL, -- Schema.org: paymentDue
    status public.order_status DEFAULT 'payment_due'::public.order_status NOT NULL, -- Schema.org: orderStatus
    created_at timestamp with time zone DEFAULT now() NOT NULL, -- Schema.org: orderDate
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT check_orders_total_due_non_negative CHECK (total_due >= 0)
);

-- 4. Order Items (Schema.org: OrderItem)
-- NOTE (Code Review): Breaking changes to query shapes (Violation P1) are intentional per project strategy ("Fat DB, Dumb UI").
CREATE TABLE IF NOT EXISTS public.order_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    offer_id uuid NOT NULL REFERENCES public.offers(id) ON DELETE RESTRICT, -- Schema.org: orderedItem
    order_quantity integer NOT NULL CHECK (order_quantity > 0), -- Schema.org: orderQuantity
    unit_price numeric NOT NULL CHECK (unit_price >= 0), -- Immutable snapshot of price at checkout
    total_price numeric GENERATED ALWAYS AS (order_quantity * unit_price) STORED, -- Immutable snapshot of quantity * unit_price
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT check_order_items_total_price_non_negative CHECK (total_price >= 0),
    CONSTRAINT uq_order_items_order_offer UNIQUE (order_id, offer_id)
);

-- 5. Attach Update Triggers
DROP TRIGGER IF EXISTS update_promotions_updated_at ON public.promotions;
CREATE OR REPLACE TRIGGER update_promotions_updated_at BEFORE UPDATE ON public.promotions FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();
DROP TRIGGER IF EXISTS update_orders_updated_at ON public.orders;
CREATE OR REPLACE TRIGGER update_orders_updated_at BEFORE UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();
DROP TRIGGER IF EXISTS update_order_items_updated_at ON public.order_items;
CREATE OR REPLACE TRIGGER update_order_items_updated_at BEFORE UPDATE ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

-- 6. Foreign Key Performance Indexes
CREATE INDEX IF NOT EXISTS idx_orders_person_id ON public.orders(person_id);
CREATE INDEX IF NOT EXISTS idx_orders_promotion_id ON public.orders(promotion_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_offer_id ON public.order_items(offer_id);

-- 7. Row Level Security (RLS)
ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Promotions: STRICTLY ADMIN ONLY. Prevents public scraping of all valid discount codes.
DROP POLICY IF EXISTS promotions_admin_all ON public.promotions;
CREATE POLICY promotions_admin_all ON public.promotions FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Orders: Owners can read their own orders. (No public update/insert, Server Actions handle creation via Service Role)
DROP POLICY IF EXISTS orders_owner_read ON public.orders;
CREATE POLICY orders_owner_read ON public.orders FOR SELECT TO authenticated USING (auth.uid() = person_id);
DROP POLICY IF EXISTS orders_admin_all ON public.orders;
CREATE POLICY orders_admin_all ON public.orders FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Order Items: Owners can read items belonging to their orders.
DROP POLICY IF EXISTS order_items_owner_read ON public.order_items;
CREATE POLICY order_items_owner_read ON public.order_items FOR SELECT TO authenticated 
USING (
    EXISTS (
        SELECT 1 FROM public.orders o 
        WHERE o.id = order_id AND o.person_id = auth.uid()
    )
);
DROP POLICY IF EXISTS order_items_admin_all ON public.order_items;
CREATE POLICY order_items_admin_all ON public.order_items FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE INDEX IF NOT EXISTS idx_orders_user_status ON public.orders (person_id, status);

-- Add promotion_id to carts now that the promotions table has been successfully born
ALTER TABLE public.carts ADD COLUMN IF NOT EXISTS promotion_id uuid REFERENCES public.promotions(id) ON DELETE SET NULL;

DROP VIEW IF EXISTS public.vw_cart_totals;
CREATE OR REPLACE VIEW public.vw_cart_totals WITH (security_invoker = true) AS
SELECT
    c.id AS cart_id,
    c.person_id,
    COALESCE(SUM(ci.quantity * o.checkout_price), 0) AS subtotal
FROM public.carts c
LEFT JOIN public.cart_items ci ON c.id = ci.cart_id
LEFT JOIN public.offers o ON ci.offer_id = o.id
GROUP BY c.id, c.person_id;

REVOKE ALL ON public.vw_cart_totals FROM PUBLIC;
GRANT SELECT ON public.vw_cart_totals TO authenticated;