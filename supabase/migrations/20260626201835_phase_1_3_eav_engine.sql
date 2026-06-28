-- ==========================================
-- PHASE 1.3: EAV ATTRIBUTE ENGINE
-- ==========================================

-- 1. Attributes Table
CREATE TABLE IF NOT EXISTS public.attributes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    code text NOT NULL UNIQUE,
    name text NOT NULL,
    is_filterable boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- 2. Attribute Options
CREATE TABLE IF NOT EXISTS public.attribute_options (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    attribute_id uuid NOT NULL REFERENCES public.attributes(id) ON DELETE CASCADE,
    option_value text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    UNIQUE (attribute_id, option_value),
    CONSTRAINT uq_attribute_options_composite UNIQUE (attribute_id, id)
);

-- 3. Product Attribute Values (Junction)
CREATE TABLE IF NOT EXISTS public.product_attribute_values (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    attribute_id uuid NOT NULL REFERENCES public.attributes(id) ON DELETE CASCADE,
    option_id uuid, -- Reference defined via composite foreign key below
    text_value text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    -- Enforce one value per attribute per product
    UNIQUE (product_id, attribute_id),
    CONSTRAINT check_option_or_text_value CHECK (
      (option_id IS NOT NULL AND text_value IS NULL) OR
      (option_id IS NULL AND text_value IS NOT NULL)
    ),
    CONSTRAINT fk_product_attribute_values_composite FOREIGN KEY (attribute_id, option_id) REFERENCES public.attribute_options(attribute_id, id) ON DELETE CASCADE
);

-- 4. Attach Update Triggers
DROP TRIGGER IF EXISTS update_attributes_updated_at ON public.attributes;
CREATE TRIGGER update_attributes_updated_at BEFORE UPDATE ON public.attributes FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_attribute_options_updated_at ON public.attribute_options;
CREATE TRIGGER update_attribute_options_updated_at BEFORE UPDATE ON public.attribute_options FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_product_attribute_values_updated_at ON public.product_attribute_values;
CREATE TRIGGER update_product_attribute_values_updated_at BEFORE UPDATE ON public.product_attribute_values FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

-- 5. Foreign Key Performance Indexes
CREATE INDEX IF NOT EXISTS idx_attribute_options_attr_id ON public.attribute_options(attribute_id);
CREATE INDEX IF NOT EXISTS idx_pav_product_id ON public.product_attribute_values(product_id);
CREATE INDEX IF NOT EXISTS idx_pav_attribute_id ON public.product_attribute_values(attribute_id);
CREATE INDEX IF NOT EXISTS idx_pav_option_id ON public.product_attribute_values(option_id);

-- 6. Row Level Security (RLS)
ALTER TABLE public.attributes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.attribute_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_attribute_values ENABLE ROW LEVEL SECURITY;

-- Attributes & Options: Public can read all definitions
DROP POLICY IF EXISTS attributes_public_read ON public.attributes;
CREATE POLICY attributes_public_read ON public.attributes FOR SELECT TO public USING (true);
DROP POLICY IF EXISTS options_public_read ON public.attribute_options;
CREATE POLICY options_public_read ON public.attribute_options FOR SELECT TO public USING (true);

-- Attribute Values: Public can read values ONLY IF the parent product and group are active
DROP POLICY IF EXISTS pav_public_read ON public.product_attribute_values;
CREATE POLICY pav_public_read ON public.product_attribute_values FOR SELECT TO public 
USING (
    EXISTS (
        SELECT 1 FROM public.products p 
        JOIN public.product_groups pg ON p.product_group_id = pg.id
        WHERE p.id = product_id AND p.is_active = true AND pg.is_active = true
    )
);

-- Admin Overrides: Full access to all EAV tables
DROP POLICY IF EXISTS attributes_admin_all ON public.attributes;
CREATE POLICY attributes_admin_all ON public.attributes FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS options_admin_all ON public.attribute_options;
CREATE POLICY options_admin_all ON public.attribute_options FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
DROP POLICY IF EXISTS pav_admin_all ON public.product_attribute_values;
CREATE POLICY pav_admin_all ON public.product_attribute_values FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());