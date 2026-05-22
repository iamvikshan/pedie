-- SQL Migration: Catalog Activity Cascade
-- Automatically manages is_active columns on products, brands, and categories based on active listings.

-- 1. Helper function to update a single product's active status
CREATE OR REPLACE FUNCTION update_product_active_status(p_id UUID)
RETURNS VOID AS $$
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
$$ LANGUAGE plpgsql;

-- 2. Helper function to update a single brand's active status
CREATE OR REPLACE FUNCTION update_brand_active_status(b_id UUID)
RETURNS VOID AS $$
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
$$ LANGUAGE plpgsql;

-- 3. Helper function to update a single category's active status
CREATE OR REPLACE FUNCTION update_category_active_status(cat_id UUID)
RETURNS VOID AS $$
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
$$ LANGUAGE plpgsql;

-- 4. Trigger function for listings changes
CREATE OR REPLACE FUNCTION trg_listings_active_change_fn()
RETURNS TRIGGER AS $$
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
$$ LANGUAGE plpgsql;

-- 5. Trigger function for products changes
CREATE OR REPLACE FUNCTION trg_products_active_change_fn()
RETURNS TRIGGER AS $$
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
$$ LANGUAGE plpgsql;

-- 6. Trigger function for product_categories (junction table) changes
CREATE OR REPLACE FUNCTION trg_product_categories_active_change_fn()
RETURNS TRIGGER AS $$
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
$$ LANGUAGE plpgsql;

-- 7. Trigger function for categories hierarchical cascade
CREATE OR REPLACE FUNCTION trg_category_active_cascade_fn()
RETURNS TRIGGER AS $$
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
$$ LANGUAGE plpgsql;

-- 8. Create Triggers
DROP TRIGGER IF EXISTS trg_listings_active_change ON listings;
CREATE TRIGGER trg_listings_active_change
AFTER INSERT OR UPDATE OR DELETE ON listings
FOR EACH ROW
EXECUTE FUNCTION trg_listings_active_change_fn();

DROP TRIGGER IF EXISTS trg_products_active_change ON products;
CREATE TRIGGER trg_products_active_change
AFTER INSERT OR UPDATE OR DELETE ON products
FOR EACH ROW
EXECUTE FUNCTION trg_products_active_change_fn();

DROP TRIGGER IF EXISTS trg_product_categories_active_change ON product_categories;
CREATE TRIGGER trg_product_categories_active_change
AFTER INSERT OR UPDATE OR DELETE ON product_categories
FOR EACH ROW
EXECUTE FUNCTION trg_product_categories_active_change_fn();

DROP TRIGGER IF EXISTS trg_categories_active_change ON categories;
CREATE TRIGGER trg_categories_active_change
AFTER INSERT OR UPDATE OR DELETE ON categories
FOR EACH ROW
EXECUTE FUNCTION trg_category_active_cascade_fn();

-- 9. Run initial backfill to calculate current state of all active records
DO $$
DECLARE
  i INTEGER;
BEGIN
  -- Product status calculation
  UPDATE products p
  SET is_active = EXISTS (
    SELECT 1 FROM listings l
    WHERE l.product_id = p.id AND l.status = 'active' AND l.quantity > 0
  );

  -- Brand status calculation
  UPDATE brands b
  SET is_active = EXISTS (
    SELECT 1 FROM products p
    WHERE p.brand_id = b.id AND p.is_active = TRUE
  );

  -- Category status cascade (looping up the hierarchy to propagate leaves to roots)
  FOR i IN 1..5 LOOP
    UPDATE categories c
    SET is_active = (
      EXISTS (
        SELECT 1 FROM product_categories pc
        JOIN products p ON pc.product_id = p.id
        WHERE pc.category_id = c.id AND p.is_active = TRUE
      ) OR EXISTS (
        SELECT 1 FROM categories sub
        WHERE sub.parent_id = c.id AND sub.is_active = TRUE
      )
    );
  END LOOP;
END $$;
