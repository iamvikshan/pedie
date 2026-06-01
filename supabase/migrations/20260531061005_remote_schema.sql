


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE EXTENSION IF NOT EXISTS "pg_cron" WITH SCHEMA "pg_catalog";






CREATE EXTENSION IF NOT EXISTS "pg_net" WITH SCHEMA "extensions";






COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "hypopg" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "index_advisor" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE TYPE "public"."condition_grade" AS ENUM (
    'new',
    'premium',
    'excellent',
    'good',
    'acceptable',
    'for_parts'
);


ALTER TYPE "public"."condition_grade" OWNER TO "postgres";


CREATE TYPE "public"."listing_status" AS ENUM (
    'draft',
    'active',
    'reserved',
    'sold',
    'returned',
    'archived'
);


ALTER TYPE "public"."listing_status" OWNER TO "postgres";


CREATE TYPE "public"."listing_type" AS ENUM (
    'standard',
    'preorder',
    'affiliate',
    'referral'
);


ALTER TYPE "public"."listing_type" OWNER TO "postgres";


CREATE TYPE "public"."order_status" AS ENUM (
    'pending',
    'confirmed',
    'processing',
    'shipped',
    'delivered',
    'cancelled',
    'refunded'
);


ALTER TYPE "public"."order_status" OWNER TO "postgres";


CREATE TYPE "public"."payment_method" AS ENUM (
    'mpesa',
    'paypal'
);


ALTER TYPE "public"."payment_method" OWNER TO "postgres";


CREATE TYPE "public"."promotion_type" AS ENUM (
    'flash_sale',
    'deal',
    'clearance',
    'featured',
    'seasonal'
);


ALTER TYPE "public"."promotion_type" OWNER TO "postgres";


CREATE TYPE "public"."transaction_status" AS ENUM (
    'pending',
    'completed',
    'failed'
);


ALTER TYPE "public"."transaction_status" OWNER TO "postgres";


CREATE TYPE "public"."user_role" AS ENUM (
    'customer',
    'admin',
    'editor',
    'support'
);


ALTER TYPE "public"."user_role" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."compute_listing_pricing_fn"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  -- 1. Compute effective price
  IF NEW.sale_price_kes IS NOT NULL AND NEW.sale_price_kes > 0 THEN
      NEW.effective_price_kes := NEW.sale_price_kes;
      NEW.discount_pct := CASE 
                            WHEN NEW.price_kes > 0 THEN ROUND(((NEW.price_kes - NEW.sale_price_kes)::numeric / NEW.price_kes) * 100)
                            ELSE 0 
                          END;
      NEW.is_sale := TRUE;
  ELSE
      NEW.effective_price_kes := NEW.price_kes;
      NEW.discount_pct := 0;
      NEW.is_sale := FALSE;
  END IF;

  -- 2. Compute Market Savings (Type B)
  IF NEW.local_price_kes IS NOT NULL AND NEW.local_price_kes > NEW.effective_price_kes THEN
      NEW.save_w_pedie_pct := CASE 
                                WHEN NEW.local_price_kes > 0 THEN ROUND(((NEW.local_price_kes - NEW.effective_price_kes)::numeric / NEW.local_price_kes) * 100)
                                ELSE 0 
                              END;
  ELSE
      NEW.save_w_pedie_pct := 0;
  END IF;

  -- 3. Compute Featured Deal (Type A)
  IF NEW.featured_override IS NOT NULL THEN
      NEW.featured_deal := NEW.featured_override;
  ELSIF NEW.discount_pct >= 5 THEN
      NEW.featured_deal := TRUE;
  ELSE
      NEW.featured_deal := FALSE;
  END IF;

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."compute_listing_pricing_fn"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."crawled_utc_date"("ts" timestamp with time zone) RETURNS "date"
    LANGUAGE "sql" IMMUTABLE
    AS $$
  SELECT (ts AT TIME ZONE 'UTC')::date;
$$;


ALTER FUNCTION "public"."crawled_utc_date"("ts" timestamp with time zone) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."enforce_role_immutability"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
BEGIN
  IF NEW.role IS DISTINCT FROM OLD.role
     AND current_setting('role') != 'service_role'
     AND NOT public.is_admin()
  THEN
    RAISE EXCEPTION 'role changes require admin privileges';
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."enforce_role_immutability"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."generate_short_sku"() RETURNS "text"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  chars text[] := '{0,1,2,3,4,5,6,7,8,9,a,b,c,d,e,f,g,h,i,j,k,l,m,n,o,p,q,r,s,t,u,v,w,x,y,z}';
  result text := 'sku-';
  i integer;
BEGIN
  FOR i IN 1..8 LOOP
    result := result || chars[1 + floor(random() * array_length(chars, 1))];
  END LOOP;
  RETURN result;
END;
$$;


ALTER FUNCTION "public"."generate_short_sku"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_category_descendants"("root_id" "uuid") RETURNS SETOF "uuid"
    LANGUAGE "sql" STABLE
    AS $$
  WITH RECURSIVE cat_tree AS (
    SELECT id FROM categories WHERE id = root_id
    UNION ALL
    SELECT c.id FROM categories c JOIN cat_tree t ON c.parent_id = t.id
  )
  SELECT id FROM cat_tree;
$$;


