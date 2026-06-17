export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: '14.1'
  }
  public: {
    Tables: {
      admin_log: {
        Row: {
          action: string
          created_at: string | null
          details: Json | null
          entity_id: string | null
          entity_type: string
          errors: Json | null
          id: string
          status: string
          triggered_by: string
        }
        Insert: {
          action: string
          created_at?: string | null
          details?: Json | null
          entity_id?: string | null
          entity_type: string
          errors?: Json | null
          id?: string
          status?: string
          triggered_by?: string
        }
        Update: {
          action?: string
          created_at?: string | null
          details?: Json | null
          entity_id?: string | null
          entity_type?: string
          errors?: Json | null
          id?: string
          status?: string
          triggered_by?: string
        }
        Relationships: []
      }
      brands: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          logo: string | null
          name: string
          slug: string
          sort_order: number
          updated_at: string
          website: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          logo?: string | null
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
          website?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          logo?: string | null
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
          website?: string | null
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string | null
          description: string | null
          id: string
          image: string | null
          is_active: boolean
          name: string
          parent_id: string | null
          slug: string
          sort_order: number
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string
          image?: string | null
          is_active?: boolean
          name: string
          parent_id?: string | null
          slug: string
          sort_order?: number
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string
          image?: string | null
          is_active?: boolean
          name?: string
          parent_id?: string | null
          slug?: string
          sort_order?: number
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'categories_parent_id_fkey'
            columns: ['parent_id']
            isOneToOne: false
            referencedRelation: 'categories'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'categories_parent_id_fkey'
            columns: ['parent_id']
            isOneToOne: false
            referencedRelation: 'vw_admin_listings_grid'
            referencedColumns: ['category_id']
          },
          {
            foreignKeyName: 'categories_parent_id_fkey'
            columns: ['parent_id']
            isOneToOne: false
            referencedRelation: 'vw_admin_products_grid'
            referencedColumns: ['category_id']
          },
        ]
      }
      color_dictionary: {
        Row: {
          hex_code: string
          name_key: string
        }
        Insert: {
          hex_code: string
          name_key: string
        }
        Update: {
          hex_code?: string
          name_key?: string
        }
        Relationships: []
      }
      delivery_zones: {
        Row: {
          estimated_days: string | null
          fee_kes: number
          id: string
          is_active: boolean
          name: string
        }
        Insert: {
          estimated_days?: string | null
          fee_kes: number
          id?: string
          is_active?: boolean
          name: string
        }
        Update: {
          estimated_days?: string | null
          fee_kes?: number
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: []
      }
      import_metadata: {
        Row: {
          created_at: string | null
          id: string
          listing_sku: string | null
          product_id: string | null
          raw_data: Json | null
          source: string
          source_id: string | null
        }
        Insert: {
          created_at?: string | null
          id?: string
          listing_sku?: string | null
          product_id?: string | null
          raw_data?: Json | null
          source: string
          source_id?: string | null
        }
        Update: {
          created_at?: string | null
          id?: string
          listing_sku?: string | null
          product_id?: string | null
          raw_data?: Json | null
          source?: string
          source_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'import_metadata_listing_sku_fkey'
            columns: ['listing_sku']
            isOneToOne: false
            referencedRelation: 'listings'
            referencedColumns: ['sku']
          },
          {
            foreignKeyName: 'import_metadata_listing_sku_fkey'
            columns: ['listing_sku']
            isOneToOne: false
            referencedRelation: 'vw_admin_listings_grid'
            referencedColumns: ['sku']
          },
          {
            foreignKeyName: 'import_metadata_product_id_fkey'
            columns: ['product_id']
            isOneToOne: false
            referencedRelation: 'products'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'import_metadata_product_id_fkey'
            columns: ['product_id']
            isOneToOne: false
            referencedRelation: 'vw_admin_products_grid'
            referencedColumns: ['id']
          },
        ]
      }
      listings: {
        Row: {
          admin_notes: string | null
          battery_health: number | null
          checkout_price: number
          color: string | null
          color_family: string | null
          color_hex: string | null
          condition: Database['public']['Enums']['condition_grade']
          created_at: string | null
          discount_pct: number
          featured_deal: boolean
          featured_override: boolean | null
          gross_margin_pct: number | null
          id: string
          images: string[] | null
          includes: string[] | null
          is_sale: boolean
          landed_cost: number | null
          listing_type: Database['public']['Enums']['listing_type']
          msrp: number | null
          notes: string[] | null
          product_id: string
          quantity: number
          retail_price: number
          sale_price: number | null
          save_w_pedie_pct: number
          sku: string
          source: string | null
          source_url: string | null
          status: Database['public']['Enums']['listing_status']
          storage: string | null
          updated_at: string | null
        }
        Insert: {
          admin_notes?: string | null
          battery_health?: number | null
          checkout_price: number
          color?: string | null
          color_family?: string | null
          color_hex?: string | null
          condition?: Database['public']['Enums']['condition_grade']
          created_at?: string | null
          discount_pct?: number
          featured_deal?: boolean
          featured_override?: boolean | null
          gross_margin_pct?: number | null
          id?: string
          images?: string[] | null
          includes?: string[] | null
          is_sale?: boolean
          landed_cost?: number | null
          listing_type?: Database['public']['Enums']['listing_type']
          msrp?: number | null
          notes?: string[] | null
          product_id: string
          quantity?: number
          retail_price: number
          sale_price?: number | null
          save_w_pedie_pct?: number
          sku: string
          source?: string | null
          source_url?: string | null
          status?: Database['public']['Enums']['listing_status']
          storage?: string | null
          updated_at?: string | null
        }
        Update: {
          admin_notes?: string | null
          battery_health?: number | null
          checkout_price?: number
          color?: string | null
          color_family?: string | null
          color_hex?: string | null
          condition?: Database['public']['Enums']['condition_grade']
          created_at?: string | null
          discount_pct?: number
          featured_deal?: boolean
          featured_override?: boolean | null
          gross_margin_pct?: number | null
          id?: string
          images?: string[] | null
          includes?: string[] | null
          is_sale?: boolean
          landed_cost?: number | null
          listing_type?: Database['public']['Enums']['listing_type']
          msrp?: number | null
          notes?: string[] | null
          product_id?: string
          quantity?: number
          retail_price?: number
          sale_price?: number | null
          save_w_pedie_pct?: number
          sku?: string
          source?: string | null
          source_url?: string | null
          status?: Database['public']['Enums']['listing_status']
          storage?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'listings_product_id_fkey'
            columns: ['product_id']
            isOneToOne: false
            referencedRelation: 'products'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'listings_product_id_fkey'
            columns: ['product_id']
            isOneToOne: false
            referencedRelation: 'vw_admin_products_grid'
            referencedColumns: ['id']
          },
        ]
      }
      newsletter_subscribers: {
        Row: {
          created_at: string
          email: string
          id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          email: string
          id?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      order_items: {
        Row: {
          created_at: string | null
          deposit_kes: number
          id: string
          listing_sku: string | null
          listing_snapshot: Json | null
          order_id: string
          product_name: string
          quantity: number
          savings_kes: number
          unit_price_kes: number
          variant_summary: string | null
        }
        Insert: {
          created_at?: string | null
          deposit_kes?: number
          id?: string
          listing_sku?: string | null
          listing_snapshot?: Json | null
          order_id: string
          product_name: string
          quantity?: number
          savings_kes?: number
          unit_price_kes: number
          variant_summary?: string | null
        }
        Update: {
          created_at?: string | null
          deposit_kes?: number
          id?: string
          listing_sku?: string | null
          listing_snapshot?: Json | null
          order_id?: string
          product_name?: string
          quantity?: number
          savings_kes?: number
          unit_price_kes?: number
          variant_summary?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'order_items_listing_sku_fkey'
            columns: ['listing_sku']
            isOneToOne: false
            referencedRelation: 'listings'
            referencedColumns: ['sku']
          },
          {
            foreignKeyName: 'order_items_listing_sku_fkey'
            columns: ['listing_sku']
            isOneToOne: false
            referencedRelation: 'vw_admin_listings_grid'
            referencedColumns: ['sku']
          },
          {
            foreignKeyName: 'order_items_order_id_fkey'
            columns: ['order_id']
            isOneToOne: false
            referencedRelation: 'orders'
            referencedColumns: ['id']
          },
        ]
      }
      orders: {
        Row: {
          balance_due_kes: number | null
          created_at: string | null
          deposit_amount_kes: number | null
          id: string
          notes: string | null
          payment_method: Database['public']['Enums']['payment_method'] | null
          shipping_address: Json
          shipping_fee_kes: number | null
          shipping_zone_id: string | null
          status: Database['public']['Enums']['order_status']
          subtotal_kes: number
          total_kes: number
          tracking_info: Json | null
          updated_at: string | null
          user_id: string
        }
        Insert: {
          balance_due_kes?: number | null
          created_at?: string | null
          deposit_amount_kes?: number | null
          id?: string
          notes?: string | null
          payment_method?: Database['public']['Enums']['payment_method'] | null
          shipping_address: Json
          shipping_fee_kes?: number | null
          shipping_zone_id?: string | null
          status?: Database['public']['Enums']['order_status']
          subtotal_kes: number
          total_kes: number
          tracking_info?: Json | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          balance_due_kes?: number | null
          created_at?: string | null
          deposit_amount_kes?: number | null
          id?: string
          notes?: string | null
          payment_method?: Database['public']['Enums']['payment_method'] | null
          shipping_address?: Json
          shipping_fee_kes?: number | null
          shipping_zone_id?: string | null
          status?: Database['public']['Enums']['order_status']
          subtotal_kes?: number
          total_kes?: number
          tracking_info?: Json | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'orders_shipping_zone_id_fkey'
            columns: ['shipping_zone_id']
            isOneToOne: false
            referencedRelation: 'delivery_zones'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'orders_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      product_categories: {
        Row: {
          category_id: string
          is_primary: boolean
          product_id: string
        }
        Insert: {
          category_id: string
          is_primary?: boolean
          product_id: string
        }
        Update: {
          category_id?: string
          is_primary?: boolean
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: 'product_categories_category_id_fkey'
            columns: ['category_id']
            isOneToOne: false
            referencedRelation: 'categories'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'product_categories_category_id_fkey'
            columns: ['category_id']
            isOneToOne: false
            referencedRelation: 'vw_admin_listings_grid'
            referencedColumns: ['category_id']
          },
          {
            foreignKeyName: 'product_categories_category_id_fkey'
            columns: ['category_id']
            isOneToOne: false
            referencedRelation: 'vw_admin_products_grid'
            referencedColumns: ['category_id']
          },
          {
            foreignKeyName: 'product_categories_product_id_fkey'
            columns: ['product_id']
            isOneToOne: false
            referencedRelation: 'products'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'product_categories_product_id_fkey'
            columns: ['product_id']
            isOneToOne: false
            referencedRelation: 'vw_admin_products_grid'
            referencedColumns: ['id']
          },
        ]
      }
      products: {
        Row: {
          average_rating: number | null
          brand_id: string
          created_at: string | null
          description: string | null
          fts: unknown
          id: string
          image: string | null
          is_active: boolean
          name: string
          review_count: number | null
          slug: string
          specs: Json | null
          updated_at: string | null
        }
        Insert: {
          average_rating?: number | null
          brand_id: string
          created_at?: string | null
          description?: string | null
          fts?: unknown
          id?: string
          image?: string | null
          is_active?: boolean
          name: string
          review_count?: number | null
          slug: string
          specs?: Json | null
          updated_at?: string | null
        }
        Update: {
          average_rating?: number | null
          brand_id?: string
          created_at?: string | null
          description?: string | null
          fts?: unknown
          id?: string
          image?: string | null
          is_active?: boolean
          name?: string
          review_count?: number | null
          slug?: string
          specs?: Json | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'products_brand_id_fkey'
            columns: ['brand_id']
            isOneToOne: false
            referencedRelation: 'brands'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'products_brand_id_fkey'
            columns: ['brand_id']
            isOneToOne: false
            referencedRelation: 'vw_admin_listings_grid'
            referencedColumns: ['brand_id']
          },
          {
            foreignKeyName: 'products_brand_id_fkey'
            columns: ['brand_id']
            isOneToOne: false
            referencedRelation: 'vw_admin_products_grid'
            referencedColumns: ['brand_id']
          },
        ]
      }
      profiles: {
        Row: {
          address: Json | null
          avatar_url: string | null
          banner_url: string | null
          created_at: string | null
          email: string | null
          first_name: string | null
          id: string
          identicon_url: string | null
          is_active: boolean
          last_login_at: string | null
          last_name: string | null
          phone: string | null
          role: Database['public']['Enums']['user_role']
          updated_at: string | null
        }
        Insert: {
          address?: Json | null
          avatar_url?: string | null
          banner_url?: string | null
          created_at?: string | null
          email?: string | null
          first_name?: string | null
          id: string
          identicon_url?: string | null
          is_active?: boolean
          last_login_at?: string | null
          last_name?: string | null
          phone?: string | null
          role?: Database['public']['Enums']['user_role']
          updated_at?: string | null
        }
        Update: {
          address?: Json | null
          avatar_url?: string | null
          banner_url?: string | null
          created_at?: string | null
          email?: string | null
          first_name?: string | null
          id?: string
          identicon_url?: string | null
          is_active?: boolean
          last_login_at?: string | null
          last_name?: string | null
          phone?: string | null
          role?: Database['public']['Enums']['user_role']
          updated_at?: string | null
        }
        Relationships: []
      }
      promotions: {
        Row: {
          discount_amount_kes: number | null
          ends_at: string
          id: string
          is_active: boolean
          listing_sku: string | null
          name: string
          starts_at: string
        }
        Insert: {
          discount_amount_kes?: number | null
          ends_at: string
          id?: string
          is_active?: boolean
          listing_sku?: string | null
          name: string
          starts_at: string
        }
        Update: {
          discount_amount_kes?: number | null
          ends_at?: string
          id?: string
          is_active?: boolean
          listing_sku?: string | null
          name?: string
          starts_at?: string
        }
        Relationships: [
          {
            foreignKeyName: 'promotions_listing_sku_fkey'
            columns: ['listing_sku']
            isOneToOne: false
            referencedRelation: 'listings'
            referencedColumns: ['sku']
          },
          {
            foreignKeyName: 'promotions_listing_sku_fkey'
            columns: ['listing_sku']
            isOneToOne: false
            referencedRelation: 'vw_admin_listings_grid'
            referencedColumns: ['sku']
          },
        ]
      }
      reviews: {
        Row: {
          body: string | null
          created_at: string | null
          id: string
          product_id: string
          rating: number
          title: string | null
          updated_at: string | null
          user_id: string
          verified_purchase: boolean | null
        }
        Insert: {
          body?: string | null
          created_at?: string | null
          id?: string
          product_id: string
          rating: number
          title?: string | null
          updated_at?: string | null
          user_id: string
          verified_purchase?: boolean | null
        }
        Update: {
          body?: string | null
          created_at?: string | null
          id?: string
          product_id?: string
          rating?: number
          title?: string | null
          updated_at?: string | null
          user_id?: string
          verified_purchase?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: 'reviews_product_id_fkey'
            columns: ['product_id']
            isOneToOne: false
            referencedRelation: 'products'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reviews_product_id_fkey'
            columns: ['product_id']
            isOneToOne: false
            referencedRelation: 'vw_admin_products_grid'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'reviews_user_id_fkey'
            columns: ['user_id']
            isOneToOne: false
            referencedRelation: 'profiles'
            referencedColumns: ['id']
          },
        ]
      }
      transactions: {
        Row: {
          amount_kes: number
          checkout_request_id: string | null
          created_at: string | null
          gateway_response: Json | null
          id: string
          merchant_request_id: string | null
          order_id: string
          payment_method: Database['public']['Enums']['payment_method']
          receipt_number: string | null
          status: Database['public']['Enums']['transaction_status']
          updated_at: string | null
        }
        Insert: {
          amount_kes: number
          checkout_request_id?: string | null
          created_at?: string | null
          gateway_response?: Json | null
          id?: string
          merchant_request_id?: string | null
          order_id: string
          payment_method: Database['public']['Enums']['payment_method']
          receipt_number?: string | null
          status?: Database['public']['Enums']['transaction_status']
          updated_at?: string | null
        }
        Update: {
          amount_kes?: number
          checkout_request_id?: string | null
          created_at?: string | null
          gateway_response?: Json | null
          id?: string
          merchant_request_id?: string | null
          order_id?: string
          payment_method?: Database['public']['Enums']['payment_method']
          receipt_number?: string | null
          status?: Database['public']['Enums']['transaction_status']
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'transactions_order_id_fkey'
            columns: ['order_id']
            isOneToOne: false
            referencedRelation: 'orders'
            referencedColumns: ['id']
          },
        ]
      }
    }
    Views: {
      vw_admin_listings_grid: {
        Row: {
          admin_notes: string | null
          battery_health: number | null
          brand_id: string | null
          brand_name: string | null
          brand_slug: string | null
          category_id: string | null
          category_name: string | null
          category_slug: string | null
          checkout_price: number | null
          color: string | null
          color_family: string | null
          color_hex: string | null
          condition: Database['public']['Enums']['condition_grade'] | null
          created_at: string | null
          discount_pct: number | null
          featured_deal: boolean | null
          featured_override: boolean | null
          gross_margin_pct: number | null
          id: string | null
          images: string[] | null
          is_sale: boolean | null
          landed_cost: number | null
          listing_type: Database['public']['Enums']['listing_type'] | null
          msrp: number | null
          product_id: string | null
          product_image: string | null
          product_name: string | null
          product_slug: string | null
          quantity: number | null
          retail_price: number | null
          sale_price: number | null
          save_w_pedie_pct: number | null
          sku: string | null
          source: string | null
          source_url: string | null
          status: Database['public']['Enums']['listing_status'] | null
          storage: string | null
          updated_at: string | null
        }
        Relationships: [
          {
            foreignKeyName: 'listings_product_id_fkey'
            columns: ['product_id']
            isOneToOne: false
            referencedRelation: 'products'
            referencedColumns: ['id']
          },
          {
            foreignKeyName: 'listings_product_id_fkey'
            columns: ['product_id']
            isOneToOne: false
            referencedRelation: 'vw_admin_products_grid'
            referencedColumns: ['id']
          },
        ]
      }
      vw_admin_products_grid: {
        Row: {
          active_listings: number | null
          average_rating: number | null
          brand_id: string | null
          brand_name: string | null
          brand_slug: string | null
          category_id: string | null
          category_name: string | null
          category_slug: string | null
          created_at: string | null
          id: string | null
          image: string | null
          is_active: boolean | null
          max_price: number | null
          min_price: number | null
          name: string | null
          review_count: number | null
          slug: string | null
          total_listings: number | null
          total_stock: number | null
          updated_at: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      append_listing_image: {
        Args: { p_sku: string; p_url: string }
        Returns: undefined
      }
      calculate_deposit_kes: { Args: { price_kes: number }; Returns: number }
      calculate_listing_financials: {
        Args: {
          p_landed: number
          p_msrp: number
          p_retail: number
          p_sale: number
        }
        Returns: Json
      }
      crawled_utc_date: { Args: { ts: string }; Returns: string }
      decouple_entity_image: {
        Args: {
          p_entity_type: string
          p_identifier: string
          p_image_path: string
        }
        Returns: undefined
      }
      escape_search_term: { Args: { term: string }; Returns: string }
      generate_short_sku: { Args: never; Returns: string }
      get_active_media_paths: {
        Args: never
        Returns: {
          image_path: string
        }[]
      }
      get_category_descendants: { Args: { root_id: string }; Returns: string[] }
      get_deduplicated_media_assets: {
        Args: { p_limit?: number; p_offset?: number; p_search_term?: string }
        Returns: {
          consumer_count: number
          consumers: string[]
          entity_type: string
          image_path: string
          total_count: number
        }[]
      }
      get_filtered_listings_json: {
        Args: {
          p_category_slug?: string
          p_filter_brands?: string[]
          p_filter_categories?: string[]
          p_filter_colors?: string[]
          p_filter_conditions?: string[]
          p_filter_storages?: string[]
          p_limit?: number
          p_offset?: number
          p_price_max?: number
          p_price_min?: number
          p_sort?: string
        }
        Returns: Json
      }
      get_user_lifetime_impact: {
        Args: { user_uid: string }
        Returns: {
          devices_refurbished: number
          total_saved_kes: number
        }[]
      }
      global_decouple_asset: {
        Args: { p_image_path: string }
        Returns: undefined
      }
      global_rename_asset: {
        Args: { p_new_path: string; p_old_path: string }
        Returns: undefined
      }
      is_admin: { Args: never; Returns: boolean }
      preview_listing_pricing: {
        Args: {
          p_landed_cost?: number
          p_msrp?: number
          p_retail_price?: number
          p_sale_price?: number
        }
        Returns: Json
      }
      process_checkout_transaction: { Args: { payload: Json }; Returns: string }
      rename_listing_image: {
        Args: { p_new_url: string; p_old_url: string; p_sku: string }
        Returns: undefined
      }
      search_catalog: {
        Args: { p_limit?: number; p_offset?: number; search_term: string }
        Returns: {
          entity_id: string
          entity_type: string
          image_path: string
          subtitle: string
          title: string
          total_count: number
        }[]
      }
      update_brand_active_status: { Args: { b_id: string }; Returns: undefined }
      update_category_active_status: {
        Args: { cat_id: string }
        Returns: undefined
      }
      update_product_active_status: {
        Args: { p_id: string }
        Returns: undefined
      }
    }
    Enums: {
      condition_grade:
        | 'new'
        | 'premium'
        | 'excellent'
        | 'good'
        | 'acceptable'
        | 'for_parts'
      listing_status:
        | 'draft'
        | 'active'
        | 'reserved'
        | 'sold'
        | 'returned'
        | 'archived'
      listing_type: 'standard' | 'preorder' | 'affiliate' | 'referral'
      order_status:
        | 'pending'
        | 'confirmed'
        | 'processing'
        | 'shipped'
        | 'delivered'
        | 'cancelled'
        | 'refunded'
      payment_method: 'mpesa' | 'paypal'
      promotion_type:
        | 'flash_sale'
        | 'deal'
        | 'clearance'
        | 'featured'
        | 'seasonal'
      transaction_status: 'pending' | 'completed' | 'failed'
      user_role: 'customer' | 'admin' | 'editor' | 'support'
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, 'public'>]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema['Tables'] & DefaultSchema['Views'])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Views'])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema['Tables'] &
        DefaultSchema['Views'])
    ? (DefaultSchema['Tables'] &
        DefaultSchema['Views'])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema['Tables']
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables']
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions['schema']]['Tables'][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema['Tables']
    ? DefaultSchema['Tables'][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema['Enums']
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums']
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions['schema']]['Enums'][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema['Enums']
    ? DefaultSchema['Enums'][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema['CompositeTypes']
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes']
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions['schema']]['CompositeTypes'][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema['CompositeTypes']
    ? DefaultSchema['CompositeTypes'][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      condition_grade: [
        'new',
        'premium',
        'excellent',
        'good',
        'acceptable',
        'for_parts',
      ],
      listing_status: [
        'draft',
        'active',
        'reserved',
        'sold',
        'returned',
        'archived',
      ],
      listing_type: ['standard', 'preorder', 'affiliate', 'referral'],
      order_status: [
        'pending',
        'confirmed',
        'processing',
        'shipped',
        'delivered',
        'cancelled',
        'refunded',
      ],
      payment_method: ['mpesa', 'paypal'],
      promotion_type: [
        'flash_sale',
        'deal',
        'clearance',
        'featured',
        'seasonal',
      ],
      transaction_status: ['pending', 'completed', 'failed'],
      user_role: ['customer', 'admin', 'editor', 'support'],
    },
  },
} as const
