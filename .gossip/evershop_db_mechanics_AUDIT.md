# EverShop Database Mechanics Audit

This report provides a detailed, production-grade teardown of the EverShop database architecture, compiled from TypeScript type declarations at [index.ts](file:///workspaces/pedie/.gossip/evershop/packages/evershop/src/types/db/index.ts) and module migration files. It maps EverShop's relational design, EAV (Entity-Attribute-Value) engine, multi-shipment mechanics, and cart/checkout systems to inform the Pedie 3.0 Schema.org architecture.

---

## 1. Catalog and EAV (Entity-Attribute-Value) Architecture

EverShop isolates static product fields, product descriptions, media assets, and configurable variant options into a normalized relational index to avoid unstructured JSONB lookups on the catalog.

### 1.1 Table-by-Table EAV Breakdown

* **attribute**
  * `attribute_id`: integer (Auto-incrementing identity Primary Key)
  * `uuid`: uuid (Unique key for API and external sync)
  * `attribute_code`: varchar (Unique identifier, e.g. `'color'`, `'size'`)
  * `attribute_name`: varchar (Display label, e.g. `'Color'`, `'Size'`)
  * `type`: varchar (Input control descriptor, e.g. `'select'`, `'text'`)
  * `is_required`: boolean (Validation constraint)
  * `display_on_frontend`: boolean (Theme visibility flag)
  * `sort_order`: integer (Grid ordering index)
  * `is_filterable`: boolean (Faceted navigation visibility index)

* **attribute_option**
  * `attribute_option_id`: integer (Primary Key)
  * `uuid`: uuid (Unique)
  * `attribute_id`: integer (Foreign Key -> `attribute.attribute_id` ON DELETE CASCADE)
  * `attribute_code`: varchar (Denormalized code for direct joins)
  * `option_text`: varchar (The visible value, e.g. `'XXL'`, `'Black'`)

* **attribute_group**
  * `attribute_group_id`: integer (Primary Key)
  * `uuid`: uuid (Unique)
  * `group_name`: text (e.g. `'Default'`)
  * `created_at`, `updated_at`: timestamps

* **attribute_group_link**
  * `attribute_group_link_id`: integer (Primary Key)
  * `attribute_id`: integer (Foreign Key -> `attribute.attribute_id` ON DELETE CASCADE)
  * `group_id`: integer (Foreign Key -> `attribute_group.attribute_group_id` ON DELETE CASCADE)
  * *Constraint*: Unique composite key (`attribute_id`, `group_id`)

* **variant_group**
  * `variant_group_id`: integer (Primary Key)
  * `uuid`: uuid (Unique)
  * `attribute_group_id`: integer (Foreign Key -> `attribute_group.attribute_group_id` ON DELETE CASCADE)
  * `attribute_one` to `attribute_five`: integer (Nullable Foreign Keys -> `attribute.attribute_id` ON DELETE CASCADE)
  * `visibility`: boolean (Default: `false`)
  * *Design Limit*: Positional columns restrict variant axis declarations to a maximum of 5 attributes per variant group.

* **product**
  * `product_id`: integer (Primary Key)
  * `uuid`: uuid (Unique)
  * `type`: varchar (e.g. `'simple'`, `'configurable'`)
  * `variant_group_id`: integer (Foreign Key -> `variant_group.variant_group_id` ON DELETE SET NULL, Nullable)
  * `visibility`: boolean (Default: `true`)
  * `group_id`: integer (Foreign Key -> `attribute_group.attribute_group_id` ON DELETE SET NULL, Default: `1`)
  * `sku`: varchar (Unique SKU)
  * `price`: decimal(12,4)
  * `weight`: decimal(12,4) (Nullable)
  * `package_id`: integer (Foreign Key -> `package.package_id`, Nullable)
  * `tax_class`: smallint (Nullable)
  * `status`: boolean (Default: `false`)
  * `category_id`: integer (Nullable)
  * `no_shipping_required`: boolean (Default: `false`)
  * `meta_data`: jsonb (Extensible merchant metadata)
  * `created_at`, `updated_at`: timestamps

* **product_attribute_value_index**
  * `product_attribute_value_index_id`: integer (Primary Key)
  * `uuid`: uuid (Unique)
  * `product_id`: integer (Foreign Key -> `product.product_id` ON DELETE CASCADE)
  * `attribute_id`: integer (Foreign Key -> `attribute.attribute_id` ON DELETE CASCADE)
  * `option_id`: integer (Foreign Key -> `attribute_option.attribute_option_id` ON DELETE CASCADE, Nullable)
  * `option_text`: text (Nullable, for free-text attributes)
  * *Constraint*: Unique composite (`product_id`, `attribute_id`, `option_id`)

* **product_description**
  * `product_description_id`: integer (Primary Key)
  * `product_description_product_id`: integer (Foreign Key -> `product.product_id` ON DELETE CASCADE, Unique)
  * `name`: varchar (Product title)
  * `description`: text (Detailed description)
  * `short_description`: text
  * `url_key`: varchar (Unique URL slug)
  * `meta_title`, `meta_description`, `meta_keywords`: text

* **product_image**
  * `product_image_id`: integer (Primary Key)
  * `uuid`: uuid (Unique)
  * `product_image_product_id`: integer (Foreign Key -> `product.product_id` ON DELETE CASCADE)
  * `origin_image`: varchar (Raw source file path)
  * `thumb_image`, `listing_image`, `single_image`: varchar (Generated asset targets)
  * `is_main`: boolean (Primary image indicator)

* **product_inventory**
  * `product_inventory_id`: integer (Primary Key)
  * `product_inventory_product_id`: integer (Foreign Key -> `product.product_id` ON DELETE CASCADE)
  * `qty`: integer
  * `manage_stock`: boolean
  * `stock_availability`: boolean

### 1.2 Dynamic Variant Resolution Logic
1. **Configurable Base**: A parent product is created with `type = 'configurable'`, referencing a `variant_group_id` containing the selected variant attributes (e.g. Color and Size).
2. **Simple Variants**: Child products are created as `type = 'simple'`, referencing the same `variant_group_id` but with `visibility = false` so they are hidden from search grids.
3. **EAV Mapping**: Each child variant product maps its properties inside `product_attribute_value_index` (e.g., product 12 has option 'XXL' under attribute 'size').
4. **Faceted Filtering**: Queries check this index directly to match variant parameters without scanning full JSON records.

---

## 2. Cart and Checkout State Persistence

Carts are backed by the database to ensure persistent customer sessions, support guest checkout, and allow server-side tax and shipping calculations.

### 2.1 The Cart Tables
* **cart**
  * `cart_id`: integer (Primary Key)
  * `uuid`: uuid (Unique)
  * `sid`: varchar (Active session ID identifier, Nullable, Indexed)
  * `currency`: varchar
  * `customer_id`: integer (Foreign Key -> `customer.customer_id`, Nullable)
  * `customer_group_id`: integer (Nullable)
  * `customer_email`, `customer_full_name`: varchar (Nullable)
  * `user_ip`: varchar (Nullable)
  * `status`: boolean (Active checkout session state)
  * `coupon`: varchar (Applied coupon code, Nullable)
  * `sub_total`, `sub_total_incl_tax`, `sub_total_with_discount`, `sub_total_with_discount_incl_tax`: decimal(12,4)
  * `tax_amount`, `tax_amount_before_discount`, `shipping_tax_amount`, `total_tax_amount`: decimal(12,4)
  * `discount_amount`, `shipping_fee_excl_tax`, `shipping_fee_incl_tax`, `grand_total`: decimal(12,4)
  * `total_qty`: integer
  * `total_weight`: decimal(12,4) (Nullable)
  * `shipping_method_data`: jsonb (Stores the selected shipping provider configuration)
  * `shipping_address_id`: integer (Foreign Key -> `cart_address.cart_address_id`, Nullable)
  * `billing_address_id`: integer (Foreign Key -> `cart_address.cart_address_id`, Nullable)
  * `payment_method`, `payment_method_name`: varchar (Nullable)
  * `shipping_note`: text (Nullable)
  * `no_shipping_required`: boolean (Default: `false`)
  * `created_at`, `updated_at`: timestamps

* **cart_item**
  * `cart_item_id`: integer (Primary Key)
  * `uuid`: uuid (Unique)
  * `cart_id`: integer (Foreign Key -> `cart.cart_id` ON DELETE CASCADE)
  * `product_id`: integer (Foreign Key -> `product.product_id` ON DELETE CASCADE)
  * `product_sku`: varchar
  * `product_name`: text
  * `thumbnail`: varchar (Nullable)
  * `product_weight`: decimal(12,4) (Nullable)
  * `package_length`, `package_width`, `package_height`, `package_weight`: decimal(12,4) (Nullable)
  * `product_price`, `product_price_incl_tax`, `final_price`, `final_price_incl_tax`: decimal(12,4)
  * `tax_percent`, `tax_amount`, `tax_amount_before_discount`, `discount_amount`: decimal(12,4)
  * `line_total`, `line_total_with_discount`, `line_total_incl_tax`, `line_total_with_discount_incl_tax`: decimal(12,4)
  * `qty`: integer
  * `variant_group_id`: integer (Nullable)
  * `variant_options`: string (JSON array representing attributes, Nullable)
  * `product_custom_options`: string (JSON array, Nullable)
  * `no_shipping_required`: boolean
  * `created_at`, `updated_at`: timestamps

* **cart_address**
  * `cart_address_id`: integer (Primary Key)
  * `uuid`: uuid (Unique)
  * `full_name`, `telephone`: varchar
  * `postcode`, `country`, `province`, `city`, `address_1`, `address_2`: varchar

---

## 3. Order Management System (OMS) and Checkout Mechanics

Orders snapshot catalog data at checkout to preserve transactional integrity, shielding historic records from subsequent catalog edits.

### 3.1 Order Mapping Tables

* **order**
  * `order_id`: integer (Primary Key)
  * `uuid`: uuid (Unique)
  * `integration_order_id`: varchar (Nullable)
  * `sid`: varchar (Nullable)
  * `order_number`: varchar (Unique)
  * `status`: varchar (Order workflow status, Nullable)
  * `cart_id`: integer (Linked checkout cart ID)
  * `currency`: varchar
  * `customer_id`: integer (Nullable)
  * `customer_email`, `customer_full_name`: varchar
  * `user_ip`, `user_agent`: varchar
  * `coupon`: varchar (Applied coupon code)
  * `shipping_fee_excl_tax`, `shipping_fee_incl_tax`, `discount_amount`, `sub_total`, `sub_total_incl_tax`: decimal(12,4)
  * `sub_total_with_discount`, `sub_total_with_discount_incl_tax`, `grand_total`, `tax_amount`: decimal(12,4)
  * `tax_amount_before_discount`, `shipping_tax_amount`, `total_tax_amount`: decimal(12,4)
  * `total_qty`: integer
  * `total_weight`: decimal(12,4)
  * `shipping_note`: text (Nullable)
  * `shipping_method_data`: jsonb (Shipping method snapshot)
  * `shipping_address_id`: integer (Foreign Key -> `order_address.order_address_id`)
  * `billing_address_id`: integer (Foreign Key -> `order_address.order_address_id`)
  * `payment_method`, `payment_method_name`: varchar
  * `shipment_status`: varchar (Default: `'0'`)
  * `payment_status`: varchar (Default: `'0'`)
  * `no_shipping_required`: boolean
  * `meta_data`: jsonb (Metadata object)
  * `created_at`, `updated_at`: timestamps

* **order_address**
  * Clones shipping/billing information at checkout to prevent user address updates from altering historical orders.
  * `order_address_id`: integer (Primary Key)
  * `uuid`: uuid (Unique)
  * `full_name`, `postcode`, `telephone`, `country`, `province`, `city`, `address_1`, `address_2`: varchar

* **order_item**
  * `order_item_id`: integer (Primary Key)
  * `uuid`: uuid (Unique)
  * `order_item_order_id`: integer (Foreign Key -> `order.order_id` ON DELETE CASCADE)
  * `product_id`: integer (Foreign Key -> `product.product_id`)
  * `referer`: integer (Nullable)
  * `product_sku`: varchar
  * `product_name`: text
  * `thumbnail`: varchar
  * `product_weight`, `package_length`, `package_width`, `package_height`, `package_weight`: decimal(12,4)
  * `product_price`, `product_price_incl_tax`, `final_price`, `final_price_incl_tax`: decimal(12,4)
  * `tax_percent`, `tax_amount`, `tax_amount_before_discount`, `discount_amount`: decimal(12,4)
  * `line_total`, `line_total_with_discount`, `line_total_incl_tax`, `line_total_with_discount_incl_tax`, `total`: decimal(12,4)
  * `qty`: integer
  * `variant_group_id`: integer (Nullable)
  * `variant_options`: string (JSON representation)
  * `product_custom_options`: string
  * `requested_data`: string
  * `no_shipping_required`: boolean

* **order_activity**
  * `order_activity_id`: integer (Primary Key)
  * `uuid`: uuid (Unique)
  * `order_activity_order_id`: integer (Foreign Key -> `order.order_id` ON DELETE CASCADE)
  * `comment`: text
  * `customer_notified`: boolean
  * `created_at`, `updated_at`: timestamps

### 3.2 OMS Inventory Triggers
To automate stock reservation when checkout completes, EverShop installs the `reduce_product_stock_when_order_placed` trigger on `order_item` insertions:
```sql
CREATE OR REPLACE FUNCTION reduce_product_stock_when_order_placed()
    RETURNS TRIGGER AS $$
BEGIN
  UPDATE product 
  SET qty = qty - NEW.qty 
  WHERE product_id = NEW.product_id AND manage_stock = TRUE;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
```

---

## 4. Multi-Shipment and Advanced Logistics Architecture

EverShop implements a one-to-many shipment structure, allowing single orders containing multiple items to be fulfilled across separate shipments.

### 4.1 Shipment Table Schema
* **shipment**
  * `shipment_id`: integer (Primary Key)
  * `uuid`: uuid (Unique)
  * `shipment_order_id`: integer (Foreign Key -> `order.order_id` ON DELETE CASCADE)
  * `carrier`: varchar (Carrier method string, Nullable)
  * `tracking_number`: varchar (Customer-visible code, Nullable)
  * `status`: varchar (e.g. `'shipped'`, `'delivered'`, `'canceled'`)
  * `shipped_at`, `delivered_at`, `canceled_at`: timestamps (Record state changes)
  * `label_url`: varchar (Hosted shipping label file path, Nullable)
  * `label_format`: varchar (e.g. `application/pdf`, `image/png`, Nullable)
  * `carrier_shipment_id`: varchar (Carrier's internal tracking identifier, Nullable)
  * `carrier_metadata`: jsonb (Configuration parameters for shipping providers, Nullable)
  * `tracking_url`: varchar (Link to the carrier tracking page, Nullable)
  * `created_at`, `updated_at`: timestamps

* **shipment_item**
  * The junction table mapping items to active shipments.
  * `shipment_item_id`: integer (Primary Key)
  * `uuid`: uuid (Unique)
  * `shipment_id`: integer (Foreign Key -> `shipment.shipment_id` ON DELETE CASCADE)
  * `order_item_id`: integer (Foreign Key -> `order_item.order_item_id` ON DELETE CASCADE)
  * `qty`: integer (Constraint: `qty > 0`)
  * `created_at`: timestamp

---

## 5. Promotions and Coupons Engine

EverShop manages coupon logic using the `coupon` table, which handles usage limits and condition requirements.

* **coupon**
  * `coupon_id`: integer (Primary Key)
  * `uuid`: uuid (Unique)
  * `status`: boolean (Default: `true`)
  * `description`: varchar
  * `discount_amount`: decimal(12,4)
  * `free_shipping`: boolean (Default: `false`)
  * `discount_type`: varchar (e.g., `'percentage'`, `'fixed'`, Default: `'1'`)
  * `coupon`: varchar (Unique coupon code, e.g. `'SAVE15'`)
  * `used_time`: integer (Default: `0`)
  * `target_products`: jsonb (Specific products the coupon is restricted to)
  * `condition`: jsonb (Order subtotal limits or cart requirements)
  * `user_condition`: jsonb (Customer restrictions, e.g., first-time buyers)
  * `buyx_gety`: jsonb (Buy X Get Y discount logic)
  * `max_uses_time_per_coupon`: integer (Maximum total usage limit)
  * `max_uses_time_per_customer`: integer (Maximum usage limit per user account)
  * `start_date`, `end_date`: timestamps
  * `created_at`, `updated_at`: timestamps
  * *Constraints*:
    * `discount_amount >= 0`
    * `discount_amount <= 100` (for percentage types)

* **Coupon Usage Trigger**:
  Increments usage counters upon order completion:
  ```sql
  CREATE OR REPLACE FUNCTION set_coupon_used_time()
      RETURNS TRIGGER AS $$
  BEGIN
    UPDATE "coupon" SET used_time = used_time + 1 WHERE coupon = NEW.coupon;
    RETURN NEW;
  END;
  $$ LANGUAGE plpgsql;
  ```

---

## 6. Implementation Strategy for Pedie 3.0

By evaluating EverShop's compiled database schemas, we establish the following design directions for Pedie 3.0:

1. **EAV System Separation**:
   * Direct columns on `products` handle core, index-critical variant attributes (Storage, Color, Color Hex) to maximize performance.
   * Arbitrary specifications (RAM, Network Status, Processor) are moved out of unstructured JSONB fields and managed via a normalized relational index matching `product_attribute_values`.
2. **Checkout Integration**:
   * Implement database-backed `carts` and `cart_items` tables to support persistent sessions and guest checkouts.
   * Apply coupon checks and calculations server-side inside checkout queries, utilizing database-enforced discount rules.
3. **Multi-Shipment Preparedness**:
   * Design `orders` and `order_items` tables to reference snapshot address records (`order_addresses`) at checkout to prevent user address updates from breaking past orders.
   * Prepare the shipping system to support one-to-many links (`shipments` and `shipment_items`) to allow item-level fulfillment tracking.