ALTER FUNCTION "public"."get_category_descendants"("root_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."get_filtered_listings_json"("p_category_slug" "text" DEFAULT NULL::"text", "p_filter_categories" "text"[] DEFAULT NULL::"text"[], "p_filter_brands" "text"[] DEFAULT NULL::"text"[], "p_filter_conditions" "text"[] DEFAULT NULL::"text"[], "p_filter_storages" "text"[] DEFAULT NULL::"text"[], "p_filter_colors" "text"[] DEFAULT NULL::"text"[], "p_price_min" numeric DEFAULT NULL::numeric, "p_price_max" numeric DEFAULT NULL::numeric, "p_sort" "text" DEFAULT 'default'::"text", "p_limit" integer DEFAULT 12, "p_offset" integer DEFAULT 0) RETURNS "jsonb"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  v_total_count bigint;
  v_listings_json jsonb;
BEGIN
  -- Input validation
  p_limit := coalesce(p_limit, 12);
  p_limit := LEAST(GREATEST(p_limit, 1), 100);
  p_offset := coalesce(p_offset, 0);
  p_offset := GREATEST(p_offset, 0);
  p_sort := coalesce(p_sort, 'default');
  IF p_sort NOT IN ('default', 'newest', 'price-asc', 'price-desc') THEN
    p_sort := 'default';
  END IF;

  WITH RECURSIVE 
  target_categories AS (
    SELECT id FROM categories WHERE slug = p_category_slug AND is_active = true
    UNION ALL
    SELECT c.id FROM categories c
    JOIN target_categories tc ON c.parent_id = tc.id
    WHERE c.is_active = true
  ),
  filter_categories AS (
    SELECT id FROM categories WHERE slug = ANY(p_filter_categories) AND is_active = true
    UNION ALL
    SELECT c.id FROM categories c
    JOIN filter_categories fc ON c.parent_id = fc.id
    WHERE c.is_active = true
  ),
  filtered_listings AS (
    SELECT 
      l.*,
      p.name AS p_name,
      p.slug AS p_slug,
      p.brand_id AS p_brand_id,
      p.description AS p_description,
      p.image AS p_image,
      p.specs AS p_specs,
      p.average_rating AS p_average_rating,
      p.review_count AS p_review_count,
      p.is_active AS p_is_active,
      b.name AS b_name,
      b.slug AS b_slug,
      b.logo AS b_logo,
      b.website AS b_website,
      b.is_active AS b_is_active,
      b.sort_order AS b_sort_order
    FROM listings l
    JOIN products p ON l.product_id = p.id
    JOIN brands b ON p.brand_id = b.id
    WHERE l.status = 'active'
      AND p.is_active = true
      AND b.is_active = true
      -- Category filter
      AND (
        p_category_slug IS NULL 
        OR p.id IN (SELECT product_id FROM product_categories WHERE category_id IN (SELECT id FROM target_categories))
      )
      -- Subcategory filter
      AND (
        p_filter_categories IS NULL 
        OR cardinality(p_filter_categories) = 0
        OR p.id IN (SELECT product_id FROM product_categories WHERE category_id IN (SELECT id FROM filter_categories))
      )
      -- Brand filter
      AND (
        p_filter_brands IS NULL
        OR cardinality(p_filter_brands) = 0
        OR b.slug = ANY(p_filter_brands)
      )
      -- Other filters
      AND (
        p_filter_conditions IS NULL
        OR cardinality(p_filter_conditions) = 0
        OR l.condition::text = ANY(p_filter_conditions)
      )
      AND (
        p_filter_storages IS NULL
        OR cardinality(p_filter_storages) = 0
        OR l.storage = ANY(p_filter_storages)
      )
      AND (
        p_filter_colors IS NULL
        OR cardinality(p_filter_colors) = 0
        OR l.color_family = ANY(p_filter_colors)
      )
      AND (p_price_min IS NULL OR l.effective_price_kes >= p_price_min)
      AND (p_price_max IS NULL OR l.effective_price_kes <= p_price_max)
  ),
  counted AS (
    SELECT count(*) AS total_count FROM filtered_listings
  ),
  paginated AS (
    SELECT * FROM filtered_listings
    ORDER BY
      CASE WHEN p_sort = 'newest' THEN created_at END DESC,
      CASE WHEN p_sort = 'price-asc' THEN effective_price_kes END ASC,
      CASE WHEN p_sort = 'price-desc' THEN effective_price_kes END DESC,
      id DESC
    LIMIT p_limit
    OFFSET p_offset
  )
  SELECT 
    (SELECT total_count FROM counted),
    coalesce(jsonb_agg(
      jsonb_build_object(
        'id', pg.id,
        'sku', pg.sku,
        'product_id', pg.product_id,
        'condition', pg.condition,
        'color', pg.color,
        'color_family', pg.color_family,
        'storage', pg.storage,
        'ram', pg.ram,
        'battery_health', pg.battery_health,
        'cost_kes', pg.cost_kes,
        'local_price_kes', pg.local_price_kes,
        'price_kes', pg.price_kes,
        'sale_price_kes', pg.sale_price_kes,
        'effective_price_kes', pg.effective_price_kes,
        'discount_pct', pg.discount_pct,
        'save_w_pedie_pct', pg.save_w_pedie_pct,
        'is_sale', pg.is_sale,
        'featured_deal', pg.featured_deal,
        'images', pg.images,
        'quantity', pg.quantity,
        'listing_type', pg.listing_type,
        'status', pg.status,
        'notes', pg.notes,
        'includes', pg.includes,
        'source', pg.source,
        'source_url', pg.source_url,
        'created_at', pg.created_at,
        'updated_at', pg.updated_at,
        'product', jsonb_build_object(
          'id', pg.product_id,
          'name', pg.p_name,
          'slug', pg.p_slug,
          'brand_id', pg.p_brand_id,
          'description', pg.p_description,
          'image', pg.p_image,
          'specs', pg.p_specs,
          'average_rating', pg.p_average_rating,
          'review_count', pg.p_review_count,
          'is_active', pg.p_is_active,
          'brand', jsonb_build_object(
            'id', pg.p_brand_id,
            'name', pg.b_name,
            'slug', pg.b_slug,
            'logo', pg.b_logo,
            'website', pg.b_website,
            'is_active', pg.b_is_active,
            'sort_order', pg.b_sort_order
          )
        )
      )
    ), '[]'::jsonb)
  INTO v_total_count, v_listings_json
  FROM paginated pg;

  RETURN jsonb_build_object(
    'listings', v_listings_json,
    'total', coalesce(v_total_count, 0)
  );
END;
$$;


ALTER FUNCTION "public"."get_filtered_listings_json"("p_category_slug" "text", "p_filter_categories" "text"[], "p_filter_brands" "text"[], "p_filter_conditions" "text"[], "p_filter_storages" "text"[], "p_filter_colors" "text"[], "p_price_min" numeric, "p_price_max" numeric, "p_sort" "text", "p_limit" integer, "p_offset" integer) OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
DECLARE
  raw_first text;
  raw_last text;
  raw_full text;
BEGIN
  raw_full := COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name', '');
  
  raw_first := COALESCE(
    NEW.raw_user_meta_data ->> 'first_name', 
    NEW.raw_user_meta_data ->> 'given_name', 
    split_part(raw_full, ' ', 1)
  );
  
  raw_last := COALESCE(
    NEW.raw_user_meta_data ->> 'last_name', 
    NEW.raw_user_meta_data ->> 'family_name', 
    substring(raw_full from position(' ' in raw_full) + 1)
  );

  IF raw_last = raw_full OR raw_last = '' THEN raw_last := NULL; END IF;
  IF raw_first = '' THEN raw_first := NULL; END IF;

  INSERT INTO public.profiles (id, first_name, last_name, avatar_url, role)
  VALUES (
    NEW.id,
    raw_first,
    raw_last,
    COALESCE(NEW.raw_user_meta_data ->> 'avatar_url', NEW.raw_user_meta_data ->> 'picture'),
    'customer'
  );
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."is_admin"() RETURNS boolean
    LANGUAGE "plpgsql" STABLE SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
BEGIN
  RETURN EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid()
      AND role = 'admin'
  );
