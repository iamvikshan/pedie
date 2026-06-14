-- Migration: Create administrative grid views for optimized high-density listing grids
-- Target tables: public.listings, public.products, public.brands, public.categories, public.product_categories

-- Create Products Grid View
CREATE OR REPLACE VIEW public.vw_admin_products_grid AS
SELECT 
  p.id,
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
  COALESCE(l.total_listings, 0) AS total_listings,
  COALESCE(l.active_listings, 0) AS active_listings,
  COALESCE(l.total_stock, 0) AS total_stock,
  l.min_price_kes,
  l.max_price_kes
FROM public.products p
LEFT JOIN public.brands b ON p.brand_id = b.id
LEFT JOIN public.product_categories pc ON p.id = pc.product_id AND pc.is_primary = TRUE
LEFT JOIN public.categories c ON pc.category_id = c.id
LEFT JOIN (
  SELECT 
    product_id,
    COUNT(id) AS total_listings,
    COUNT(id) FILTER (WHERE status = 'active') AS active_listings,
    SUM(quantity) FILTER (WHERE status = 'active') AS total_stock,
    MIN(effective_price_kes) FILTER (WHERE status = 'active') AS min_price_kes,
    MAX(effective_price_kes) FILTER (WHERE status = 'active') AS max_price_kes
  FROM public.listings
  GROUP BY product_id
) l ON p.id = l.product_id;

-- Create Listings Grid View
CREATE OR REPLACE VIEW public.vw_admin_listings_grid AS
SELECT 
  l.id,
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
  l.ram,
  l.battery_health,
  l.cost_kes,
  l.local_price_kes,
  l.price_kes,
  l.sale_price_kes,
  l.effective_price_kes,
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
  l.created_at,
  l.updated_at
FROM public.listings l
JOIN public.products p ON l.product_id = p.id
LEFT JOIN public.brands b ON p.brand_id = b.id
LEFT JOIN public.product_categories pc ON p.id = pc.product_id AND pc.is_primary = TRUE
LEFT JOIN public.categories c ON pc.category_id = c.id;
