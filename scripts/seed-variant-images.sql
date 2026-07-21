-- Seed correct per-color product variant images from the R2 bucket.
-- Format: products/[product-dir]/[product-slug]-[color]-[index].webp
-- Apply this to any Supabase project (ephemeral or prod) via the SQL editor.
-- Generated 2026-07-21 from the bucket contents in /bucket/products/.

-- iPhone 15
UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-black-0.webp','products/iphone-15/iphone-15-black-1.webp','products/iphone-15/iphone-15-black-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15') AND color = 'Black';

UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-blue-0.webp','products/iphone-15/iphone-15-blue-1.webp','products/iphone-15/iphone-15-blue-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15') AND color = 'Blue';

UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-green-0.webp','products/iphone-15/iphone-15-green-1.webp','products/iphone-15/iphone-15-green-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15') AND color = 'Green';

UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-pink-0.webp','products/iphone-15/iphone-15-pink-1.webp','products/iphone-15/iphone-15-pink-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15') AND color = 'Pink';

UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-yellow-0.webp','products/iphone-15/iphone-15-yellow-1.webp','products/iphone-15/iphone-15-yellow-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15') AND color = 'Yellow';

-- iPhone 15 Plus
UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-plus-black-0.webp','products/iphone-15/iphone-15-plus-black-1.webp','products/iphone-15/iphone-15-plus-black-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15-plus') AND color = 'Black';

UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-plus-blue-0.webp','products/iphone-15/iphone-15-plus-blue-1.webp','products/iphone-15/iphone-15-plus-blue-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15-plus') AND color = 'Blue';

UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-plus-green-0.webp','products/iphone-15/iphone-15-plus-green-1.webp','products/iphone-15/iphone-15-plus-green-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15-plus') AND color = 'Green';

UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-plus-pink-0.webp','products/iphone-15/iphone-15-plus-pink-1.webp','products/iphone-15/iphone-15-plus-pink-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15-plus') AND color = 'Pink';

UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-plus-yellow-0.webp','products/iphone-15/iphone-15-plus-yellow-1.webp','products/iphone-15/iphone-15-plus-yellow-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15-plus') AND color = 'Yellow';

-- iPhone 15 Pro (Black/Blue -> black/blue, Black Titanium -> black, Blue Titanium -> blue, Natural Titanium -> grey, White Titanium -> white)
UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-pro-black-0.webp','products/iphone-15/iphone-15-pro-black-1.webp','products/iphone-15/iphone-15-pro-black-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15-pro') AND color IN ('Black', 'Black Titanium');

UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-pro-blue-0.webp','products/iphone-15/iphone-15-pro-blue-1.webp','products/iphone-15/iphone-15-pro-blue-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15-pro') AND color IN ('Blue', 'Blue Titanium');

UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-pro-grey-0.webp','products/iphone-15/iphone-15-pro-grey-1.webp','products/iphone-15/iphone-15-pro-grey-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15-pro') AND color = 'Natural Titanium';

UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-pro-white-0.webp','products/iphone-15/iphone-15-pro-white-1.webp','products/iphone-15/iphone-15-pro-white-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15-pro') AND color = 'White Titanium';

-- iPhone 15 Pro Max
UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-pro-max-black-0.webp','products/iphone-15/iphone-15-pro-max-black-1.webp','products/iphone-15/iphone-15-pro-max-black-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15-pro-max') AND color IN ('Black Titanium');

UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-pro-max-blue-0.webp','products/iphone-15/iphone-15-pro-max-blue-1.webp','products/iphone-15/iphone-15-pro-max-blue-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15-pro-max') AND color = 'Blue Titanium';

UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-pro-max-grey-0.webp','products/iphone-15/iphone-15-pro-max-grey-1.webp','products/iphone-15/iphone-15-pro-max-grey-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15-pro-max') AND color = 'Natural Titanium';

UPDATE product_variants SET images = ARRAY['products/iphone-15/iphone-15-pro-max-white-0.webp','products/iphone-15/iphone-15-pro-max-white-1.webp','products/iphone-15/iphone-15-pro-max-white-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'iphone-15-pro-max') AND color = 'White Titanium';

-- Galaxy S24 Ultra
UPDATE product_variants SET images = ARRAY['products/galaxy-s24/galaxy-s24-ultra-black-0.webp','products/galaxy-s24/galaxy-s24-ultra-black-1.webp','products/galaxy-s24/galaxy-s24-ultra-black-2.webp']
WHERE product_id IN (SELECT id FROM products WHERE slug = 'galaxy-s24-ultra') AND color = 'Titanium Black';