END;
$$;


ALTER FUNCTION "public"."is_admin"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."resolve_listing_color_fn"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  extracted_name text;
  extracted_hex text;
  found_hex text;
BEGIN
  IF NEW.color IS NOT NULL THEN
    
    -- 1. THE ONE-OFF OVERRIDE (e.g., "Blue :: #cedce9")
    IF NEW.color LIKE '%::%' THEN
      extracted_name := trim(split_part(NEW.color, '::', 1));
      extracted_hex := trim(split_part(NEW.color, '::', 2));
      
      -- Apply to listing, but DO NOT save to the global dictionary
      NEW.color := extracted_name;
      NEW.color_hex := extracted_hex;

    -- 2. TEACHING MODE (e.g., "Space Black : #403e3d")
    ELSIF NEW.color LIKE '%:%' THEN
      extracted_name := trim(split_part(NEW.color, ':', 1));
      extracted_hex := trim(split_part(NEW.color, ':', 2));
      
      INSERT INTO color_dictionary (name_key, hex_code)
      VALUES (lower(extracted_name), extracted_hex)
      ON CONFLICT (name_key) DO UPDATE SET hex_code = EXCLUDED.hex_code;
      
      NEW.color := extracted_name;
      NEW.color_hex := extracted_hex;
      
    -- 3. CRUISING MODE (e.g., "Space Black")
    ELSE
      extracted_name := trim(NEW.color);
      NEW.color := extracted_name; 
      
      SELECT hex_code INTO found_hex 
      FROM color_dictionary 
      WHERE name_key = lower(extracted_name);
      
      IF FOUND THEN
        NEW.color_hex := found_hex;
      ELSE
        NEW.color_hex := NULL; 
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."resolve_listing_color_fn"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."sync_profile_role_to_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    SET "search_path" TO ''
    AS $$
BEGIN
  UPDATE public.profiles
  SET role = NEW.role
  WHERE id = NEW.id;

  UPDATE auth.users
  SET raw_app_meta_data = 
    coalesce(raw_app_meta_data, '{}'::jsonb) || jsonb_build_object('role', NEW.role)
  WHERE id = NEW.id;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."sync_profile_role_to_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_category_active_cascade_fn"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.is_active IS DISTINCT FROM NEW.is_active OR OLD.parent_id IS DISTINCT FROM NEW.parent_id THEN
      IF OLD.parent_id IS NOT NULL THEN
        PERFORM update_category_active_status(OLD.parent_id);
      END IF;
      IF NEW.parent_id IS NOT NULL THEN
        PERFORM update_category_active_status(NEW.parent_id);
      END IF;
    END IF;
  ELSIF TG_OP = 'INSERT' THEN
    IF NEW.parent_id IS NOT NULL THEN
      PERFORM update_category_active_status(NEW.parent_id);
    END IF;
  ELSIF TG_OP = 'DELETE' THEN
    IF OLD.parent_id IS NOT NULL THEN
      PERFORM update_category_active_status(OLD.parent_id);
    END IF;
  END IF;
  RETURN NULL;
END;
$$;


ALTER FUNCTION "public"."trg_category_active_cascade_fn"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_generate_sku_fn"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF NEW.sku IS NULL OR NEW.sku = '' THEN
    NEW.sku := generate_short_sku();
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trg_generate_sku_fn"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_listings_active_change_fn"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.product_id IS DISTINCT FROM NEW.product_id OR OLD.status IS DISTINCT FROM NEW.status OR OLD.quantity IS DISTINCT FROM NEW.quantity THEN
      PERFORM update_product_active_status(OLD.product_id);
      IF OLD.product_id IS DISTINCT FROM NEW.product_id THEN
        PERFORM update_product_active_status(NEW.product_id);
      END IF;
    END IF;
  ELSIF TG_OP = 'INSERT' THEN
    PERFORM update_product_active_status(NEW.product_id);
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM update_product_active_status(OLD.product_id);
  END IF;
  RETURN NULL;
END;
$$;


ALTER FUNCTION "public"."trg_listings_active_change_fn"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_product_categories_active_change_fn"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.category_id IS DISTINCT FROM NEW.category_id OR OLD.product_id IS DISTINCT FROM NEW.product_id THEN
      PERFORM update_category_active_status(OLD.category_id);
      IF OLD.category_id IS DISTINCT FROM NEW.category_id THEN
        PERFORM update_category_active_status(NEW.category_id);
      END IF;
    END IF;
  ELSIF TG_OP = 'INSERT' THEN
    PERFORM update_category_active_status(NEW.category_id);
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM update_category_active_status(OLD.category_id);
  END IF;
  RETURN NULL;
END;
$$;


