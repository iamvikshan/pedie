-- ==========================================
-- PHASE 1.2: PRODUCTS, OFFERS & LOGISTICS
-- ==========================================

-- 1. Custom Types & Enums (1.1.10)
DO $$ BEGIN
    CREATE TYPE public.offer_status AS ENUM ('draft', 'active', 'reserved', 'sold', 'returned', 'archived');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.offer_type AS ENUM ('standard', 'preorder', 'consignment');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

DO $$ BEGIN
    CREATE TYPE public.condition_grade AS ENUM ('new', 'premium', 'excellent', 'good', 'acceptable', 'for_parts');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 2. Products (Variants) (1.1.8)
CREATE TABLE IF NOT EXISTS public.products (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    product_group_id uuid NOT NULL REFERENCES public.product_groups(id) ON DELETE CASCADE,
    name text NOT NULL,
    slug text NOT NULL UNIQUE CHECK (slug <> ''),
    storage text DEFAULT 'N/A'::text NOT NULL,
    color text DEFAULT 'N/A'::text NOT NULL,
    color_hex text DEFAULT 'N/A'::text NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Generate variant slug automatically before insert or update of keys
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
    SELECT slug INTO v_parent_slug FROM public.product_groups WHERE id = NEW.product_group_id;
    IF v_parent_slug IS NULL THEN
        RAISE EXCEPTION 'Parent product_group with id % not found', NEW.product_group_id;
    END IF;

    v_base_slug := public.compute_variant_slug(v_parent_slug, NEW.storage, NEW.color);
    v_final_slug := v_base_slug;

    -- Sequential collision resolver loop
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
CREATE OR REPLACE TRIGGER trg_generate_variant_slug
    BEFORE INSERT OR UPDATE OF color, storage, product_group_id, slug ON public.products
    FOR EACH ROW
    EXECUTE FUNCTION public.generate_variant_slug();

-- Cascade parent slug changes to variant slugs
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
CREATE OR REPLACE TRIGGER trg_cascade_variant_slug_on_group_update
    AFTER UPDATE OF slug ON public.product_groups
    FOR EACH ROW
    EXECUTE FUNCTION public.cascade_variant_slug_on_group_update();

-- 3. Offers (1.1.9)
-- NOTE (Code Review Resolved): DB-layer pricing calculation trigger driving checkout_price (trg_compute_offer_checkout_price) is resolved and implemented in Phase 1.6.1 (20260627120000_phase_1_6_1_pricing_and_lifecycle_fixes.sql).
CREATE TABLE IF NOT EXISTS public.offers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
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
    admin_notes text DEFAULT ''::text NOT NULL,
    notes text[] DEFAULT '{}'::text[] NOT NULL,
    includes text[] DEFAULT '{}'::text[] NOT NULL,
    source text DEFAULT ''::text NOT NULL,
    source_url text DEFAULT ''::text NOT NULL,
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
CREATE UNIQUE INDEX IF NOT EXISTS idx_product_groups_one_primary 
ON public.product_group_categories (product_group_id) 
WHERE (is_primary = true);

-- 5. Postal Addresses (Localized for Kenya) (1.1.12)
CREATE TABLE IF NOT EXISTS public.postal_addresses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    person_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    address_type text CHECK (address_type IN ('billing', 'shipping', 'other')) DEFAULT 'shipping'::text NOT NULL,
    recipient_name text NOT NULL,
    recipient_phone text NOT NULL,
    alternative_phone text,
    county text NOT NULL,
    city_or_town text NOT NULL,
    estate_or_suburb text NOT NULL,
    road_or_street text DEFAULT ''::text NOT NULL,
    building_name text NOT NULL,
    house_or_office_number text NOT NULL,
    landmark text NOT NULL,
    is_default boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- 6. Attach Update Triggers
DROP TRIGGER IF EXISTS update_products_updated_at ON public.products;
CREATE OR REPLACE TRIGGER update_products_updated_at BEFORE UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();
DROP TRIGGER IF EXISTS update_offers_updated_at ON public.offers;
CREATE OR REPLACE TRIGGER update_offers_updated_at BEFORE UPDATE ON public.offers FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();
DROP TRIGGER IF EXISTS update_postal_addresses_updated_at ON public.postal_addresses;
CREATE OR REPLACE TRIGGER update_postal_addresses_updated_at BEFORE UPDATE ON public.postal_addresses FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

-- 7. Foreign Key Performance Indexes
CREATE INDEX IF NOT EXISTS idx_products_product_group_id ON public.products(product_group_id);
CREATE INDEX IF NOT EXISTS idx_offers_product_id ON public.offers(product_id);
CREATE INDEX IF NOT EXISTS idx_postal_addresses_person_id ON public.postal_addresses(person_id);

-- Enforce single default address per type
CREATE UNIQUE INDEX IF NOT EXISTS idx_postal_addresses_one_default 
ON public.postal_addresses (person_id, address_type) 
WHERE (is_default = true);

-- 8. Row Level Security (RLS)
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.offers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_group_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.postal_addresses ENABLE ROW LEVEL SECURITY;

-- Products: Public can read active variants ONLY IF the parent product group is also active.
DROP POLICY IF EXISTS products_public_read ON public.products;
CREATE POLICY products_public_read ON public.products FOR SELECT TO public 
USING (
    is_active = true 
    AND EXISTS (
        SELECT 1 FROM public.product_groups pg 
        WHERE pg.id = product_group_id AND pg.is_active = true
    )
);

-- Offers: Public can read active offers with stock, ONLY IF the parent variant and parent group are active.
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

-- Product Group Categories: Public can read junction mappings only for active product groups and categories.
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

-- Postal Addresses: Owners can read/write their own addresses.
DROP POLICY IF EXISTS postal_addresses_owner_all ON public.postal_addresses;
CREATE POLICY postal_addresses_owner_all ON public.postal_addresses FOR ALL TO authenticated 
USING (auth.uid() = person_id) WITH CHECK (auth.uid() = person_id);

-- Admin Overrides: Full access to all tables.
DROP POLICY IF EXISTS products_admin_all ON public.products;
CREATE POLICY products_admin_all ON public.products FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS offers_admin_all ON public.offers;
CREATE POLICY offers_admin_all ON public.offers FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS pgc_admin_all ON public.product_group_categories;
CREATE POLICY pgc_admin_all ON public.product_group_categories FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS postal_addresses_admin_all ON public.postal_addresses;
CREATE POLICY postal_addresses_admin_all ON public.postal_addresses FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

CREATE INDEX IF NOT EXISTS idx_offers_active_filter ON public.offers (quantity) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_offers_checkout_price ON public.offers (checkout_price) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_postal_addresses_default ON public.postal_addresses (person_id) WHERE is_default = true;

-- 1. Product Group Level Inventory Grid (Phase 1.6.3 / Relocated)
-- Exposes high-level catalog capital and variant spread.
DROP VIEW IF EXISTS public.vw_admin_inventory_grid;
CREATE OR REPLACE VIEW public.vw_admin_inventory_grid 
WITH (security_invoker = true) AS
SELECT 
    pg.id AS product_group_id,
    pg.name AS group_name,
    pg.slug AS group_slug,
    pg.is_active,
    COUNT(DISTINCT p.id)::integer AS total_variants,
    COUNT(o.id)::integer AS total_offers,
    COALESCE(SUM(o.quantity), 0)::integer AS total_physical_stock,
    COALESCE(SUM(o.landed_cost * o.quantity), 0)::numeric AS total_capital_invested,
    MIN(o.checkout_price)::numeric AS min_checkout_price,
    MAX(o.checkout_price)::numeric AS max_checkout_price
FROM public.product_groups pg
LEFT JOIN public.products p ON pg.id = p.product_group_id
LEFT JOIN public.offers o ON p.id = o.product_id AND o.status = 'active'
WHERE public.is_admin() -- Query planner gatekeeper
GROUP BY pg.id, pg.name, pg.slug, pg.is_active;

-- Strip public visibility and restrict to authenticated
REVOKE ALL ON public.vw_admin_inventory_grid FROM PUBLIC;
GRANT SELECT ON public.vw_admin_inventory_grid TO authenticated;

-- 2. Variant Level Products Grid (Phase 1.6.4 / Relocated)
-- Exposes pricing boundaries and stock levels for specific variant templates.
DROP VIEW IF EXISTS public.vw_admin_products_grid;
CREATE OR REPLACE VIEW public.vw_admin_products_grid 
WITH (security_invoker = true) AS
SELECT 
    p.id AS product_id,
    p.product_group_id,
    pg.name AS group_name,
    p.name AS variant_name,
    p.slug AS variant_slug,
    p.storage,
    p.color,
    p.is_active,
    COUNT(o.id)::integer AS total_offers,
    COALESCE(SUM(o.quantity), 0)::integer AS total_stock,
    MIN(o.checkout_price)::numeric AS min_checkout_price,
    MAX(o.checkout_price)::numeric AS max_checkout_price
FROM public.products p
JOIN public.product_groups pg ON p.product_group_id = pg.id
LEFT JOIN public.offers o ON p.id = o.product_id AND o.status = 'active'
WHERE public.is_admin() -- Query planner gatekeeper
GROUP BY p.id, p.product_group_id, pg.name, p.name, p.slug, p.storage, p.color, p.is_active;

-- Strip public visibility and restrict to authenticated
REVOKE ALL ON public.vw_admin_products_grid FROM PUBLIC;
GRANT SELECT ON public.vw_admin_products_grid TO authenticated;