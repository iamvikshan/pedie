-- Migration to seed unified product categories and consolidate fragmented Reebelo brands.
-- All inserted records default to is_active = false, but active statuses are preserved on conflict.
-- Uses ON CONFLICT (slug) DO UPDATE to ensure idempotency.

-- 1. Brand Consolidation and Seeding
INSERT INTO public.brands (name, slug, is_active, sort_order)
VALUES
  ('Ubio Labs', 'ubio-labs', false, 100),
  ('Beats', 'beats', false, 100),
  ('Case-Mate', 'case-mate', false, 100),
  ('Apple', 'apple', false, 100),
  ('Dell', 'dell', false, 100),
  ('Samsung', 'samsung', false, 100),
  ('Sony', 'sony', false, 100),
  ('Google', 'google', false, 100),
  ('Lenovo', 'lenovo', false, 100),
  ('HP', 'hp', false, 100),
  ('Asus', 'asus', false, 100),
  ('Acer', 'acer', false, 100),
  ('Microsoft', 'microsoft', false, 100),
  ('Bose', 'bose', false, 100),
  ('Nintendo', 'nintendo', false, 100),
  ('GoPro', 'gopro', false, 100),
  ('Canon', 'canon', false, 100),
  ('Nikon', 'nikon', false, 100)
ON CONFLICT (slug) DO UPDATE
SET
  name = EXCLUDED.name,
  updated_at = now();

-- 2. Pre-seed Parent Categories
INSERT INTO public.categories (name, slug, parent_id, is_active, sort_order)
VALUES
  ('Electronics', 'electronics', NULL, false, 1),
  ('Accessories', 'accessories', NULL, false, 2),
  ('Gaming', 'gaming', NULL, false, 3),
  ('Wearables', 'wearables', NULL, false, 4),
  ('Audio', 'audio', NULL, false, 5)
ON CONFLICT (slug) DO NOTHING;

-- 3. Category Seeding with Dynamic Parent UUID Lookup
WITH source_categories(name, slug, parent_slug, is_active, sort_order) AS (
  VALUES
    ('Smartphones', 'smartphones', 'electronics', false, 10),
    ('Laptops', 'laptops', 'electronics', false, 11),
    ('Tablets', 'tablets', 'electronics', false, 12),
    ('Desktops', 'desktops', 'electronics', false, 13),
    ('Monitors', 'monitors', 'electronics', false, 14),
    ('Computer Hardware', 'computer-hardware', 'electronics', false, 15),
    ('Computer Accessories', 'computer-accessories', 'accessories', false, 16),
    ('Video Games & Consoles', 'video-games-consoles', 'gaming', false, 17),
    ('Video Games & Software', 'video-games-software', 'gaming', false, 18),
    ('Gaming Accessories', 'gaming-accessories', 'gaming', false, 19),
    ('Smartwatches', 'smart-watches', 'wearables', false, 20),
    ('Earphones', 'earphones', 'audio', false, 21),
    ('Speakers', 'speakers', 'audio', false, 22),
    ('Headphones', 'headphones', 'audio', false, 23),
    ('Radios', 'radios', 'audio', false, 24),
    ('Projectors', 'projectors', 'electronics', false, 25),
    ('Drones', 'drones', 'electronics', false, 26),
    ('Cameras', 'cameras', 'electronics', false, 27)
)
INSERT INTO public.categories (name, slug, parent_id, is_active, sort_order)
SELECT
  sc.name,
  sc.slug,
  p.id AS parent_id,
  sc.is_active,
  sc.sort_order
FROM source_categories sc
LEFT JOIN public.categories p ON p.slug = sc.parent_slug
WHERE sc.parent_slug IS NULL OR p.id IS NOT NULL
ON CONFLICT (slug) DO UPDATE
SET
  name = EXCLUDED.name,
  parent_id = EXCLUDED.parent_id,
  updated_at = now();