ALTER FUNCTION "public"."trg_product_categories_active_change_fn"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_products_active_change_fn"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  cat_record RECORD;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF OLD.brand_id IS DISTINCT FROM NEW.brand_id OR OLD.is_active IS DISTINCT FROM NEW.is_active THEN
      PERFORM update_brand_active_status(OLD.brand_id);
      IF OLD.brand_id IS DISTINCT FROM NEW.brand_id THEN
        PERFORM update_brand_active_status(NEW.brand_id);
      END IF;
    END IF;
    IF OLD.is_active IS DISTINCT FROM NEW.is_active THEN
      FOR cat_record IN (SELECT category_id FROM product_categories WHERE product_id = NEW.id) LOOP
        PERFORM update_category_active_status(cat_record.category_id);
      END LOOP;
    END IF;
  ELSIF TG_OP = 'INSERT' THEN
    PERFORM update_brand_active_status(NEW.brand_id);
    FOR cat_record IN (SELECT category_id FROM product_categories WHERE product_id = NEW.id) LOOP
      PERFORM update_category_active_status(cat_record.category_id);
    END LOOP;
  ELSIF TG_OP = 'DELETE' THEN
    PERFORM update_brand_active_status(OLD.brand_id);
    FOR cat_record IN (SELECT category_id FROM product_categories WHERE product_id = OLD.id) LOOP
      PERFORM update_category_active_status(cat_record.category_id);
    END LOOP;
  END IF;
  RETURN NULL;
END;
$$;


ALTER FUNCTION "public"."trg_products_active_change_fn"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_brand_active_status"("b_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  v_is_active BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM products 
    WHERE brand_id = b_id AND is_active = TRUE
  ) INTO v_is_active;

  UPDATE brands 
  SET is_active = v_is_active 
  WHERE id = b_id AND is_active IS DISTINCT FROM v_is_active;
END;
$$;


ALTER FUNCTION "public"."update_brand_active_status"("b_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_brand_fts_cascade"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  UPDATE products SET updated_at = now()
  WHERE brand_id = NEW.id;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_brand_fts_cascade"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_category_active_status"("cat_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  v_is_active BOOLEAN;
  v_parent_id UUID;
BEGIN
  -- A category is active if it has directly mapped active products OR active subcategories
  SELECT EXISTS (
    SELECT 1 FROM product_categories pc
    JOIN products p ON pc.product_id = p.id
    WHERE pc.category_id = cat_id AND p.is_active = TRUE
  ) OR EXISTS (
    SELECT 1 FROM categories
    WHERE parent_id = cat_id AND is_active = TRUE
  ) INTO v_is_active;

  SELECT parent_id INTO v_parent_id FROM categories WHERE id = cat_id;

  UPDATE categories
  SET is_active = v_is_active
  WHERE id = cat_id AND is_active IS DISTINCT FROM v_is_active;
END;
$$;


ALTER FUNCTION "public"."update_category_active_status"("cat_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_product_active_status"("p_id" "uuid") RETURNS "void"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  v_is_active BOOLEAN;
BEGIN
  SELECT EXISTS (
    SELECT 1 FROM listings 
    WHERE product_id = p_id AND status = 'active' AND quantity > 0
  ) INTO v_is_active;

  UPDATE products 
  SET is_active = v_is_active 
  WHERE id = p_id AND is_active IS DISTINCT FROM v_is_active;
END;
$$;


ALTER FUNCTION "public"."update_product_active_status"("p_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_product_fts"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  v_brand_name text;
BEGIN
  SELECT name INTO v_brand_name FROM brands WHERE id = NEW.brand_id;

  NEW.fts := to_tsvector('english',
    coalesce(v_brand_name, '') || ' ' ||
    coalesce(NEW.name, '') || ' ' ||
    coalesce(NEW.description, '')
  );

  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_product_fts"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_product_review_stats"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  target_product_id uuid;
BEGIN
  IF TG_OP = 'DELETE' THEN
    target_product_id := OLD.product_id;
  ELSE
    target_product_id := NEW.product_id;
  END IF;

  UPDATE products
  SET 
    average_rating = COALESCE((SELECT AVG(rating)::numeric(3,2) FROM reviews WHERE product_id = target_product_id), 0),
    review_count = (SELECT COUNT(*) FROM reviews WHERE product_id = target_product_id)
  WHERE id = target_product_id;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_product_review_stats"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_updated_at"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_updated_at"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."admin_log" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "triggered_by" "text" DEFAULT 'system'::"text" NOT NULL,
    "status" "text" DEFAULT 'completed'::"text" NOT NULL,
    "action" "text" NOT NULL,
    "entity_type" "text" NOT NULL,
    "entity_id" "text",
    "details" "jsonb",
    "errors" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."admin_log" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."brands" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "logo" "text",
    "website" "text",
    "is_active" boolean DEFAULT true NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."brands" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."categories" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "description" "text",
    "image" "text",
    "parent_id" "uuid",
    "is_active" boolean DEFAULT true NOT NULL,
    "sort_order" integer DEFAULT 0 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."categories" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."color_dictionary" (
    "name_key" "text" NOT NULL,
    "hex_code" "text" NOT NULL
);


ALTER TABLE "public"."color_dictionary" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."delivery_zones" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "fee_kes" numeric NOT NULL,
    "estimated_days" "text",
    "is_active" boolean DEFAULT true NOT NULL
);


ALTER TABLE "public"."delivery_zones" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."import_metadata" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "listing_sku" "text",
    "product_id" "uuid",
    "source" "text" NOT NULL,
    "source_id" "text",
    "raw_data" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."import_metadata" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."listings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "sku" "text" NOT NULL,
    "product_id" "uuid" NOT NULL,
    "condition" "public"."condition_grade" DEFAULT 'good'::"public"."condition_grade" NOT NULL,
    "color" "text",
    "color_family" "text",
    "storage" "text",
    "ram" "text",
    "battery_health" integer,
    "cost_kes" numeric,
    "local_price_kes" numeric,
    "price_kes" numeric NOT NULL,
    "sale_price_kes" numeric,
    "images" "text"[] DEFAULT '{}'::"text"[],
    "quantity" integer DEFAULT 1 NOT NULL,
    "listing_type" "public"."listing_type" DEFAULT 'standard'::"public"."listing_type" NOT NULL,
    "status" "public"."listing_status" DEFAULT 'draft'::"public"."listing_status" NOT NULL,
    "admin_notes" "text",
    "notes" "text"[] DEFAULT '{}'::"text"[],
    "includes" "text"[] DEFAULT '{}'::"text"[],
    "source" "text",
    "source_url" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "effective_price_kes" numeric NOT NULL,
    "discount_pct" integer DEFAULT 0 NOT NULL,
    "save_w_pedie_pct" integer DEFAULT 0 NOT NULL,
    "is_sale" boolean DEFAULT false NOT NULL,
    "featured_deal" boolean DEFAULT false NOT NULL,
    "featured_override" boolean,
    "color_hex" "text",
    CONSTRAINT "listings_battery_health_check" CHECK ((("battery_health" >= 0) AND ("battery_health" <= 100)))
);


ALTER TABLE "public"."listings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."newsletter_subscribers" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "email" "text" NOT NULL,
    "status" "text" DEFAULT 'subscribed'::"text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "newsletter_subscribers_status_check" CHECK (("status" = ANY (ARRAY['subscribed'::"text", 'unsubscribed'::"text"])))
);


ALTER TABLE "public"."newsletter_subscribers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."order_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "order_id" "uuid" NOT NULL,
    "listing_sku" "text",
    "product_name" "text" NOT NULL,
    "variant_summary" "text",
    "quantity" integer DEFAULT 1 NOT NULL,
    "unit_price_kes" numeric NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "deposit_kes" numeric DEFAULT 0 NOT NULL
);


