-- Migration: Add images array to vw_admin_listings_grid view
-- Expose listing-specific images array to support PDP image resolution hierarchy

DROP VIEW IF EXISTS public.vw_admin_listings_grid;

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
  l.images,  -- Expose listing-specific images array
  l.created_at,
  l.updated_at
FROM public.listings l
JOIN public.products p ON l.product_id = p.id
LEFT JOIN public.brands b ON p.brand_id = b.id
LEFT JOIN public.product_categories pc ON p.id = pc.product_id AND pc.is_primary = TRUE
LEFT JOIN public.categories c ON pc.category_id = c.id;
