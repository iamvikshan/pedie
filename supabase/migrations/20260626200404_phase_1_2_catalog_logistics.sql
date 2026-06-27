-- ==========================================
-- PHASE 1.2: PRODUCTS, OFFERS & LOGISTICS
-- ==========================================

-- 1. Custom Types & Enums (1.1.10)
CREATE TYPE public.offer_status AS ENUM ('draft', 'active', 'reserved', 'sold', 'returned', 'archived');
CREATE TYPE public.offer_type AS ENUM ('standard', 'preorder', 'consignment');
-- Re-create condition_grade since legacy DB was wiped
CREATE TYPE public.condition_grade AS ENUM ('new', 'premium', 'excellent', 'good', 'acceptable', 'for_parts');

-- 2. Products (Variants) (1.1.8)
CREATE TABLE IF NOT EXISTS public.products (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_group_id uuid NOT NULL REFERENCES public.product_groups(id) ON DELETE CASCADE,
    name text NOT NULL,
    slug text NOT NULL UNIQUE,
    storage text,
    color text,
    color_hex text,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- 3. Offers (1.1.9)
-- NOTE (Code Review Resolved): DB-layer pricing calculation trigger driving checkout_price (trg_compute_offer_checkout_price) is resolved and implemented in Phase 1.6.1 (20260627120000_phase_1_6_1_pricing_and_lifecycle_fixes.sql).
CREATE TABLE IF NOT EXISTS public.offers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    sku text NOT NULL UNIQUE,
    product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
    condition public.condition_grade NOT NULL DEFAULT 'good'::public.condition_grade,
    battery_health integer CHECK (battery_health >= 0 AND battery_health <= 100),
    landed_cost numeric CHECK (landed_cost >= 0),
    retail_price numeric NOT NULL CHECK (retail_price >= 0),
    sale_price numeric CHECK (sale_price >= 0),
    msrp numeric CHECK (msrp >= 0),
    checkout_price numeric NOT NULL CHECK (checkout_price >= 0),
    is_sale boolean DEFAULT false NOT NULL,
    featured_deal boolean DEFAULT false NOT NULL,
    featured_override boolean,
    images text[] DEFAULT '{}'::text[] NOT NULL,
    quantity integer DEFAULT 1 NOT NULL CHECK (quantity >= 0),
    status public.offer_status DEFAULT 'draft'::public.offer_status NOT NULL,
    offer_type public.offer_type DEFAULT 'standard'::public.offer_type NOT NULL,
    admin_notes text,
    notes text[] DEFAULT '{}'::text[] NOT NULL,
    includes text[] DEFAULT '{}'::text[] NOT NULL,
    source text,
    source_url text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- 4. Product Group Categories Junction (1.1.11)
CREATE TABLE IF NOT EXISTS public.product_group_categories (
    product_group_id uuid NOT NULL REFERENCES public.product_groups(id) ON DELETE CASCADE,
    category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
    is_primary boolean DEFAULT false NOT NULL,
    PRIMARY KEY (product_group_id, category_id)
);

-- Enforce only one primary category per group
CREATE UNIQUE INDEX idx_product_groups_one_primary 
ON public.product_group_categories (product_group_id) 
WHERE (is_primary = true);

-- 5. Postal Addresses (Localized for Kenya) (1.1.12)
CREATE TABLE IF NOT EXISTS public.postal_addresses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    person_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    address_type text CHECK (address_type IN ('billing', 'shipping', 'other')) DEFAULT 'shipping'::text NOT NULL,
    recipient_name text NOT NULL,
    recipient_phone text NOT NULL,
    alternative_phone text,
    county text NOT NULL,
    city_or_town text NOT NULL,
    estate_or_suburb text NOT NULL,
    road_or_street text,
    building_name text NOT NULL,
    house_or_office_number text NOT NULL,
    landmark text NOT NULL,
    is_default boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- 6. Attach Update Triggers
CREATE TRIGGER update_products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();
CREATE TRIGGER update_offers_updated_at BEFORE UPDATE ON public.offers FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();
CREATE TRIGGER update_postal_addresses_updated_at BEFORE UPDATE ON public.postal_addresses FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

-- 7. Foreign Key Performance Indexes
CREATE INDEX idx_products_product_group_id ON public.products(product_group_id);
CREATE INDEX idx_offers_product_id ON public.offers(product_id);
CREATE INDEX idx_postal_addresses_person_id ON public.postal_addresses(person_id);

-- Enforce single default address per type
CREATE UNIQUE INDEX idx_postal_addresses_one_default 
ON public.postal_addresses (person_id, address_type) 
WHERE (is_default = true);

-- 8. Row Level Security (RLS)
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_group_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.postal_addresses ENABLE ROW LEVEL SECURITY;

-- Products: Public can read active variants ONLY IF the parent product group is also active.
CREATE POLICY products_public_read ON public.products FOR SELECT TO public 
USING (
    is_active = true 
    AND EXISTS (
        SELECT 1 FROM public.product_groups pg 
        WHERE pg.id = product_group_id AND pg.is_active = true
    )
);

-- Offers: Public can read active offers with stock, ONLY IF the parent variant and parent group are active.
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

-- Product Group Categories: Public can read junction mappings only for active product groups and categories.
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

-- Postal Addresses: Owners can read/write their own addresses.
CREATE POLICY postal_addresses_owner_all ON public.postal_addresses FOR ALL TO authenticated 
USING (auth.uid() = person_id) WITH CHECK (auth.uid() = person_id);

-- Admin Overrides: Full access to all tables.
CREATE POLICY products_admin_all ON public.products FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY offers_admin_all ON public.offers FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY pgc_admin_all ON public.product_group_categories FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY postal_addresses_admin_all ON public.postal_addresses FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());