ALTER TABLE "public"."order_items" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."orders" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "status" "public"."order_status" DEFAULT 'pending'::"public"."order_status" NOT NULL,
    "payment_method" "public"."payment_method",
    "shipping_zone_id" "uuid",
    "subtotal_kes" numeric NOT NULL,
    "shipping_fee_kes" numeric DEFAULT 0,
    "total_kes" numeric NOT NULL,
    "deposit_amount_kes" numeric DEFAULT 0,
    "balance_due_kes" numeric DEFAULT 0,
    "shipping_address" "jsonb" NOT NULL,
    "tracking_info" "jsonb",
    "notes" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."orders" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."product_categories" (
    "product_id" "uuid" NOT NULL,
    "category_id" "uuid" NOT NULL,
    "is_primary" boolean DEFAULT false NOT NULL
);


ALTER TABLE "public"."product_categories" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."products" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "brand_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "slug" "text" NOT NULL,
    "description" "text",
    "specs" "jsonb" DEFAULT '{}'::"jsonb",
    "is_active" boolean DEFAULT true NOT NULL,
    "fts" "tsvector",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "image" "text",
    "average_rating" numeric(3,2) DEFAULT 0,
    "review_count" integer DEFAULT 0
);


ALTER TABLE "public"."products" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."profiles" (
    "id" "uuid" NOT NULL,
    "avatar_url" "text",
    "phone" "text",
    "address" "jsonb",
    "role" "public"."user_role" DEFAULT 'customer'::"public"."user_role" NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "last_login_at" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    "first_name" "text",
    "last_name" "text",
    CONSTRAINT "profiles_phone_check" CHECK (("phone" ~ '^\+[1-9]\d{1,14}$'::"text"))
);


ALTER TABLE "public"."profiles" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."promotions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "name" "text" NOT NULL,
    "listing_sku" "text",
    "discount_amount_kes" numeric,
    "starts_at" timestamp with time zone NOT NULL,
    "ends_at" timestamp with time zone NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    CONSTRAINT "promotions_discount_amount_kes_check" CHECK (("discount_amount_kes" >= (0)::numeric))
);


ALTER TABLE "public"."promotions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."reviews" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "product_id" "uuid" NOT NULL,
    "user_id" "uuid" NOT NULL,
    "rating" integer NOT NULL,
    "title" "text",
    "body" "text",
    "verified_purchase" boolean DEFAULT false,
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"(),
    CONSTRAINT "reviews_rating_check" CHECK ((("rating" >= 1) AND ("rating" <= 5)))
);


ALTER TABLE "public"."reviews" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."transactions" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "order_id" "uuid" NOT NULL,
    "payment_method" "public"."payment_method" NOT NULL,
    "amount_kes" numeric NOT NULL,
    "status" "public"."transaction_status" DEFAULT 'pending'::"public"."transaction_status" NOT NULL,
    "checkout_request_id" "text",
    "merchant_request_id" "text",
    "receipt_number" "text",
    "gateway_response" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."transactions" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."wishlist" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "product_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."wishlist" OWNER TO "postgres";


ALTER TABLE ONLY "public"."admin_log"
    ADD CONSTRAINT "admin_log_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."brands"
    ADD CONSTRAINT "brands_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."brands"
    ADD CONSTRAINT "brands_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."categories"
    ADD CONSTRAINT "categories_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."categories"
    ADD CONSTRAINT "categories_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."color_dictionary"
    ADD CONSTRAINT "color_dictionary_pkey" PRIMARY KEY ("name_key");



ALTER TABLE ONLY "public"."delivery_zones"
    ADD CONSTRAINT "delivery_zones_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."import_metadata"
    ADD CONSTRAINT "import_metadata_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."listings"
    ADD CONSTRAINT "listings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."listings"
    ADD CONSTRAINT "listings_sku_key" UNIQUE ("sku");



ALTER TABLE ONLY "public"."newsletter_subscribers"
    ADD CONSTRAINT "newsletter_subscribers_email_key" UNIQUE ("email");



ALTER TABLE ONLY "public"."newsletter_subscribers"
    ADD CONSTRAINT "newsletter_subscribers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "order_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."product_categories"
    ADD CONSTRAINT "product_categories_pkey" PRIMARY KEY ("product_id", "category_id");



