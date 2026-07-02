-- ==========================================
-- PHASE 1.1: FOUNDATION & PRODUCT GROUPS
-- ==========================================
-- 1. Extensions
CREATE EXTENSION IF NOT EXISTS vector WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS ltree WITH SCHEMA extensions;

-- 2. Global Enums
DO $$ BEGIN
    CREATE TYPE public.user_role AS ENUM ('customer', 'admin', 'editor', 'support');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- 3. Global Functions
-- PL/pgSQL UUIDv7 Generator (PostgreSQL 13-17 compliant)
CREATE OR REPLACE FUNCTION public.gen_random_uuid_v7()
RETURNS uuid
LANGUAGE plpgsql
VOLATILE
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_bytes bytea;
BEGIN
  v_bytes := overlay(
    uuid_send(gen_random_uuid())
    placing substring(int8send(floor(extract(epoch from clock_timestamp()) * 1000)::bigint) from 3)
    from 1 for 6
  );
  -- Set version bits to 0111 (UUIDv7) using LSB-first index mapping (byte 6 bits 4-7 correspond to offsets 52-55)
  v_bytes := set_bit(v_bytes, 52, 1);
  v_bytes := set_bit(v_bytes, 53, 1);
  v_bytes := set_bit(v_bytes, 54, 1);
  v_bytes := set_bit(v_bytes, 55, 0);
  -- Set RFC 9562 variant bits to 10 using LSB-first index mapping (byte 8 bits 6-7 correspond to offsets 70-71)
  v_bytes := set_bit(v_bytes, 70, 0);
  v_bytes := set_bit(v_bytes, 71, 1);
  RETURN encode(v_bytes, 'hex')::uuid;
END;
$$;

REVOKE EXECUTE ON FUNCTION public.gen_random_uuid_v7() FROM PUBLIC;

-- Reusable timestamp trigger function
CREATE OR REPLACE FUNCTION public.set_current_timestamp_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Admin auth helper
CREATE OR REPLACE FUNCTION public.is_admin() 
RETURNS boolean
LANGUAGE plpgsql STABLE SECURITY DEFINER
SET search_path TO ''
AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
      AND is_active = true
  );
END;
$$;

-- Secure timestamp trigger function
ALTER FUNCTION public.set_current_timestamp_updated_at() SET search_path = '';
REVOKE EXECUTE ON FUNCTION public.set_current_timestamp_updated_at() FROM PUBLIC;

-- Profile privilege protection trigger function
CREATE OR REPLACE FUNCTION public.protect_profiles_privileged_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = '' -- Enforced!
AS $$
BEGIN
  IF (OLD.role IS DISTINCT FROM NEW.role OR OLD.is_active IS DISTINCT FROM NEW.is_active) THEN
    IF NOT public.is_admin() THEN
      RAISE EXCEPTION 'You are not allowed to update privileged profile columns.';
    END if;
  END IF;
  RETURN NEW;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.protect_profiles_privileged_columns() FROM PUBLIC;

-- 4. Base Dependencies (Brands, Categories, Profiles)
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

