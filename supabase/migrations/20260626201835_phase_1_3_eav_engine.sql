-- ==========================================
-- PHASE 1.3: EAV ATTRIBUTE ENGINE
-- ==========================================

-- 1. Attributes Table
CREATE TABLE IF NOT EXISTS public.attributes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    code text NOT NULL UNIQUE,
    name text NOT NULL,
    is_filterable boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- 2. Attribute Options
CREATE TABLE IF NOT EXISTS public.attribute_options (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    attribute_id uuid NOT NULL REFERENCES public.attributes(id) ON DELETE CASCADE,
    option_value text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    UNIQUE (attribute_id, option_value)
);

-- 3. Product Attribute Values (Junction)
CREATE TABLE IF NOT EXISTS public.product_attribute_values (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    attribute_id uuid NOT NULL REFERENCES public.attributes(id) ON DELETE CASCADE,
    option_id uuid REFERENCES public.attribute_options(id) ON DELETE RESTRICT,
    text_value text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    -- Enforce one value per attribute per product
    UNIQUE (product_id, attribute_id)
);

-- 4. Attach Update Triggers
CREATE TRIGGER update_attributes_updated_at BEFORE UPDATE ON public.attributes FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();
CREATE TRIGGER update_attribute_options_updated_at BEFORE UPDATE ON public.attribute_options FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();
CREATE TRIGGER update_product_attribute_values_updated_at BEFORE UPDATE ON public.product_attribute_values FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

-- 5. Foreign Key Performance Indexes
CREATE INDEX idx_attribute_options_attr_id ON public.attribute_options(attribute_id);
CREATE INDEX idx_pav_product_id ON public.product_attribute_values(product_id);
CREATE INDEX idx_pav_attribute_id ON public.product_attribute_values(attribute_id);
CREATE INDEX idx_pav_option_id ON public.product_attribute_values(option_id);

-- 6. Row Level Security (RLS)
ALTER TABLE public.attributes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attribute_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_attribute_values ENABLE ROW LEVEL SECURITY;

-- Attributes & Options: Public can read all definitions
CREATE POLICY attributes_public_read ON public.attributes FOR SELECT TO public USING (true);
CREATE POLICY options_public_read ON public.attribute_options FOR SELECT TO public USING (true);

-- Attribute Values: Public can read values ONLY IF the parent product is active
CREATE POLICY pav_public_read ON public.product_attribute_values FOR SELECT TO public 
USING (
    EXISTS (
        SELECT 1 FROM public.products p 
        WHERE p.id = product_id AND p.is_active = true
    )
);

-- Admin Overrides: Full access to all EAV tables
CREATE POLICY attributes_admin_all ON public.attributes FOR ALL TO public USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY options_admin_all ON public.attribute_options FOR ALL TO public USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY pav_admin_all ON public.product_attribute_values FOR ALL TO public USING (public.is_admin()) WITH CHECK (public.is_admin());