ALTER TABLE ONLY "public"."products"
    ADD CONSTRAINT "products_brand_id_name_key" UNIQUE ("brand_id", "name");



ALTER TABLE ONLY "public"."products"
    ADD CONSTRAINT "products_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."products"
    ADD CONSTRAINT "products_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."promotions"
    ADD CONSTRAINT "promotions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."reviews"
    ADD CONSTRAINT "reviews_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."transactions"
    ADD CONSTRAINT "transactions_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."wishlist"
    ADD CONSTRAINT "wishlist_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."wishlist"
    ADD CONSTRAINT "wishlist_user_id_product_id_key" UNIQUE ("user_id", "product_id");



CREATE INDEX "idx_categories_parent" ON "public"."categories" USING "btree" ("parent_id");



CREATE INDEX "idx_listings_effective_price" ON "public"."listings" USING "btree" ("effective_price_kes");



CREATE INDEX "idx_listings_filters" ON "public"."listings" USING "btree" ("color_family", "storage", "condition");



CREATE INDEX "idx_listings_product_id" ON "public"."listings" USING "btree" ("product_id");



CREATE INDEX "idx_listings_status" ON "public"."listings" USING "btree" ("status") WHERE ("status" = 'active'::"public"."listing_status");



CREATE INDEX "idx_product_categories_category" ON "public"."product_categories" USING "btree" ("category_id");



CREATE UNIQUE INDEX "idx_product_categories_one_primary" ON "public"."product_categories" USING "btree" ("product_id") WHERE ("is_primary" = true);



CREATE INDEX "idx_products_fts" ON "public"."products" USING "gin" ("fts");



CREATE OR REPLACE TRIGGER "check_role_immutability" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."enforce_role_immutability"();



CREATE OR REPLACE TRIGGER "resolve_listing_color_trigger" BEFORE INSERT OR UPDATE OF "color" ON "public"."listings" FOR EACH ROW EXECUTE FUNCTION "public"."resolve_listing_color_fn"();



CREATE OR REPLACE TRIGGER "set_brands_updated_at" BEFORE UPDATE ON "public"."brands" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "set_categories_updated_at" BEFORE UPDATE ON "public"."categories" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "set_listings_updated_at" BEFORE UPDATE ON "public"."listings" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "set_orders_updated_at" BEFORE UPDATE ON "public"."orders" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "set_products_updated_at" BEFORE UPDATE ON "public"."products" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "set_profiles_updated_at" BEFORE UPDATE ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "set_reviews_updated_at" BEFORE UPDATE ON "public"."reviews" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "set_transactions_updated_at" BEFORE UPDATE ON "public"."transactions" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at"();



CREATE OR REPLACE TRIGGER "trg_brand_fts_refresh" AFTER UPDATE OF "name" ON "public"."brands" FOR EACH ROW EXECUTE FUNCTION "public"."update_brand_fts_cascade"();



CREATE OR REPLACE TRIGGER "trg_categories_active_change" AFTER INSERT OR DELETE OR UPDATE ON "public"."categories" FOR EACH ROW EXECUTE FUNCTION "public"."trg_category_active_cascade_fn"();



CREATE OR REPLACE TRIGGER "trg_compute_listing_pricing" BEFORE INSERT OR UPDATE ON "public"."listings" FOR EACH ROW EXECUTE FUNCTION "public"."compute_listing_pricing_fn"();



CREATE OR REPLACE TRIGGER "trg_generate_sku" BEFORE INSERT ON "public"."listings" FOR EACH ROW EXECUTE FUNCTION "public"."trg_generate_sku_fn"();



CREATE OR REPLACE TRIGGER "trg_listings_active_change" AFTER INSERT OR DELETE OR UPDATE ON "public"."listings" FOR EACH ROW EXECUTE FUNCTION "public"."trg_listings_active_change_fn"();



CREATE OR REPLACE TRIGGER "trg_product_categories_active_change" AFTER INSERT OR DELETE OR UPDATE ON "public"."product_categories" FOR EACH ROW EXECUTE FUNCTION "public"."trg_product_categories_active_change_fn"();



CREATE OR REPLACE TRIGGER "trg_product_fts" BEFORE INSERT OR UPDATE ON "public"."products" FOR EACH ROW EXECUTE FUNCTION "public"."update_product_fts"();



CREATE OR REPLACE TRIGGER "trg_products_active_change" AFTER INSERT OR DELETE OR UPDATE ON "public"."products" FOR EACH ROW EXECUTE FUNCTION "public"."trg_products_active_change_fn"();



CREATE OR REPLACE TRIGGER "trg_sync_profile_role" AFTER INSERT OR UPDATE OF "role" ON "public"."profiles" FOR EACH ROW EXECUTE FUNCTION "public"."sync_profile_role_to_user"();



CREATE OR REPLACE TRIGGER "trg_update_review_stats" AFTER INSERT OR DELETE OR UPDATE ON "public"."reviews" FOR EACH ROW EXECUTE FUNCTION "public"."update_product_review_stats"();



ALTER TABLE ONLY "public"."categories"
    ADD CONSTRAINT "categories_parent_id_fkey" FOREIGN KEY ("parent_id") REFERENCES "public"."categories"("id");



ALTER TABLE ONLY "public"."import_metadata"
    ADD CONSTRAINT "import_metadata_listing_sku_fkey" FOREIGN KEY ("listing_sku") REFERENCES "public"."listings"("sku") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."import_metadata"
    ADD CONSTRAINT "import_metadata_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."listings"
    ADD CONSTRAINT "listings_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id");



ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "order_items_listing_sku_fkey" FOREIGN KEY ("listing_sku") REFERENCES "public"."listings"("sku") ON DELETE SET NULL;



ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_shipping_zone_id_fkey" FOREIGN KEY ("shipping_zone_id") REFERENCES "public"."delivery_zones"("id");



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."product_categories"
    ADD CONSTRAINT "product_categories_category_id_fkey" FOREIGN KEY ("category_id") REFERENCES "public"."categories"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."product_categories"
    ADD CONSTRAINT "product_categories_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."products"
    ADD CONSTRAINT "products_brand_id_fkey" FOREIGN KEY ("brand_id") REFERENCES "public"."brands"("id");



