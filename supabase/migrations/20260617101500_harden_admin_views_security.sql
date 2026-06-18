-- Migration: Harden Admin Grid Views Security
-- Location: supabase/migrations/20260617101500_harden_admin_views_security.sql

BEGIN;

-- 1. Recreate vw_admin_listings_grid with security_invoker = true
DROP VIEW IF EXISTS public.vw_admin_listings_grid CASCADE;

CREATE OR REPLACE VIEW public.vw_admin_listings_grid 
WITH (security_invoker = true) AS
 SELECT l.id,
    l.sku,
    l.product_id,
    p.name AS product_name,
    p.slug AS product_slug,
    p.image AS product_image,
    b.id AS brand_id,
    b.name AS brand_name,
    b.slug AS brand_slug,
    c.id AS category_id,
    c.name AS category_name,
    c.slug AS category_slug,
    l.condition,
    l.color,
    l.color_family,
    l.color_hex,
    l.storage,
    l.battery_health,
    l.landed_cost,
    l.msrp,
    l.retail_price,
    l.sale_price,
    l.checkout_price,
    l.discount_pct,
    l.save_w_pedie_pct,
    l.is_sale,
    l.quantity,
    l.listing_type,
    l.status,
    l.featured_deal,
    l.featured_override,
    l.admin_notes,
    l.source,
    l.source_url,
    l.images,
    l.gross_margin_pct,
    l.created_at,
    l.updated_at
   FROM ((((listings l
     JOIN products p ON ((l.product_id = p.id)))
     LEFT JOIN brands b ON ((p.brand_id = b.id)))
     LEFT JOIN product_categories pc ON (((p.id = pc.product_id) AND (pc.is_primary = true))))
     LEFT JOIN categories c ON ((pc.category_id = c.id)));

-- 2. Recreate vw_admin_products_grid with security_invoker = true
DROP VIEW IF EXISTS public.vw_admin_products_grid CASCADE;

CREATE OR REPLACE VIEW public.vw_admin_products_grid 
WITH (security_invoker = true) AS
 SELECT p.id,
    p.name,
    p.slug,
    p.image,
    p.is_active,
    p.average_rating,
    p.review_count,
    p.created_at,
    p.updated_at,
    b.id AS brand_id,
    b.name AS brand_name,
    b.slug AS brand_slug,
    c.id AS category_id,
    c.name AS category_name,
    c.slug AS category_slug,
    COALESCE(l.total_listings, (0)::bigint) AS total_listings,
    COALESCE(l.active_listings, (0)::bigint) AS active_listings,
    COALESCE(l.total_stock, (0)::bigint) AS total_stock,
    l.min_price,
    l.max_price
   FROM ((((products p
     LEFT JOIN brands b ON ((p.brand_id = b.id)))
     LEFT JOIN product_categories pc ON (((p.id = pc.product_id) AND (pc.is_primary = true))))
     LEFT JOIN categories c ON ((pc.category_id = c.id)))
     LEFT JOIN ( SELECT listings.product_id,
            count(listings.id) AS total_listings,
            count(listings.id) FILTER (WHERE (listings.status = 'active'::listing_status)) AS active_listings,
            sum(listings.quantity) FILTER (WHERE (listings.status = 'active'::listing_status)) AS total_stock,
            min(listings.checkout_price) FILTER (WHERE (listings.status = 'active'::listing_status)) AS min_price,
            max(listings.checkout_price) FILTER (WHERE (listings.status = 'active'::listing_status)) AS max_price
           FROM listings
          GROUP BY listings.product_id) l ON ((p.id = l.product_id)));

-- 3. Revoke all privileges on these admin views from public-facing roles
REVOKE ALL PRIVILEGES ON public.vw_admin_listings_grid FROM public, anon, authenticated;
REVOKE ALL PRIVILEGES ON public.vw_admin_products_grid FROM public, anon, authenticated;

-- 4. Grant explicit access ONLY to administrative/service roles
GRANT SELECT ON public.vw_admin_listings_grid TO service_role;
GRANT SELECT ON public.vw_admin_products_grid TO service_role;

COMMIT;