CREATE TABLE IF NOT EXISTS public.categories (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    name text NOT NULL,
    slug text NOT NULL UNIQUE CHECK (slug <> ''),
    description text NOT NULL DEFAULT '',
    image text NOT NULL DEFAULT '',
    parent_id uuid REFERENCES public.categories(id) ON DELETE CASCADE,
    is_active boolean DEFAULT true NOT NULL,
    sort_order integer DEFAULT 0 NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- 5. Product Groups (Strict Constraints Applied)
CREATE TABLE IF NOT EXISTS public.product_groups (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid_v7(),
    brand_id uuid NOT NULL REFERENCES public.brands(id) ON DELETE RESTRICT,
    name text NOT NULL,
    slug text NOT NULL UNIQUE CHECK (slug <> ''),
    description text NOT NULL DEFAULT '',
    image text NOT NULL DEFAULT '',
    average_rating numeric DEFAULT 0 NOT NULL CHECK (average_rating >= 0 AND average_rating <= 5),
    review_count integer DEFAULT 0 NOT NULL CHECK (review_count >= 0),
    is_active boolean DEFAULT true NOT NULL,
    fts tsvector,
    embedding extensions.vector(1536),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- 6. Attach Update Triggers
DROP TRIGGER IF EXISTS update_profiles_updated_at ON public.profiles;
CREATE OR REPLACE TRIGGER update_profiles_updated_at BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_brands_updated_at ON public.brands;
CREATE OR REPLACE TRIGGER update_brands_updated_at BEFORE UPDATE ON public.brands FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_categories_updated_at ON public.categories;
CREATE OR REPLACE TRIGGER update_categories_updated_at BEFORE UPDATE ON public.categories FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

DROP TRIGGER IF EXISTS update_product_groups_updated_at ON public.product_groups;
CREATE OR REPLACE TRIGGER update_product_groups_updated_at BEFORE UPDATE ON public.product_groups FOR EACH ROW EXECUTE FUNCTION public.set_current_timestamp_updated_at();

-- Attach privilege protection trigger to profiles
DROP TRIGGER IF EXISTS trg_protect_profiles_privileged_columns ON public.profiles;
CREATE OR REPLACE TRIGGER trg_protect_profiles_privileged_columns
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.protect_profiles_privileged_columns();

-- 7. Indexes
CREATE INDEX IF NOT EXISTS idx_product_groups_embedding_hnsw ON public.product_groups USING hnsw (embedding vector_cosine_ops);
CREATE INDEX IF NOT EXISTS idx_product_groups_name_trgm ON public.product_groups USING gist (name gist_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_categories_parent_id ON public.categories (parent_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_profiles_unique_phone ON public.profiles(phone) WHERE phone != '';

-- 8. Row Level Security (RLS)
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_groups ENABLE ROW LEVEL SECURITY;

-- Profiles: Users can read/update their own; Admins do all
DROP POLICY IF EXISTS profiles_owner_read ON public.profiles;
CREATE POLICY profiles_owner_read ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = id);
DROP POLICY IF EXISTS profiles_owner_update ON public.profiles;
CREATE POLICY profiles_owner_update ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
DROP POLICY IF EXISTS profiles_admin_all ON public.profiles;
CREATE POLICY profiles_admin_all ON public.profiles FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Brands & Categories: Public read active; Admins do all
DROP POLICY IF EXISTS brands_public_read ON public.brands;
CREATE POLICY brands_public_read ON public.brands FOR SELECT TO public USING (is_active = true);
DROP POLICY IF EXISTS brands_admin_all ON public.brands;
CREATE POLICY brands_admin_all ON public.brands FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS categories_public_read ON public.categories;
CREATE POLICY categories_public_read ON public.categories FOR SELECT TO public USING (is_active = true);
DROP POLICY IF EXISTS categories_admin_all ON public.categories;
CREATE POLICY categories_admin_all ON public.categories FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Product Groups: Public read active; Admins do all
DROP POLICY IF EXISTS product_groups_public_read ON public.product_groups;
CREATE POLICY product_groups_public_read ON public.product_groups FOR SELECT TO public USING (is_active = true);
DROP POLICY IF EXISTS product_groups_admin_all ON public.product_groups;
CREATE POLICY product_groups_admin_all ON public.product_groups FOR ALL TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 9. Self-test: verify gen_random_uuid_v7() produces RFC 9562 UUIDv7 values
DO $$
DECLARE
    v_uuid uuid := public.gen_random_uuid_v7();
    v_version text;
    v_variant text;
BEGIN
    v_version := substring(v_uuid::text from 15 for 1);
    IF v_version <> '7' THEN
        RAISE EXCEPTION 'gen_random_uuid_v7() produced non-version-7 UUID: %', v_uuid;
    END IF;
    v_variant := substring(v_uuid::text from 20 for 1);
    IF v_variant NOT IN ('8', '9', 'a', 'b') THEN
        RAISE EXCEPTION 'gen_random_uuid_v7() produced UUID with invalid variant: %', v_uuid;
    END IF;
END;
$$;

-- ==========================================
-- PHASE 1.1: REVIEWS TABLE ADDITION
-- ==========================================

CREATE TABLE IF NOT EXISTS public.reviews (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    product_group_id uuid NOT NULL REFERENCES public.product_groups(id) ON DELETE CASCADE,
    person_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    rating integer NOT NULL CONSTRAINT chk_reviews_rating_range CHECK (rating >= 1 AND rating <= 5),
    title text,
    body text,
    status text NOT NULL DEFAULT 'pending' CONSTRAINT chk_reviews_status_values CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);

-- Attach automated updated_at trigger
DROP TRIGGER IF EXISTS update_reviews_updated_at ON public.reviews;
CREATE TRIGGER update_reviews_updated_at 
    BEFORE UPDATE ON public.reviews 
    FOR EACH ROW 
    EXECUTE FUNCTION public.set_current_timestamp_updated_at();

-- Enable RLS
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- 1. Owner/Public Visibility Read
DROP POLICY IF EXISTS reviews_read_policy ON public.reviews;
CREATE POLICY reviews_read_policy ON public.reviews 
    FOR SELECT 
    TO public 
    USING (status = 'approved' OR auth.uid() = person_id);

-- 2. Anti-Spoofing Owner Insert
DROP POLICY IF EXISTS reviews_owner_insert ON public.reviews;
CREATE POLICY reviews_owner_insert ON public.reviews 
    FOR INSERT 
    TO authenticated 
    WITH CHECK (auth.uid() = person_id AND status = 'pending');

-- 3. Admin All Access
DROP POLICY IF EXISTS reviews_admin_all ON public.reviews;
CREATE POLICY reviews_admin_all ON public.reviews 
    FOR ALL 
    TO authenticated 
    USING (public.is_admin()) 
    WITH CHECK (public.is_admin());

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_reviews_group_status ON public.reviews(product_group_id, status);
CREATE INDEX IF NOT EXISTS idx_reviews_person_id ON public.reviews(person_id);