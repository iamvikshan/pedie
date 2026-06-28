-- ==========================================
-- PHASE 1.6: FLATTENED VIEWS (FAT DB)
-- ==========================================

-- 1. Storefront Offers View
-- Executed as the view creator (security_invoker = false) to bypass N+1 RLS penalties on public catalog reads.
-- NOTE (Code Review Resolved): View owner must remain a dedicated low-privilege role. Explicit filtering guards against leaking inactive entities or sensitive admin columns.
DROP VIEW IF EXISTS public.vw_storefront_offers;
CREATE OR REPLACE VIEW public.vw_storefront_offers 
WITH (security_invoker = false) AS
SELECT 
    o.id AS offer_id,
    o.sku,
    o.product_id,
    o.condition,
    o.battery_health,
    o.retail_price,
    o.sale_price,
    o.msrp,
    o.checkout_price,
    o.is_sale,
    o.featured_deal,
    o.featured_override,
    o.images AS offer_images,
    o.quantity AS inventory_level,
    o.status AS offer_status,
    o.offer_type,
    o.notes,
    o.includes,
    o.created_at,
    o.updated_at,
    p.name AS product_name,
    p.slug AS product_slug,
    p.storage,
    p.color,
    p.color_hex,
    pg.id AS product_group_id,
    pg.name AS group_name,
    pg.slug AS group_slug,
    pg.description AS group_description,
    b.id AS brand_id,
    b.name AS brand_name,
    b.slug AS brand_slug
FROM public.offers o
JOIN public.products p ON o.product_id = p.id
JOIN public.product_groups pg ON p.product_group_id = pg.id
LEFT JOIN public.brands b ON pg.brand_id = b.id
WHERE o.status = 'active'::public.offer_status
  AND o.quantity > 0
  AND p.is_active = true
  AND pg.is_active = true
  AND (b.id IS NULL OR b.is_active = true);

-- Grant public read access to the storefront view
GRANT SELECT ON public.vw_storefront_offers TO authenticated, anon;


-- 2. Administrative Offers Grid View
-- Executed as invoker. Only admins will hit this, so RLS evaluation is acceptable.
DROP VIEW IF EXISTS public.vw_admin_offers_grid;
CREATE OR REPLACE VIEW public.vw_admin_offers_grid 
WITH (security_invoker = true) AS
SELECT 
    o.id AS offer_id,
    o.sku,
    o.product_id,
    o.condition,
    o.battery_health,
    o.landed_cost,
    o.retail_price,
    o.sale_price,
    o.msrp,
    o.checkout_price,
    o.is_sale,
    o.featured_deal,
    o.featured_override,
    o.images AS offer_images,
    o.quantity AS inventory_level,
    o.status AS offer_status,
    o.offer_type,
    o.admin_notes,
    o.notes,
    o.includes,
    o.source,
    o.source_url,
    o.created_at,
    o.updated_at,
    p.name AS product_name,
    p.slug AS product_slug,
    p.storage,
    p.color,
    p.color_hex,
    p.is_active AS product_is_active,
    pg.id AS product_group_id,
    pg.name AS group_name,
    pg.slug AS group_slug,
    pg.is_active AS group_is_active,
    b.id AS brand_id,
    b.name AS brand_name,
    CASE 
        WHEN o.checkout_price > 0 AND o.landed_cost IS NOT NULL THEN 
            ROUND(((o.checkout_price - o.landed_cost) / o.checkout_price) * 100, 2)
        ELSE 0 
    END AS gross_margin_pct
FROM public.offers o
JOIN public.products p ON o.product_id = p.id
JOIN public.product_groups pg ON p.product_group_id = pg.id
LEFT JOIN public.brands b ON pg.brand_id = b.id
WHERE public.is_admin();

-- Grant access ONLY to authenticated users (RLS will further restrict to admins)
GRANT SELECT ON public.vw_admin_offers_grid TO authenticated;