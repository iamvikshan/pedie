-- 1. profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
    id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    first_name text DEFAULT '' NOT NULL,
    last_name text DEFAULT '' NOT NULL,
    email text DEFAULT '' NOT NULL,
    phone text DEFAULT '' NOT NULL,
    avatar_url text DEFAULT '' NOT NULL,
    role public.user_role DEFAULT 'customer'::public.user_role NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    last_login_at timestamp with time zone,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT chk_profiles_phone_no_whitespace CHECK (phone = btrim(phone))
);

-- 2. brands Table
CREATE TABLE IF NOT EXISTS public.brands (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    name text NOT NULL,
    slug text NOT NULL UNIQUE CHECK (slug <> ''),
    logo text NOT NULL DEFAULT '',
    website text NOT NULL DEFAULT '',
    is_active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- 3. categories Table
CREATE TABLE IF NOT EXISTS public.categories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    name text NOT NULL,
    slug text NOT NULL UNIQUE CHECK (slug <> ''),
    description text NOT NULL DEFAULT '',
    image text NOT NULL DEFAULT '',
    parent_id uuid REFERENCES public.categories(id) ON DELETE CASCADE,
    is_active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    show_in_nav boolean NOT NULL DEFAULT true,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- 4. products Table
CREATE TABLE IF NOT EXISTS public.products (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE RESTRICT,
    name text NOT NULL,
    slug text NOT NULL UNIQUE CHECK (slug <> ''),
    description text NOT NULL DEFAULT '',
    image text DEFAULT '' NOT NULL,
    average_rating numeric DEFAULT 0 NOT NULL CHECK (average_rating >= 0 AND average_rating <= 5),
    review_count integer DEFAULT 0 NOT NULL CHECK (review_count >= 0),
    is_active boolean DEFAULT true NOT NULL,
    fts tsvector GENERATED ALWAYS AS (
        to_tsvector('english', coalesce(name, '') || ' ' || coalesce(description, ''))
    ) STORED,
    embedding extensions.vector(1536),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- 5. reviews Table
CREATE TABLE IF NOT EXISTS public.reviews (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    rating integer NOT NULL CONSTRAINT chk_reviews_rating_range CHECK (rating >= 1 AND rating <= 5),
    title text,
    body text,
    status text NOT NULL DEFAULT 'pending' CONSTRAINT chk_reviews_status_values CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- 6. color_dictionary Table
CREATE TABLE IF NOT EXISTS public.color_dictionary (
    name text PRIMARY KEY,
    hex_code text NOT NULL,
    family text NOT NULL,
    is_light boolean DEFAULT false NOT NULL
);

-- 7. product_variants Table
CREATE TABLE IF NOT EXISTS public.product_variants (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    name text NOT NULL,
    slug text NOT NULL UNIQUE CHECK (slug <> ''),
    storage text DEFAULT 'N/A'::text NOT NULL,
    color text DEFAULT 'N/A'::text NOT NULL REFERENCES public.color_dictionary(name) ON DELETE RESTRICT,
    seo_title text,
    seo_description text,
    images text[] DEFAULT '{}'::text[] NOT NULL,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- 8. offers Table
CREATE TABLE IF NOT EXISTS public.offers (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    sku text NOT NULL UNIQUE,
    product_id uuid NOT NULL REFERENCES public.product_variants(id) ON DELETE RESTRICT,
    condition public.condition_grade NOT NULL DEFAULT 'good'::public.condition_grade,
    battery_health integer CHECK (battery_health >= 0 AND battery_health <= 100),
    landed_cost numeric(12,2) CHECK (landed_cost >= 0),
    list_price numeric(12,2) NOT NULL CHECK (list_price >= 0),
    price numeric(12,2) NOT NULL DEFAULT 0.00 CHECK (price >= 0),
    msrp numeric(12,2) CHECK (msrp >= 0),
    images text[] DEFAULT '{}'::text[] NOT NULL,
    quantity integer DEFAULT 0 NOT NULL CHECK (quantity >= 0),
    offer_type public.offer_type DEFAULT 'standard'::public.offer_type NOT NULL,
    metadata jsonb DEFAULT '{}'::jsonb,
    includes text[] DEFAULT '{}'::text[] NOT NULL,
    source text DEFAULT ''::text NOT NULL,
    source_url text DEFAULT ''::text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    status public.offer_status DEFAULT 'draft'::public.offer_status,
    CONSTRAINT chk_enforce_landed_cost_on_active CHECK (status <> 'active'::public.offer_status OR landed_cost IS NOT NULL)
);

-- 9. product_categories Table
CREATE TABLE IF NOT EXISTS public.product_categories (
    product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE CASCADE,
    is_primary boolean DEFAULT false NOT NULL,
    PRIMARY KEY (product_id, category_id)
);

-- 10. postal_addresses Table
CREATE TABLE IF NOT EXISTS public.postal_addresses (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    address_type text CHECK (address_type IN ('billing', 'shipping', 'other')) DEFAULT 'shipping'::text NOT NULL,
    recipient_name text NOT NULL,
    recipient_phone text NOT NULL,
    alternative_phone text DEFAULT ''::text NOT NULL,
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

-- 11. attributes Table
CREATE TABLE IF NOT EXISTS public.attributes (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    code text NOT NULL UNIQUE,
    name text NOT NULL,
    is_filterable boolean DEFAULT false NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- 12. attribute_options Table
CREATE TABLE IF NOT EXISTS public.attribute_options (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    attribute_id uuid NOT NULL REFERENCES public.attributes(id) ON DELETE CASCADE,
    option_value text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    UNIQUE (attribute_id, option_value),
    CONSTRAINT uq_attribute_options_composite UNIQUE (attribute_id, id)
);

-- 13. product_attribute_values Table
CREATE TABLE IF NOT EXISTS public.product_attribute_values (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    attribute_id uuid NOT NULL REFERENCES public.attributes(id) ON DELETE CASCADE,
    option_id uuid,
    text_value text,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    UNIQUE (product_id, attribute_id),
    CONSTRAINT check_option_or_text_value CHECK (
      (option_id IS NOT NULL AND text_value IS NULL) OR
      (option_id IS NULL AND text_value IS NOT NULL)
    ),
    CONSTRAINT fk_product_attribute_values_composite FOREIGN KEY (attribute_id, option_id) REFERENCES public.attribute_options(attribute_id, id) ON DELETE CASCADE
);

-- 14. discounts Table
CREATE TABLE IF NOT EXISTS public.discounts (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    name text NOT NULL,
    discount_code text UNIQUE,
    discount_type text CHECK (discount_type IN ('percentage', 'fixed')) NOT NULL,
    discount_value numeric(12,2) NOT NULL CHECK (discount_value > 0),
    valid_from timestamp with time zone DEFAULT now() NOT NULL,
    valid_through timestamp with time zone,
    is_active boolean DEFAULT true NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    -- Discount constraints and scheduling
    minimum_order_value numeric(12,2) DEFAULT 0.00,
    current_uses integer DEFAULT 0,
    max_uses integer,
    starts_at timestamp with time zone DEFAULT now(),
    CONSTRAINT check_discounts_percentage_limit CHECK (discount_type != 'percentage' OR discount_value <= 100),
    CONSTRAINT check_discounts_date_order CHECK (valid_through IS NULL OR valid_through > valid_from)
);

-- 14b. offer_discounts Table
CREATE TABLE IF NOT EXISTS public.offer_discounts (
    offer_id uuid NOT NULL REFERENCES public.offers(id) ON DELETE CASCADE,
    discount_id uuid NOT NULL REFERENCES public.discounts(id) ON DELETE CASCADE,
    PRIMARY KEY (offer_id, discount_id)
);

-- 14c. discounts Expiry Trigger
CREATE OR REPLACE FUNCTION public.check_discount_expiry()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
    IF NEW.valid_through IS NOT NULL AND NEW.valid_through < now() THEN
        NEW.is_active := false;
    END IF;
    RETURN NEW;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.check_discount_expiry() FROM public;

CREATE TRIGGER trg_check_discount_expiry
    BEFORE INSERT OR UPDATE ON public.discounts
    FOR EACH ROW
    EXECUTE FUNCTION public.check_discount_expiry();

-- 14d. collection_type ENUM
DO $$ BEGIN
    CREATE TYPE public.collection_type AS ENUM ('manual', 'automatic', 'flash_sale');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 14e. collections Table
CREATE TABLE IF NOT EXISTS public.collections (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    title text NOT NULL,
    slug text NOT NULL UNIQUE,
    description text,
    type public.collection_type NOT NULL DEFAULT 'manual',
    placement text NOT NULL DEFAULT 'homepage',
    display_order int NOT NULL DEFAULT 0,
    max_items int DEFAULT 12,
    is_active boolean NOT NULL DEFAULT true,
    auto_rules jsonb,
    starts_at timestamptz,
    ends_at timestamptz,
    show_timer boolean NOT NULL DEFAULT false,
    badge_text text,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now()
);

-- 14f. collection_items Junction Table
CREATE TABLE IF NOT EXISTS public.collection_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    collection_id uuid NOT NULL REFERENCES public.collections(id) ON DELETE CASCADE,
    product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    display_order int NOT NULL DEFAULT 0,
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_collection_item UNIQUE (collection_id, product_id)
);

-- 15. orders Table
CREATE TABLE IF NOT EXISTS public.orders (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    order_number text UNIQUE,
    user_id uuid REFERENCES public.profiles(id) ON DELETE RESTRICT,
    sid text,
    contact_email text,
    contact_phone text,
    CONSTRAINT orders_owner_required CHECK (user_id IS NOT NULL OR sid IS NOT NULL),
    billing_address jsonb,
    shipping_address jsonb,
    discount_id uuid REFERENCES public.discounts(id) ON DELETE RESTRICT,
    discount_code text,
    currency VARCHAR(3) NOT NULL DEFAULT 'KES' CHECK (currency IN ('KES', 'USD')),
    subtotal_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (subtotal_amount >= 0),
    discount_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (discount_amount >= 0),
    shipping_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (shipping_amount >= 0),
    deposit_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (deposit_amount >= 0),
    total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (total_amount >= 0),
    status public.order_status DEFAULT 'draft'::public.order_status NOT NULL,
    payment_method public.payment_method DEFAULT 'mpesa'::public.payment_method NOT NULL,
    gateway_transaction_id text UNIQUE,
    payment_metadata jsonb,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- 16. order_items Table
CREATE TABLE IF NOT EXISTS public.order_items (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    offer_id uuid NOT NULL REFERENCES public.offers(id) ON DELETE RESTRICT,
    quantity integer NOT NULL CHECK (quantity > 0),
    unit_price NUMERIC(12, 2) NOT NULL DEFAULT 0.00 CHECK (unit_price >= 0),
    total_price NUMERIC(12, 2) GENERATED ALWAYS AS (unit_price * quantity) STORED,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL,
    CONSTRAINT check_order_items_total_price_non_negative CHECK (total_price >= 0),
    CONSTRAINT uq_order_items_order_offer UNIQUE (order_id, offer_id)
);

-- 17. Indexes Setup
CREATE INDEX IF NOT EXISTS idx_products_embedding_hnsw ON public.products USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS idx_products_name_trgm ON public.products USING gist (name gist_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_categories_parent_id ON public.categories (parent_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_unique_phone ON public.profiles(phone) WHERE phone != '';

CREATE INDEX IF NOT EXISTS idx_reviews_product_status ON public.reviews(product_id, status);
CREATE INDEX IF NOT EXISTS idx_reviews_user_id ON public.reviews(user_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_products_one_primary ON public.product_categories (product_id) WHERE (is_primary = true);
CREATE INDEX IF NOT EXISTS idx_product_variants_product_id ON public.product_variants(product_id);
CREATE INDEX IF NOT EXISTS idx_offers_product_id ON public.offers(product_id);
CREATE INDEX IF NOT EXISTS idx_postal_addresses_user_id ON public.postal_addresses(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_postal_addresses_one_default ON public.postal_addresses (user_id, address_type) WHERE (is_default = true);
CREATE INDEX IF NOT EXISTS idx_offers_active_filter ON public.offers (quantity) WHERE status = 'active';
CREATE INDEX IF NOT EXISTS idx_postal_addresses_default ON public.postal_addresses (user_id) WHERE is_default = true;

CREATE INDEX IF NOT EXISTS idx_attribute_options_attr_id ON public.attribute_options(attribute_id);
CREATE INDEX IF NOT EXISTS idx_pav_product_id ON public.product_attribute_values(product_id);
CREATE INDEX IF NOT EXISTS idx_pav_attribute_id ON public.product_attribute_values(attribute_id);
CREATE INDEX IF NOT EXISTS idx_pav_option_id ON public.product_attribute_values(option_id);

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_one_active_per_user ON public.orders (user_id) WHERE (status = 'draft'::public.order_status);
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_one_active_per_sid ON public.orders (sid) WHERE (status = 'draft'::public.order_status AND sid IS NOT NULL);
CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_order_items_offer_id ON public.order_items(offer_id);
CREATE INDEX IF NOT EXISTS idx_orders_user_status ON public.orders (user_id, status);
CREATE INDEX IF NOT EXISTS idx_orders_sid ON public.orders (sid);
CREATE INDEX IF NOT EXISTS idx_orders_discount_id ON public.orders(discount_id);

-- Add 'inactive' to offer_status enum (idempotent)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_enum e
    JOIN pg_type t ON e.enumtypid = t.oid
    WHERE t.typname = 'offer_status'
      AND e.enumlabel = 'inactive'
  ) THEN
    ALTER TYPE public.offer_status ADD VALUE 'inactive';
  END IF;
END$$;