ALTER TABLE ONLY "public"."profiles"
    ADD CONSTRAINT "profiles_id_fkey" FOREIGN KEY ("id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."promotions"
    ADD CONSTRAINT "promotions_listing_sku_fkey" FOREIGN KEY ("listing_sku") REFERENCES "public"."listings"("sku") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."reviews"
    ADD CONSTRAINT "reviews_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id");



ALTER TABLE ONLY "public"."reviews"
    ADD CONSTRAINT "reviews_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "public"."profiles"("id");



ALTER TABLE ONLY "public"."transactions"
    ADD CONSTRAINT "transactions_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id");



ALTER TABLE ONLY "public"."wishlist"
    ADD CONSTRAINT "wishlist_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."wishlist"
    ADD CONSTRAINT "wishlist_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



CREATE POLICY "Enable insert for anonymous users" ON "public"."newsletter_subscribers" FOR INSERT TO "authenticated", "anon" WITH CHECK (true);



ALTER TABLE "public"."admin_log" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."brands" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "brands_admin_all" ON "public"."brands" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());



CREATE POLICY "brands_public_read" ON "public"."brands" FOR SELECT USING (true);



ALTER TABLE "public"."categories" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "categories_admin_all" ON "public"."categories" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());



CREATE POLICY "categories_public_read" ON "public"."categories" FOR SELECT USING (true);



ALTER TABLE "public"."color_dictionary" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."delivery_zones" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."import_metadata" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."listings" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "listings_admin_all" ON "public"."listings" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());



CREATE POLICY "listings_public_read" ON "public"."listings" FOR SELECT USING (("status" = 'active'::"public"."listing_status"));



ALTER TABLE "public"."newsletter_subscribers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."order_items" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "order_items_owner_read" ON "public"."order_items" FOR SELECT USING ((EXISTS ( SELECT 1 FROM "public"."orders" WHERE (("orders"."id" = "order_items"."order_id") AND ("orders"."user_id" = "auth"."uid"())))));
CREATE POLICY "order_items_admin_all" ON "public"."order_items" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());


ALTER TABLE "public"."orders" ENABLE ROW LEVEL SECURITY;

CREATE POLICY "orders_owner_read" ON "public"."orders" FOR SELECT USING (("auth"."uid"() = "user_id"));
CREATE POLICY "orders_owner_insert" ON "public"."orders" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));
CREATE POLICY "orders_admin_all" ON "public"."orders" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());


ALTER TABLE "public"."product_categories" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "product_categories_admin_all" ON "public"."product_categories" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());



CREATE POLICY "product_categories_public_read" ON "public"."product_categories" FOR SELECT USING (true);



ALTER TABLE "public"."products" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "products_admin_all" ON "public"."products" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());



CREATE POLICY "products_public_read" ON "public"."products" FOR SELECT USING (("is_active" = true));



ALTER TABLE "public"."profiles" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "profiles_admin_all" ON "public"."profiles" USING ("public"."is_admin"()) WITH CHECK ("public"."is_admin"());



CREATE POLICY "profiles_owner_read" ON "public"."profiles" FOR SELECT USING (("auth"."uid"() = "id"));



CREATE POLICY "profiles_owner_update" ON "public"."profiles" FOR UPDATE USING (("auth"."uid"() = "id")) WITH CHECK (("auth"."uid"() = "id"));



ALTER TABLE "public"."promotions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."reviews" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "reviews_owner_delete" ON "public"."reviews" FOR DELETE USING (("auth"."uid"() = "user_id"));



CREATE POLICY "reviews_owner_insert" ON "public"."reviews" FOR INSERT WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "reviews_owner_update" ON "public"."reviews" FOR UPDATE USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));



CREATE POLICY "reviews_public_read" ON "public"."reviews" FOR SELECT USING (true);



ALTER TABLE "public"."transactions" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."wishlist" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "wishlist_owner_all" ON "public"."wishlist" USING (("auth"."uid"() = "user_id")) WITH CHECK (("auth"."uid"() = "user_id"));





ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";








GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";















































































































































































































GRANT ALL ON FUNCTION "public"."compute_listing_pricing_fn"() TO "anon";
GRANT ALL ON FUNCTION "public"."compute_listing_pricing_fn"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."compute_listing_pricing_fn"() TO "service_role";



GRANT ALL ON FUNCTION "public"."crawled_utc_date"("ts" timestamp with time zone) TO "anon";
GRANT ALL ON FUNCTION "public"."crawled_utc_date"("ts" timestamp with time zone) TO "authenticated";
GRANT ALL ON FUNCTION "public"."crawled_utc_date"("ts" timestamp with time zone) TO "service_role";



GRANT ALL ON FUNCTION "public"."enforce_role_immutability"() TO "anon";
GRANT ALL ON FUNCTION "public"."enforce_role_immutability"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."enforce_role_immutability"() TO "service_role";



GRANT ALL ON FUNCTION "public"."generate_short_sku"() TO "anon";
GRANT ALL ON FUNCTION "public"."generate_short_sku"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."generate_short_sku"() TO "service_role";



