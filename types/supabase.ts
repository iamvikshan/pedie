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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      attribute_options: {
        Row: {
          attribute_id: string
          created_at: string
          id: string
          option_value: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attribute_id: string
          created_at?: string
          id?: string
          option_value: string
          updated_at?: string
        }
        Update: {
          attribute_id?: string
          created_at?: string
          id?: string
          option_value?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "attribute_options_attribute_id_fkey"
            columns: ["attribute_id"]
            isOneToOne: false
            referencedRelation: "attributes"
            referencedColumns: ["id"]
          },
        ]
      }
      attributes: {
        Row: {
          code: string
          created_at: string
          id: string
          is_filterable: boolean
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_filterable?: boolean
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_filterable?: boolean
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      brands: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          logo: string
          name: string
          slug: string
          sort_order: number
          updated_at: string
          website: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          logo?: string
          name: string
          slug: string
          sort_order?: number
          updated_at?: string
          website?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          logo?: string
          name?: string
          slug?: string
          sort_order?: number
          updated_at?: string
          website?: string
        }
        Relationships: []
      }
      categories: {
        Row: {
          created_at: string
          description: string
          id: string
          image: string
          is_active: boolean
          name: string
          parent_id: string | null
          show_in_nav: boolean
          slug: string
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string
          id?: string
          image?: string
          is_active?: boolean
          name: string
          parent_id?: string | null
          show_in_nav?: boolean
          slug: string
          sort_order?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string
          id?: string
          image?: string
          is_active?: boolean
          name?: string
          parent_id?: string | null
          show_in_nav?: boolean
          slug?: string
          sort_order?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "vw_category_seo_jsonld"
            referencedColumns: ["category_id"]
          },
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "vw_storefront_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      collection_offers: {
        Row: {
          collection_id: string
          created_at: string
          offer_id: string
          position: number
        }
        ComputedFields: never
        Insert: {
          collection_id: string
          created_at?: string
          offer_id: string
          position?: number
        }
        Update: {
          collection_id?: string
          created_at?: string
          offer_id?: string
          position?: number
        }
        Relationships: [
          {
            foreignKeyName: "collection_offers_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_offers_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "vw_collection_seo_jsonld"
            referencedColumns: ["collection_id"]
          },
          {
            foreignKeyName: "collection_offers_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "vw_homepage_collections"
            referencedColumns: ["collection_id"]
          },
          {
            foreignKeyName: "collection_offers_collection_id_fkey"
            columns: ["collection_id"]
            isOneToOne: false
            referencedRelation: "vw_storefront_collections"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_offers_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "collection_offers_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "vw_offer_cards"
            referencedColumns: ["offer_id"]
          },
          {
            foreignKeyName: "collection_offers_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "vw_plp_base"
            referencedColumns: ["offer_id"]
          },
          {
            foreignKeyName: "collection_offers_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "vw_storefront_bag_items"
            referencedColumns: ["offer_id"]
          },
        ]
      }
      collections: {
        Row: {
          badge_kind:
            | Database["public"]["Enums"]["collection_badge_kind"]
            | null
          badge_text: string | null
          created_at: string
          description: string | null
          display_order: number
          ends_at: string | null
          id: string
          is_active: boolean
          max_items: number | null
          placement: string
          promo: Json | null
          promo_kind: Database["public"]["Enums"]["promo_kind"] | null
          slug: string
          starts_at: string | null
          title: string
          type: Database["public"]["Enums"]["collection_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          badge_kind?:
            | Database["public"]["Enums"]["collection_badge_kind"]
            | null
          badge_text?: string | null
          created_at?: string
          description?: string | null
          display_order?: number
          ends_at?: string | null
          id?: string
          is_active?: boolean
          max_items?: number | null
          placement?: string
          promo?: Json | null
          promo_kind?: Database["public"]["Enums"]["promo_kind"] | null
          slug: string
          starts_at?: string | null
          title: string
          type?: Database["public"]["Enums"]["collection_type"]
          updated_at?: string
        }
        Update: {
          badge_kind?:
            | Database["public"]["Enums"]["collection_badge_kind"]
            | null
          badge_text?: string | null
          created_at?: string
          description?: string | null
          display_order?: number
          ends_at?: string | null
          id?: string
          is_active?: boolean
          max_items?: number | null
          placement?: string
          promo?: Json | null
          promo_kind?: Database["public"]["Enums"]["promo_kind"] | null
          slug?: string
          starts_at?: string | null
          title?: string
          type?: Database["public"]["Enums"]["collection_type"]
          updated_at?: string
        }
        Relationships: []
      }
      color_dictionary: {
        Row: {
          family: string
          hex_code: string
          is_light: boolean
          name: string
        }
        ComputedFields: never
        Insert: {
          family: string
          hex_code: string
          is_light?: boolean
          name: string
        }
        Update: {
          family?: string
          hex_code?: string
          is_light?: boolean
          name?: string
        }
        Relationships: []
      }
      discounts: {
        Row: {
          created_at: string
          current_uses: number | null
          discount_code: string | null
          discount_type: string
          discount_value: number
          id: string
          is_active: boolean
          max_uses: number | null
          minimum_order_value: number | null
          name: string
          starts_at: string | null
          updated_at: string
          valid_from: string
          valid_through: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_uses?: number | null
          discount_code?: string | null
          discount_type: string
          discount_value: number
          id?: string
          is_active?: boolean
          max_uses?: number | null
          minimum_order_value?: number | null
          name: string
          starts_at?: string | null
          updated_at?: string
          valid_from?: string
          valid_through?: string | null
        }
        Update: {
          created_at?: string
          current_uses?: number | null
          discount_code?: string | null
          discount_type?: string
          discount_value?: number
          id?: string
          is_active?: boolean
          max_uses?: number | null
          minimum_order_value?: number | null
          name?: string
          starts_at?: string | null
          updated_at?: string
          valid_from?: string
          valid_through?: string | null
        }
        Relationships: []
      }
      notification_log: {
        Row: {
          attempts: number
          created_at: string
          dedupe_key: string
          id: string
          kind: Database["public"]["Enums"]["notification_kind"]
          last_attempt_at: string | null
          last_error: string | null
          order_id: string | null
          provider_message_id: string | null
          recipient: string
          resend_count: number
          resend_reserved_at: string | null
          sent_at: string | null
          status: Database["public"]["Enums"]["notification_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          dedupe_key: string
          id?: string
          kind: Database["public"]["Enums"]["notification_kind"]
          last_attempt_at?: string | null
          last_error?: string | null
          order_id?: string | null
          provider_message_id?: string | null
          recipient: string
          resend_count?: number
          resend_reserved_at?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          updated_at?: string
        }
        Update: {
          attempts?: number
          created_at?: string
          dedupe_key?: string
          id?: string
          kind?: Database["public"]["Enums"]["notification_kind"]
          last_attempt_at?: string | null
          last_error?: string | null
          order_id?: string | null
          provider_message_id?: string | null
          recipient?: string
          resend_count?: number
          resend_reserved_at?: string | null
          sent_at?: string | null
          status?: Database["public"]["Enums"]["notification_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_log_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_log_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "vw_order_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_log_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "vw_order_seo_jsonld"
            referencedColumns: ["order_id"]
          },
        ]
      }
      offer_discounts: {
        Row: {
          discount_id: string
          offer_id: string
        }
        ComputedFields: never
        Insert: {
          discount_id: string
          offer_id: string
        }
        Update: {
          discount_id?: string
          offer_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "offer_discounts_discount_id_fkey"
            columns: ["discount_id"]
            isOneToOne: false
            referencedRelation: "discounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_discounts_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offer_discounts_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "vw_offer_cards"
            referencedColumns: ["offer_id"]
          },
          {
            foreignKeyName: "offer_discounts_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "vw_plp_base"
            referencedColumns: ["offer_id"]
          },
          {
            foreignKeyName: "offer_discounts_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "vw_storefront_bag_items"
            referencedColumns: ["offer_id"]
          },
        ]
      }
      offers: {
        Row: {
          battery_health: number | null
          condition: Database["public"]["Enums"]["condition_grade"]
          created_at: string
          id: string
          images: string[]
          includes: string[]
          landed_cost: number | null
          list_price: number
          metadata: Json | null
          msrp: number | null
          offer_type: Database["public"]["Enums"]["offer_type"]
          quantity: number
          sale_price: number
          sku: string
          source: string
          source_url: string | null
          status: Database["public"]["Enums"]["offer_status"] | null
          updated_at: string
          variant_id: string
        }
        ComputedFields: never
        Insert: {
          battery_health?: number | null
          condition?: Database["public"]["Enums"]["condition_grade"]
          created_at?: string
          id?: string
          images?: string[]
          includes?: string[]
          landed_cost?: number | null
          list_price: number
          metadata?: Json | null
          msrp?: number | null
          offer_type?: Database["public"]["Enums"]["offer_type"]
          quantity?: number
          sale_price?: number
          sku: string
          source?: string
          source_url?: string | null
          status?: Database["public"]["Enums"]["offer_status"] | null
          updated_at?: string
          variant_id: string
        }
        Update: {
          battery_health?: number | null
          condition?: Database["public"]["Enums"]["condition_grade"]
          created_at?: string
          id?: string
          images?: string[]
          includes?: string[]
          landed_cost?: number | null
          list_price?: number
          metadata?: Json | null
          msrp?: number | null
          offer_type?: Database["public"]["Enums"]["offer_type"]
          quantity?: number
          sale_price?: number
          sku?: string
          source?: string
          source_url?: string | null
          status?: Database["public"]["Enums"]["offer_status"] | null
          updated_at?: string
          variant_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "offers_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "offers_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "vw_storefront_bag_items"
            referencedColumns: ["product_variant_id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          offer_id: string
          order_id: string
          product_name: string | null
          quantity: number
          sku: string | null
          total_price: number | null
          unit_price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          offer_id: string
          order_id: string
          product_name?: string | null
          quantity: number
          sku?: string | null
          total_price?: never
          unit_price?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          offer_id?: string
          order_id?: string
          product_name?: string | null
          quantity?: number
          sku?: string | null
          total_price?: never
          unit_price?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_items_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "vw_offer_cards"
            referencedColumns: ["offer_id"]
          },
          {
            foreignKeyName: "order_items_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "vw_plp_base"
            referencedColumns: ["offer_id"]
          },
          {
            foreignKeyName: "order_items_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "vw_storefront_bag_items"
            referencedColumns: ["offer_id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "vw_order_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "vw_order_seo_jsonld"
            referencedColumns: ["order_id"]
          },
        ]
      }
      orders: {
        Row: {
          amount_due_now: number
          bag_type: Database["public"]["Enums"]["bag_type"]
          balance_due: number
          billing_address: Json | null
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          currency: string
          discount_amount: number
          discount_code: string | null
          discount_id: string | null
          expires_at: string | null
          gateway_amount: number | null
          gateway_currency: string | null
          id: string
          kes_usd_rate: number | null
          order_number: string | null
          settled_attempt_id: string | null
          shipping_address: Json | null
          shipping_amount: number
          sid: string | null
          status: Database["public"]["Enums"]["order_status"]
          stock_restored_at: string | null
          subtotal_amount: number
          total_amount: number
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_due_now?: number
          bag_type?: Database["public"]["Enums"]["bag_type"]
          balance_due?: number
          billing_address?: Json | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          currency?: string
          discount_amount?: number
          discount_code?: string | null
          discount_id?: string | null
          expires_at?: string | null
          gateway_amount?: never
          gateway_currency?: string | null
          id?: string
          kes_usd_rate?: number | null
          order_number?: string | null
          settled_attempt_id?: string | null
          shipping_address?: Json | null
          shipping_amount?: number
          sid?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          stock_restored_at?: string | null
          subtotal_amount?: number
          total_amount?: number
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          amount_due_now?: number
          bag_type?: Database["public"]["Enums"]["bag_type"]
          balance_due?: number
          billing_address?: Json | null
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          currency?: string
          discount_amount?: number
          discount_code?: string | null
          discount_id?: string | null
          expires_at?: string | null
          gateway_amount?: never
          gateway_currency?: string | null
          id?: string
          kes_usd_rate?: number | null
          order_number?: string | null
          settled_attempt_id?: string | null
          shipping_address?: Json | null
          shipping_amount?: number
          sid?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          stock_restored_at?: string | null
          subtotal_amount?: number
          total_amount?: number
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "orders_discount_id_fkey"
            columns: ["discount_id"]
            isOneToOne: false
            referencedRelation: "discounts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_settled_attempt_id_fkey"
            columns: ["settled_attempt_id"]
            isOneToOne: false
            referencedRelation: "payment_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "vw_order_receipts"
            referencedColumns: ["customer_id"]
          },
        ]
      }
      payment_attempts: {
        Row: {
          amount: number
          collected_amount: number | null
          created_at: string
          currency: string
          gateway_tx_id: string | null
          id: string
          method: Database["public"]["Enums"]["payment_method"]
          order_id: string
          raw_payload: Json | null
          receipt_number: string | null
          refund_required_at: string | null
          status: Database["public"]["Enums"]["payment_attempt_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          collected_amount?: number | null
          created_at?: string
          currency: string
          gateway_tx_id?: string | null
          id?: string
          method: Database["public"]["Enums"]["payment_method"]
          order_id: string
          raw_payload?: Json | null
          receipt_number?: string | null
          refund_required_at?: string | null
          status?: Database["public"]["Enums"]["payment_attempt_status"]
          updated_at?: string
        }
        Update: {
          amount?: number
          collected_amount?: number | null
          created_at?: string
          currency?: string
          gateway_tx_id?: string | null
          id?: string
          method?: Database["public"]["Enums"]["payment_method"]
          order_id?: string
          raw_payload?: Json | null
          receipt_number?: string | null
          refund_required_at?: string | null
          status?: Database["public"]["Enums"]["payment_attempt_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_attempts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_attempts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "vw_order_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_attempts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "vw_order_seo_jsonld"
            referencedColumns: ["order_id"]
          },
        ]
      }
      payment_outbox: {
        Row: {
          attempt_id: string | null
          attempts: number
          created_at: string
          event_type: string
          id: string
          last_error: string | null
          next_attempt_at: string
          order_id: string
          payload: Json | null
          processed_at: string | null
          status: Database["public"]["Enums"]["outbox_status"]
        }
        ComputedFields: never
        Insert: {
          attempt_id?: string | null
          attempts?: number
          created_at?: string
          event_type: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          order_id: string
          payload?: Json | null
          processed_at?: string | null
          status?: Database["public"]["Enums"]["outbox_status"]
        }
        Update: {
          attempt_id?: string | null
          attempts?: number
          created_at?: string
          event_type?: string
          id?: string
          last_error?: string | null
          next_attempt_at?: string
          order_id?: string
          payload?: Json | null
          processed_at?: string | null
          status?: Database["public"]["Enums"]["outbox_status"]
        }
        Relationships: [
          {
            foreignKeyName: "payment_outbox_attempt_id_fkey"
            columns: ["attempt_id"]
            isOneToOne: false
            referencedRelation: "payment_attempts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_outbox_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_outbox_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "vw_order_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payment_outbox_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "vw_order_seo_jsonld"
            referencedColumns: ["order_id"]
          },
        ]
      }
      postal_addresses: {
        Row: {
          address_type: string
          alternative_phone: string
          building_name: string
          city_or_town: string
          county: string
          created_at: string
          estate_or_suburb: string
          house_or_office_number: string
          id: string
          is_default: boolean
          landmark: string
          recipient_name: string
          recipient_phone: string
          road_or_street: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          address_type?: string
          alternative_phone?: string
          building_name: string
          city_or_town: string
          county: string
          created_at?: string
          estate_or_suburb: string
          house_or_office_number: string
          id?: string
          is_default?: boolean
          landmark: string
          recipient_name: string
          recipient_phone: string
          road_or_street?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          address_type?: string
          alternative_phone?: string
          building_name?: string
          city_or_town?: string
          county?: string
          created_at?: string
          estate_or_suburb?: string
          house_or_office_number?: string
          id?: string
          is_default?: boolean
          landmark?: string
          recipient_name?: string
          recipient_phone?: string
          road_or_street?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "postal_addresses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "postal_addresses_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "vw_order_receipts"
            referencedColumns: ["customer_id"]
          },
        ]
      }
      product_attribute_values: {
        Row: {
          attribute_id: string
          created_at: string
          id: string
          option_id: string | null
          product_id: string
          text_value: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attribute_id: string
          created_at?: string
          id?: string
          option_id?: string | null
          product_id: string
          text_value?: string | null
          updated_at?: string
        }
        Update: {
          attribute_id?: string
          created_at?: string
          id?: string
          option_id?: string | null
          product_id?: string
          text_value?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "fk_product_attribute_values_composite"
            columns: ["attribute_id", "option_id"]
            isOneToOne: false
            referencedRelation: "attribute_options"
            referencedColumns: ["attribute_id", "id"]
          },
          {
            foreignKeyName: "product_attribute_values_attribute_id_fkey"
            columns: ["attribute_id"]
            isOneToOne: false
            referencedRelation: "attributes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_attribute_values_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_attribute_values_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_offer_cards"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_attribute_values_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_plp_base"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_attribute_values_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_product_seo_jsonld"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_attribute_values_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_sitemap_products"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_attribute_values_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_storefront_bag_items"
            referencedColumns: ["product_id"]
          },
        ]
      }
      product_categories: {
        Row: {
          category_id: string
          is_primary: boolean
          product_id: string
        }
        ComputedFields: never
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
            foreignKeyName: "product_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "vw_category_seo_jsonld"
            referencedColumns: ["category_id"]
          },
          {
            foreignKeyName: "product_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "vw_storefront_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_categories_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_categories_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_offer_cards"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_categories_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_plp_base"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_categories_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_product_seo_jsonld"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_categories_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_sitemap_products"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_categories_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_storefront_bag_items"
            referencedColumns: ["product_id"]
          },
        ]
      }
      product_variants: {
        Row: {
          color: string
          created_at: string
          id: string
          images: string[]
          is_active: boolean
          name: string
          product_id: string
          seo_description: string | null
          seo_title: string | null
          slug: string
          storage: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          images?: string[]
          is_active?: boolean
          name: string
          product_id: string
          seo_description?: string | null
          seo_title?: string | null
          slug: string
          storage?: string
          updated_at?: string
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          images?: string[]
          is_active?: boolean
          name?: string
          product_id?: string
          seo_description?: string | null
          seo_title?: string | null
          slug?: string
          storage?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_color_fkey"
            columns: ["color"]
            isOneToOne: false
            referencedRelation: "color_dictionary"
            referencedColumns: ["name"]
          },
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_offer_cards"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_plp_base"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_product_seo_jsonld"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_sitemap_products"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_storefront_bag_items"
            referencedColumns: ["product_id"]
          },
        ]
      }
      products: {
        Row: {
          average_rating: number
          brand_id: string
          created_at: string
          description: string
          embedding: string | null
          fts: unknown
          id: string
          image: string
          is_active: boolean
          name: string
          review_count: number
          slug: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          average_rating?: number
          brand_id: string
          created_at?: string
          description?: string
          embedding?: string | null
          fts?: never
          id?: string
          image?: string
          is_active?: boolean
          name: string
          review_count?: number
          slug: string
          updated_at?: string
        }
        Update: {
          average_rating?: number
          brand_id?: string
          created_at?: string
          description?: string
          embedding?: string | null
          fts?: never
          id?: string
          image?: string
          is_active?: boolean
          name?: string
          review_count?: number
          slug?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_brand_id_fkey"
            columns: ["brand_id"]
            isOneToOne: false
            referencedRelation: "brands"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string
          created_at: string
          email: string
          first_name: string
          id: string
          is_active: boolean
          last_login_at: string | null
          last_name: string
          phone: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string
          created_at?: string
          email?: string
          first_name?: string
          id: string
          is_active?: boolean
          last_login_at?: string | null
          last_name?: string
          phone?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string
          created_at?: string
          email?: string
          first_name?: string
          id?: string
          is_active?: boolean
          last_login_at?: string | null
          last_name?: string
          phone?: string
          updated_at?: string
        }
        Relationships: []
      }
      reviews: {
        Row: {
          body: string | null
          created_at: string
          id: string
          product_id: string
          rating: number
          status: string
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          created_at?: string
          id?: string
          product_id: string
          rating: number
          status?: string
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          id?: string
          product_id?: string
          rating?: number
          status?: string
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_offer_cards"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_plp_base"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_product_seo_jsonld"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_sitemap_products"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_storefront_bag_items"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "vw_order_receipts"
            referencedColumns: ["customer_id"]
          },
        ]
      }
      role_landing: {
        Row: {
          path: string
          role: Database["public"]["Enums"]["staff_role"]
        }
        ComputedFields: never
        Insert: {
          path: string
          role: Database["public"]["Enums"]["staff_role"]
        }
        Update: {
          path?: string
          role?: Database["public"]["Enums"]["staff_role"]
        }
        Relationships: []
      }
      role_permissions: {
        Row: {
          permission: string
          role: Database["public"]["Enums"]["staff_role"]
        }
        ComputedFields: never
        Insert: {
          permission: string
          role: Database["public"]["Enums"]["staff_role"]
        }
        Update: {
          permission?: string
          role?: Database["public"]["Enums"]["staff_role"]
        }
        Relationships: []
      }
      staff_members: {
        Row: {
          created_at: string
          created_by: string | null
          is_active: boolean
          role: Database["public"]["Enums"]["staff_role"]
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          is_active?: boolean
          role: Database["public"]["Enums"]["staff_role"]
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          is_active?: boolean
          role?: Database["public"]["Enums"]["staff_role"]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      store_config: {
        Row: {
          description: string | null
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          description?: string | null
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          description?: string | null
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      unmatched_mpesa_callbacks: {
        Row: {
          amount: number | null
          checkout_request_id: string
          created_at: string
          raw_payload: Json | null
          receipt_number: string | null
          resolved_at: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          checkout_request_id: string
          created_at?: string
          raw_payload?: Json | null
          receipt_number?: string | null
          resolved_at?: string | null
        }
        Update: {
          amount?: number | null
          checkout_request_id?: string
          created_at?: string
          raw_payload?: Json | null
          receipt_number?: string | null
          resolved_at?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      vw_bag_totals: {
        Row: {
          amount_due_now: number | null
          bag_type: Database["public"]["Enums"]["bag_type"] | null
          balance_due: number | null
          discount_total: number | null
          gateway_amount: number | null
          gateway_currency: string | null
          kes_usd_rate: number | null
          order_id: string | null
          shipping_cost: number | null
          sid: string | null
          subtotal: number | null
          total: number | null
          user_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_category_seo_jsonld: {
        Row: {
          category_id: string | null
          category_slug: string | null
          jsonld: Json | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_collection_members: {
        Row: {
          collection_id: string | null
          offer_id: string | null
          position: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_collection_seo_jsonld: {
        Row: {
          collection_id: string | null
          collection_slug: string | null
          jsonld: Json | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_global_seo_jsonld: {
        Row: {
          jsonld: Json | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_homepage_collections: {
        Row: {
          badge_kind:
            | Database["public"]["Enums"]["collection_badge_kind"]
            | null
          badge_text: string | null
          collection_id: string | null
          display_order: number | null
          ends_at: string | null
          has_timer: boolean | null
          items: Json | null
          promo: Json | null
          promo_kind: Database["public"]["Enums"]["promo_kind"] | null
          shown_count: number | null
          slug: string | null
          subtitle: string | null
          title: string | null
          total_count: number | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_offer_cards: {
        Row: {
          availability_label: string | null
          badge_kind:
            | Database["public"]["Enums"]["collection_badge_kind"]
            | null
          badge_label: string | null
          brand_name: string | null
          brand_slug: string | null
          can_purchase: boolean | null
          category_name: string | null
          category_slug: string | null
          color: string | null
          condition_grade: Database["public"]["Enums"]["condition_grade"] | null
          discount_pct: number | null
          image_url: string | null
          is_representative: boolean | null
          list_price: number | null
          market_saving_pct: number | null
          msrp: number | null
          offer_count: number | null
          offer_created_at: string | null
          offer_id: string | null
          offer_type: Database["public"]["Enums"]["offer_type"] | null
          price_max: number | null
          price_min: number | null
          product_id: string | null
          product_name: string | null
          product_slug: string | null
          quantity: number | null
          sale_price: number | null
          sku: string | null
          source: string | null
          source_url: string | null
          storage: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "product_variants_color_fkey"
            columns: ["color"]
            isOneToOne: false
            referencedRelation: "color_dictionary"
            referencedColumns: ["name"]
          },
        ]
      }
      vw_order_items: {
        Row: {
          id: string | null
          offer_id: string | null
          offer_images: string[] | null
          order_id: string | null
          order_quantity: number | null
          product_name: string | null
          sku: string | null
          total_price: number | null
          unit_price: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "order_items_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "offers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "vw_offer_cards"
            referencedColumns: ["offer_id"]
          },
          {
            foreignKeyName: "order_items_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "vw_plp_base"
            referencedColumns: ["offer_id"]
          },
          {
            foreignKeyName: "order_items_offer_id_fkey"
            columns: ["offer_id"]
            isOneToOne: false
            referencedRelation: "vw_storefront_bag_items"
            referencedColumns: ["offer_id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "vw_order_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "vw_order_seo_jsonld"
            referencedColumns: ["order_id"]
          },
        ]
      }
      vw_order_receipts: {
        Row: {
          amount_due_now: number | null
          bag_type: Database["public"]["Enums"]["bag_type"] | null
          balance_due: number | null
          billing_address: Json | null
          created_at: string | null
          customer_avatar_url: string | null
          customer_email: string | null
          customer_first_name: string | null
          customer_id: string | null
          customer_last_name: string | null
          customer_phone: string | null
          discount_code: string | null
          discount_value: number | null
          gateway_tx_id: string | null
          id: string | null
          order_number: string | null
          payment_method: Database["public"]["Enums"]["payment_method"] | null
          receipt_number: string | null
          shipping_address: Json | null
          shipping_cost: number | null
          status: Database["public"]["Enums"]["order_status"] | null
          subtotal: number | null
          total_due: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_order_seo_jsonld: {
        Row: {
          jsonld: Json | null
          order_id: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_plp_base: {
        Row: {
          availability_label: string | null
          brand_name: string | null
          brand_slug: string | null
          can_purchase: boolean | null
          category_name: string | null
          category_slug: string | null
          color: string | null
          condition_grade: Database["public"]["Enums"]["condition_grade"] | null
          discount_pct: number | null
          image_url: string | null
          list_price: number | null
          market_saving_pct: number | null
          msrp: number | null
          offer_created_at: string | null
          offer_id: string | null
          offer_type: Database["public"]["Enums"]["offer_type"] | null
          product_id: string | null
          product_name: string | null
          product_slug: string | null
          quantity: number | null
          sale_price: number | null
          sku: string | null
          source: string | null
          source_url: string | null
          storage: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "product_variants_color_fkey"
            columns: ["color"]
            isOneToOne: false
            referencedRelation: "color_dictionary"
            referencedColumns: ["name"]
          },
        ]
      }
      vw_product_reviews_stats: {
        Row: {
          average_rating: number | null
          product_id: string | null
          total_reviews: number | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_offer_cards"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_plp_base"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_product_seo_jsonld"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_sitemap_products"
            referencedColumns: ["product_id"]
          },
          {
            foreignKeyName: "reviews_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "vw_storefront_bag_items"
            referencedColumns: ["product_id"]
          },
        ]
      }
      vw_product_seo_jsonld: {
        Row: {
          jsonld: Json | null
          product_id: string | null
          product_slug: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_sitemap_products: {
        Row: {
          product_id: string | null
          product_slug: string | null
        }
        ComputedFields: never
        Relationships: []
      }
      vw_storefront_bag_items: {
        Row: {
          added_at: string | null
          brand_name: string | null
          brand_slug: string | null
          category_name: string | null
          category_slug: string | null
          color: string | null
          condition: Database["public"]["Enums"]["condition_grade"] | null
          item_updated_at: string | null
          list_price: number | null
          msrp: number | null
          offer_id: string | null
          offer_images: string[] | null
          offer_type: Database["public"]["Enums"]["offer_type"] | null
          order_id: string | null
          order_item_id: string | null
          product_id: string | null
          product_slug: string | null
          product_variant_id: string | null
          product_variant_name: string | null
          product_variant_slug: string | null
          quantity: number | null
          sale_price: number | null
          sku: string | null
          storage: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "vw_order_receipts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "vw_order_seo_jsonld"
            referencedColumns: ["order_id"]
          },
          {
            foreignKeyName: "product_variants_color_fkey"
            columns: ["color"]
            isOneToOne: false
            referencedRelation: "color_dictionary"
            referencedColumns: ["name"]
          },
        ]
      }
      vw_storefront_categories: {
        Row: {
          created_at: string | null
          description: string | null
          id: string | null
          image: string | null
          is_active: boolean | null
          name: string | null
          parent_id: string | null
          show_in_nav: boolean | null
          slug: string | null
          sort_order: number | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          description?: string | null
          id?: string | null
          image?: never
          is_active?: boolean | null
          name?: string | null
          parent_id?: string | null
          show_in_nav?: boolean | null
          slug?: string | null
          sort_order?: number | null
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          id?: string | null
          image?: never
          is_active?: boolean | null
          name?: string | null
          parent_id?: string | null
          show_in_nav?: boolean | null
          slug?: string | null
          sort_order?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "vw_category_seo_jsonld"
            referencedColumns: ["category_id"]
          },
          {
            foreignKeyName: "categories_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "vw_storefront_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      vw_storefront_collections: {
        Row: {
          badge_kind:
            | Database["public"]["Enums"]["collection_badge_kind"]
            | null
          badge_text: string | null
          created_at: string | null
          description: string | null
          display_order: number | null
          ends_at: string | null
          has_timer: boolean | null
          id: string | null
          is_active: boolean | null
          max_items: number | null
          placement: string | null
          promo: Json | null
          promo_kind: Database["public"]["Enums"]["promo_kind"] | null
          slug: string | null
          starts_at: string | null
          title: string | null
          type: Database["public"]["Enums"]["collection_type"] | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          badge_kind?:
            | Database["public"]["Enums"]["collection_badge_kind"]
            | null
          badge_text?: string | null
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          ends_at?: string | null
          has_timer?: never
          id?: string | null
          is_active?: boolean | null
          max_items?: number | null
          placement?: string | null
          promo?: Json | null
          promo_kind?: Database["public"]["Enums"]["promo_kind"] | null
          slug?: string | null
          starts_at?: string | null
          title?: string | null
          type?: Database["public"]["Enums"]["collection_type"] | null
          updated_at?: string | null
        }
        Update: {
          badge_kind?:
            | Database["public"]["Enums"]["collection_badge_kind"]
            | null
          badge_text?: string | null
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          ends_at?: string | null
          has_timer?: never
          id?: string | null
          is_active?: boolean | null
          max_items?: number | null
          placement?: string | null
          promo?: Json | null
          promo_kind?: Database["public"]["Enums"]["promo_kind"] | null
          slug?: string | null
          starts_at?: string | null
          title?: string | null
          type?: Database["public"]["Enums"]["collection_type"] | null
          updated_at?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      add_offer_to_bag: {
        Args: {
          p_offer_id: string
          p_quantity?: number
          p_session_id?: string
          p_user_id?: string
        }
        Returns: Json
      }
      add_to_bag: {
        Args: {
          p_offer_id: string
          p_order_id: string
          p_quantity?: number
          p_session_id?: string
        }
        Returns: undefined
      }
      apply_bag_coupon: {
        Args: { p_code: string; p_order_id: string; p_session_id?: string }
        Returns: undefined
      }
      asset_url: { Args: { p_key: string }; Returns: string }
      asset_urls: { Args: { p_keys: string[] }; Returns: string[] }
      authorize: { Args: { p_permission: string }; Returns: boolean }
      checkout_bag: {
        Args: { p_order_id: string; p_session_id?: string }
        Returns: string
      }
      claim_guest_orders: {
        Args: { p_session_id: string; p_user_id: string }
        Returns: number
      }
      claim_payment_outbox: {
        Args: { p_limit?: number }
        Returns: {
          attempt_id: string | null
          attempts: number
          created_at: string
          event_type: string
          id: string
          last_error: string | null
          next_attempt_at: string
          order_id: string
          payload: Json | null
          processed_at: string | null
          status: Database["public"]["Enums"]["outbox_status"]
        }[]
        SetofOptions: {
          from: "*"
          to: "payment_outbox"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      collection_product_ids: {
        Args: { p_collection_slug: string }
        Returns: string[]
      }
      complete_payment_attempt: {
        Args: { p_attempt_id: string; p_gateway_tx_id: string }
        Returns: undefined
      }
      compute_variant_slug: {
        Args: { p_color: string; p_parent_slug: string; p_storage: string }
        Returns: string
      }
      condition_rank: {
        Args: { p_condition: Database["public"]["Enums"]["condition_grade"] }
        Returns: number
      }
      current_staff_role: {
        Args: Record<PropertyKey, never>
        Returns: Database["public"]["Enums"]["staff_role"]
      }
      custom_access_token_hook: { Args: { event: Json }; Returns: Json }
      email_has_account: { Args: { p_email: string }; Returns: boolean }
      expire_stale_payment_due_orders: {
        Args: { p_interval_minutes?: number }
        Returns: number
      }
      fail_payment_attempt: {
        Args: { p_attempt_id: string; p_raw_payload?: Json }
        Returns: undefined
      }
      gen_random_uuid_v7: { Args: Record<PropertyKey, never>; Returns: string }
      get_bag_siblings: {
        Args: { p_limit?: number; p_order_id: string; p_session_id?: string }
        Returns: Json
      }
      get_category_breadcrumb_cte: {
        Args: { p_slug: string }
        Returns: {
          name: string
          slug: string
        }[]
      }
      get_deposit_rate: { Args: { p_price: number }; Returns: number }
      get_facet_counts: {
        Args: {
          p_attributes?: Json
          p_category_slug?: string
          p_collection_slug?: string
          p_conditions?: string[]
          p_filter_brands?: string[]
          p_filter_categories?: string[]
          p_filter_colors?: string[]
          p_has_discount?: boolean
          p_price_max?: number
          p_price_min?: number
          p_search_query?: string
          p_storage?: string[]
        }
        Returns: Json
      }
      get_filtered_products: {
        Args: {
          p_attributes?: Json
          p_category_slug?: string
          p_collection_slug?: string
          p_conditions?: string[]
          p_filter_brands?: string[]
          p_filter_categories?: string[]
          p_filter_colors?: string[]
          p_has_discount?: boolean
          p_limit?: number
          p_offset?: number
          p_price_max?: number
          p_price_min?: number
          p_search_query?: string
          p_sort?: string
          p_storage?: string[]
        }
        Returns: {
          availability_label: string | null
          badge_kind:
            | Database["public"]["Enums"]["collection_badge_kind"]
            | null
          badge_label: string | null
          brand_name: string | null
          brand_slug: string | null
          can_purchase: boolean | null
          category_name: string | null
          category_slug: string | null
          color: string | null
          condition_grade: Database["public"]["Enums"]["condition_grade"] | null
          discount_pct: number | null
          image_url: string | null
          is_representative: boolean | null
          list_price: number | null
          market_saving_pct: number | null
          msrp: number | null
          offer_count: number | null
          offer_created_at: string | null
          offer_id: string | null
          offer_type: Database["public"]["Enums"]["offer_type"] | null
          price_max: number | null
          price_min: number | null
          product_id: string | null
          product_name: string | null
          product_slug: string | null
          quantity: number | null
          sale_price: number | null
          sku: string | null
          source: string | null
          source_url: string | null
          storage: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "vw_offer_cards"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_offer_siblings: {
        Args: { p_limit?: number; p_offer_id: string; p_session_id?: string }
        Returns: Json
      }
      get_or_create_bag: {
        Args: {
          p_bag_type?: Database["public"]["Enums"]["bag_type"]
          p_session_id?: string
          p_user_id?: string
        }
        Returns: {
          is_new: boolean
          order_id: string
          status: Database["public"]["Enums"]["order_status"]
        }[]
      }
      get_pdp_data: { Args: { p_slug: string }; Returns: Json }
      get_related_offer_cards: {
        Args: {
          p_category_slug: string
          p_exclude_slug?: string
          p_limit?: number
        }
        Returns: {
          availability_label: string | null
          badge_kind:
            | Database["public"]["Enums"]["collection_badge_kind"]
            | null
          badge_label: string | null
          brand_name: string | null
          brand_slug: string | null
          can_purchase: boolean | null
          category_name: string | null
          category_slug: string | null
          color: string | null
          condition_grade: Database["public"]["Enums"]["condition_grade"] | null
          discount_pct: number | null
          image_url: string | null
          is_representative: boolean | null
          list_price: number | null
          market_saving_pct: number | null
          msrp: number | null
          offer_count: number | null
          offer_created_at: string | null
          offer_id: string | null
          offer_type: Database["public"]["Enums"]["offer_type"] | null
          price_max: number | null
          price_min: number | null
          product_id: string | null
          product_name: string | null
          product_slug: string | null
          quantity: number | null
          sale_price: number | null
          sku: string | null
          source: string | null
          source_url: string | null
          storage: string | null
        }[]
        SetofOptions: {
          from: "*"
          to: "vw_offer_cards"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      get_search_suggestions: {
        Args: { p_query: string }
        Returns: {
          id: string
          image: string
          name: string
          slug: string
        }[]
      }
      get_top_brands: {
        Args: { limit_count?: number }
        Returns: {
          created_at: string
          id: string
          is_active: boolean
          logo: string
          name: string
          slug: string
          sort_order: number
          updated_at: string
          website: string
        }[]
      }
      init_payment_attempt: {
        Args: {
          p_amount: number
          p_currency: string
          p_method: Database["public"]["Enums"]["payment_method"]
          p_order_id: string
        }
        Returns: string
      }
      offer_image_urls: {
        Args: {
          p_offer_images: string[]
          p_product_image: string
          p_variant_images: string[]
        }
        Returns: string[]
      }
      offer_is_listable: {
        Args: {
          p_offer_type: Database["public"]["Enums"]["offer_type"]
          p_quantity: number
          p_status: Database["public"]["Enums"]["offer_status"]
        }
        Returns: boolean
      }
      post_auth_landing: { Args: Record<PropertyKey, never>; Returns: string }
      record_unmatched_mpesa_callback: {
        Args: {
          p_amount?: number
          p_checkout_request_id: string
          p_raw_payload?: Json
          p_receipt_number?: string
        }
        Returns: undefined
      }
      release_receipt_resend: {
        Args: { p_order_id: string; p_reservation_token: string }
        Returns: undefined
      }
      remove_bag_item: {
        Args: { p_order_item_id: string; p_session_id?: string }
        Returns: Json
      }
      reserve_receipt_resend: {
        Args: {
          p_cooldown_seconds?: number
          p_max_resends?: number
          p_order_id: string
          p_recipient: string
        }
        Returns: {
          allowed: boolean
          reason: string
          reservation_token: string | null
          retry_after_seconds: number | null
        }[]
      }
      session_id: { Args: Record<PropertyKey, never>; Returns: string }
      set_order_status: {
        Args: {
          p_order_id: string
          p_status: Database["public"]["Enums"]["order_status"]
        }
        Returns: undefined
      }
      settle_payment_attempt: {
        Args: {
          p_collected_amount?: number
          p_force_quarantine?: boolean
          p_gateway_tx_id: string
          p_method: Database["public"]["Enums"]["payment_method"]
          p_order_id?: string
          p_raw_payload?: Json
          p_receipt_number?: string
          p_verified_order_binding?: boolean
        }
        Returns: {
          order_status: Database["public"]["Enums"]["order_status"]
          outcome: string
          settled_attempt_id: string
          settled_order_id: string
        }[]
      }
      url_encode: { Args: { p_input: string }; Returns: string }
      whatsapp_offer_url: {
        Args: {
          p_product_name: string
          p_sku: string
          p_slug: string
          p_variant: string
        }
        Returns: string
      }
    }
    Enums: {
      bag_type: "standard" | "preorder"
      collection_badge_kind: "hot" | "new" | "sale"
      collection_type:
        | "manual"
        | "newest"
        | "most_wishlisted"
        | "market_savings"
      condition_grade:
        | "brand new"
        | "premium"
        | "excellent"
        | "good"
        | "acceptable"
        | "for_parts"
      notification_kind:
        | "payment_confirmation"
        | "welcome"
        | "shipping_update"
        | "delivery_confirmation"
        | "order_cancelled"
        | "refund_confirmation"
      notification_status: "pending" | "sent" | "failed"
      offer_status:
        | "draft"
        | "active"
        | "reserved"
        | "sold"
        | "returned"
        | "archived"
        | "inactive"
      offer_type: "standard" | "preorder" | "affiliate" | "offsite"
      order_status:
        | "bag"
        | "abandoned"
        | "payment_due"
        | "processing"
        | "fulfilled"
        | "cancelled"
        | "refunded"
        | "paid_refund_required"
      outbox_status: "pending" | "processing" | "sent" | "failed"
      payment_attempt_status:
        | "initiated"
        | "pending_gateway"
        | "succeeded"
        | "failed"
        | "superseded"
        | "expired"
      payment_method: "mpesa" | "paypal"
      promo_kind: "collection" | "promise" | "deal"
      staff_role:
        | "owner"
        | "manager"
        | "ops"
        | "finance"
        | "inspector"
        | "dispatch"
        | "viewer"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      bag_type: ["standard", "preorder"],
      collection_badge_kind: ["hot", "new", "sale"],
      collection_type: [
        "manual",
        "newest",
        "most_wishlisted",
        "market_savings",
      ],
      condition_grade: [
        "brand new",
        "premium",
        "excellent",
        "good",
        "acceptable",
        "for_parts",
      ],
      notification_kind: [
        "payment_confirmation",
        "welcome",
        "shipping_update",
        "delivery_confirmation",
        "order_cancelled",
        "refund_confirmation",
      ],
      notification_status: ["pending", "sent", "failed"],
      offer_status: [
        "draft",
        "active",
        "reserved",
        "sold",
        "returned",
        "archived",
        "inactive",
      ],
      offer_type: ["standard", "preorder", "affiliate", "offsite"],
      order_status: [
        "bag",
        "abandoned",
        "payment_due",
        "processing",
        "fulfilled",
        "cancelled",
        "refunded",
        "paid_refund_required",
      ],
      outbox_status: ["pending", "processing", "sent", "failed"],
      payment_attempt_status: [
        "initiated",
        "pending_gateway",
        "succeeded",
        "failed",
        "superseded",
        "expired",
      ],
      payment_method: ["mpesa", "paypal"],
      promo_kind: ["collection", "promise", "deal"],
      staff_role: [
        "owner",
        "manager",
        "ops",
        "finance",
        "inspector",
        "dispatch",
        "viewer",
      ],
    },
  },
} as const