GRANT ALL ON FUNCTION "public"."get_category_descendants"("root_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."get_category_descendants"("root_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_category_descendants"("root_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."get_filtered_listings_json"("p_category_slug" "text", "p_filter_categories" "text"[], "p_filter_brands" "text"[], "p_filter_conditions" "text"[], "p_filter_storages" "text"[], "p_filter_colors" "text"[], "p_price_min" numeric, "p_price_max" numeric, "p_sort" "text", "p_limit" integer, "p_offset" integer) TO "anon";
GRANT ALL ON FUNCTION "public"."get_filtered_listings_json"("p_category_slug" "text", "p_filter_categories" "text"[], "p_filter_brands" "text"[], "p_filter_conditions" "text"[], "p_filter_storages" "text"[], "p_filter_colors" "text"[], "p_price_min" numeric, "p_price_max" numeric, "p_sort" "text", "p_limit" integer, "p_offset" integer) TO "authenticated";
GRANT ALL ON FUNCTION "public"."get_filtered_listings_json"("p_category_slug" "text", "p_filter_categories" "text"[], "p_filter_brands" "text"[], "p_filter_conditions" "text"[], "p_filter_storages" "text"[], "p_filter_colors" "text"[], "p_price_min" numeric, "p_price_max" numeric, "p_sort" "text", "p_limit" integer, "p_offset" integer) TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."is_admin"() TO "anon";
GRANT ALL ON FUNCTION "public"."is_admin"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."is_admin"() TO "service_role";



GRANT ALL ON FUNCTION "public"."resolve_listing_color_fn"() TO "anon";
GRANT ALL ON FUNCTION "public"."resolve_listing_color_fn"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."resolve_listing_color_fn"() TO "service_role";



GRANT ALL ON FUNCTION "public"."sync_profile_role_to_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."sync_profile_role_to_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."sync_profile_role_to_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_category_active_cascade_fn"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_category_active_cascade_fn"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_category_active_cascade_fn"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_generate_sku_fn"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_generate_sku_fn"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_generate_sku_fn"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_listings_active_change_fn"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_listings_active_change_fn"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_listings_active_change_fn"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_product_categories_active_change_fn"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_product_categories_active_change_fn"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_product_categories_active_change_fn"() TO "service_role";



GRANT ALL ON FUNCTION "public"."trg_products_active_change_fn"() TO "anon";
GRANT ALL ON FUNCTION "public"."trg_products_active_change_fn"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."trg_products_active_change_fn"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_brand_active_status"("b_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."update_brand_active_status"("b_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_brand_active_status"("b_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."update_brand_fts_cascade"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_brand_fts_cascade"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_brand_fts_cascade"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_category_active_status"("cat_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."update_category_active_status"("cat_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_category_active_status"("cat_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."update_product_active_status"("p_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."update_product_active_status"("p_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_product_active_status"("p_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."update_product_fts"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_product_fts"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_product_fts"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_product_review_stats"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_product_review_stats"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_product_review_stats"() TO "service_role";



GRANT ALL ON FUNCTION "public"."update_updated_at"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_updated_at"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_updated_at"() TO "service_role";






























GRANT ALL ON TABLE "public"."admin_log" TO "anon";
GRANT ALL ON TABLE "public"."admin_log" TO "authenticated";
GRANT ALL ON TABLE "public"."admin_log" TO "service_role";



GRANT ALL ON TABLE "public"."brands" TO "anon";
GRANT ALL ON TABLE "public"."brands" TO "authenticated";
GRANT ALL ON TABLE "public"."brands" TO "service_role";



GRANT ALL ON TABLE "public"."categories" TO "anon";
GRANT ALL ON TABLE "public"."categories" TO "authenticated";
GRANT ALL ON TABLE "public"."categories" TO "service_role";



GRANT ALL ON TABLE "public"."color_dictionary" TO "anon";
GRANT ALL ON TABLE "public"."color_dictionary" TO "authenticated";
GRANT ALL ON TABLE "public"."color_dictionary" TO "service_role";



GRANT ALL ON TABLE "public"."delivery_zones" TO "anon";
GRANT ALL ON TABLE "public"."delivery_zones" TO "authenticated";
GRANT ALL ON TABLE "public"."delivery_zones" TO "service_role";



GRANT ALL ON TABLE "public"."import_metadata" TO "anon";
GRANT ALL ON TABLE "public"."import_metadata" TO "authenticated";
GRANT ALL ON TABLE "public"."import_metadata" TO "service_role";



GRANT ALL ON TABLE "public"."listings" TO "anon";
GRANT ALL ON TABLE "public"."listings" TO "authenticated";
GRANT ALL ON TABLE "public"."listings" TO "service_role";



GRANT ALL ON TABLE "public"."newsletter_subscribers" TO "anon";
GRANT ALL ON TABLE "public"."newsletter_subscribers" TO "authenticated";
GRANT ALL ON TABLE "public"."newsletter_subscribers" TO "service_role";



GRANT ALL ON TABLE "public"."order_items" TO "anon";
GRANT ALL ON TABLE "public"."order_items" TO "authenticated";
GRANT ALL ON TABLE "public"."order_items" TO "service_role";



GRANT ALL ON TABLE "public"."orders" TO "anon";
GRANT ALL ON TABLE "public"."orders" TO "authenticated";
GRANT ALL ON TABLE "public"."orders" TO "service_role";



GRANT ALL ON TABLE "public"."product_categories" TO "anon";
GRANT ALL ON TABLE "public"."product_categories" TO "authenticated";
GRANT ALL ON TABLE "public"."product_categories" TO "service_role";



GRANT ALL ON TABLE "public"."products" TO "anon";
GRANT ALL ON TABLE "public"."products" TO "authenticated";
GRANT ALL ON TABLE "public"."products" TO "service_role";



GRANT ALL ON TABLE "public"."profiles" TO "anon";
GRANT ALL ON TABLE "public"."profiles" TO "authenticated";
GRANT ALL ON TABLE "public"."profiles" TO "service_role";



GRANT ALL ON TABLE "public"."promotions" TO "anon";
GRANT ALL ON TABLE "public"."promotions" TO "authenticated";
GRANT ALL ON TABLE "public"."promotions" TO "service_role";



GRANT ALL ON TABLE "public"."reviews" TO "anon";
GRANT ALL ON TABLE "public"."reviews" TO "authenticated";
GRANT ALL ON TABLE "public"."reviews" TO "service_role";



GRANT ALL ON TABLE "public"."transactions" TO "anon";
GRANT ALL ON TABLE "public"."transactions" TO "authenticated";
GRANT ALL ON TABLE "public"."transactions" TO "service_role";



GRANT ALL ON TABLE "public"."wishlist" TO "anon";
GRANT ALL ON TABLE "public"."wishlist" TO "authenticated";
GRANT ALL ON TABLE "public"."wishlist" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";































