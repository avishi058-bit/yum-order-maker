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
      blocked_customer_names: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          name: string
          normalized: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
          normalized: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
          normalized?: string
        }
        Relationships: []
      }
      blocked_ips: {
        Row: {
          blocked_at: string
          blocked_by: string | null
          expires_at: string | null
          id: string
          ip_address: string
          is_pattern: boolean
          reason: string
        }
        ComputedFields: never
        Insert: {
          blocked_at?: string
          blocked_by?: string | null
          expires_at?: string | null
          id?: string
          ip_address: string
          is_pattern?: boolean
          reason: string
        }
        Update: {
          blocked_at?: string
          blocked_by?: string | null
          expires_at?: string | null
          id?: string
          ip_address?: string
          is_pattern?: boolean
          reason?: string
        }
        Relationships: []
      }
      blocked_phones: {
        Row: {
          blocked_at: string
          blocked_by: string | null
          id: string
          phone: string
          reason: string
        }
        ComputedFields: never
        Insert: {
          blocked_at?: string
          blocked_by?: string | null
          id?: string
          phone: string
          reason: string
        }
        Update: {
          blocked_at?: string
          blocked_by?: string | null
          id?: string
          phone?: string
          reason?: string
        }
        Relationships: []
      }
      business_private_settings: {
        Row: {
          business_signature: string | null
          id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_signature?: string | null
          id?: number
          updated_at?: string
        }
        Update: {
          business_signature?: string | null
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      caspit_import_keys: {
        Row: {
          created_at: string
          created_by: string
          expires_at: string
          key: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by: string
          expires_at?: string
          key?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          expires_at?: string
          key?: string
        }
        Relationships: []
      }
      caspit_sales: {
        Row: {
          amount: number
          cashier_name: string | null
          caspit_id: number
          customer_name: string | null
          customer_phone: string | null
          discount: number | null
          doc_type: string | null
          imported_at: string
          imported_by: string | null
          invoice_number: number | null
          invoice_type: number | null
          items: NonNullable<Json>
          order_number: number | null
          payments: NonNullable<Json>
          pos_number: string | null
          remarks: string | null
          sold_at: string
          source: string
          status: string | null
          vat_rate: number | null
          vatable_amount: number | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          cashier_name?: string | null
          caspit_id: number
          customer_name?: string | null
          customer_phone?: string | null
          discount?: number | null
          doc_type?: string | null
          imported_at?: string
          imported_by?: string | null
          invoice_number?: number | null
          invoice_type?: number | null
          items?: NonNullable<Json>
          order_number?: number | null
          payments?: NonNullable<Json>
          pos_number?: string | null
          remarks?: string | null
          sold_at: string
          source?: string
          status?: string | null
          vat_rate?: number | null
          vatable_amount?: number | null
        }
        Update: {
          amount?: number
          cashier_name?: string | null
          caspit_id?: number
          customer_name?: string | null
          customer_phone?: string | null
          discount?: number | null
          doc_type?: string | null
          imported_at?: string
          imported_by?: string | null
          invoice_number?: number | null
          invoice_type?: number | null
          items?: NonNullable<Json>
          order_number?: number | null
          payments?: NonNullable<Json>
          pos_number?: string | null
          remarks?: string | null
          sold_at?: string
          source?: string
          status?: string | null
          vat_rate?: number | null
          vatable_amount?: number | null
        }
        Relationships: []
      }
      consent_events: {
        Row: {
          action: string
          consent_text: string | null
          consent_text_version: string | null
          consent_type: string
          created_at: string
          customer_id: string | null
          customer_name: string | null
          id: string
          ip_address: string | null
          item_ref: string | null
          method: string | null
          order_id: string | null
          phone: string | null
          source: string | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          consent_text?: string | null
          consent_text_version?: string | null
          consent_type: string
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          ip_address?: string | null
          item_ref?: string | null
          method?: string | null
          order_id?: string | null
          phone?: string | null
          source?: string | null
          user_agent?: string | null
        }
        Update: {
          action?: string
          consent_text?: string | null
          consent_text_version?: string | null
          consent_type?: string
          created_at?: string
          customer_id?: string | null
          customer_name?: string | null
          id?: string
          ip_address?: string | null
          item_ref?: string | null
          method?: string | null
          order_id?: string | null
          phone?: string | null
          source?: string | null
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "consent_events_customer_id_fkey"
            columns: ["customer_id"]
            isOneToOne: false
            referencedRelation: "customers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "consent_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_agreements: {
        Row: {
          address: string
          agreement_version: string
          business_number: string | null
          confirmations: NonNullable<Json>
          courier_id: string
          full_name: string
          id_number: string
          initials: string
          pages_initialed: number
          phone: string
          signature: string
          signature_s7: string
          signature_s9: string
          signed_at: string
          user_agent: string | null
          user_id: string
          vehicle_plate: string | null
        }
        ComputedFields: never
        Insert: {
          address: string
          agreement_version: string
          business_number?: string | null
          confirmations: NonNullable<Json>
          courier_id: string
          full_name: string
          id_number: string
          initials: string
          pages_initialed: number
          phone: string
          signature: string
          signature_s7: string
          signature_s9: string
          signed_at?: string
          user_agent?: string | null
          user_id: string
          vehicle_plate?: string | null
        }
        Update: {
          address?: string
          agreement_version?: string
          business_number?: string | null
          confirmations?: NonNullable<Json>
          courier_id?: string
          full_name?: string
          id_number?: string
          initials?: string
          pages_initialed?: number
          phone?: string
          signature?: string
          signature_s7?: string
          signature_s9?: string
          signed_at?: string
          user_agent?: string | null
          user_id?: string
          vehicle_plate?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "courier_agreements_courier_id_fkey"
            columns: ["courier_id"]
            isOneToOne: true
            referencedRelation: "couriers"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_documents: {
        Row: {
          courier_id: string
          created_at: string
          id: string
          image: string
          kind: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          courier_id: string
          created_at?: string
          id?: string
          image: string
          kind: string
          user_id: string
        }
        Update: {
          courier_id?: string
          created_at?: string
          id?: string
          image?: string
          kind?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "courier_documents_courier_id_fkey"
            columns: ["courier_id"]
            isOneToOne: false
            referencedRelation: "couriers"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_locations: {
        Row: {
          courier_id: string
          lat: number
          lng: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          courier_id: string
          lat: number
          lng: number
          updated_at?: string
        }
        Update: {
          courier_id?: string
          lat?: number
          lng?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "courier_locations_courier_id_fkey"
            columns: ["courier_id"]
            isOneToOne: true
            referencedRelation: "couriers"
            referencedColumns: ["id"]
          },
        ]
      }
      courier_push_subscriptions: {
        Row: {
          auth: string
          courier_id: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          auth: string
          courier_id: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
        }
        Update: {
          auth?: string
          courier_id?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "courier_push_subscriptions_courier_id_fkey"
            columns: ["courier_id"]
            isOneToOne: false
            referencedRelation: "couriers"
            referencedColumns: ["id"]
          },
        ]
      }
      couriers: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          created_at: string
          id: string
          name: string
          phone: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          name: string
          phone: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          created_at?: string
          id?: string
          name?: string
          phone?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      custom_toppings: {
        Row: {
          created_at: string
          id: string
          item_id: string
          name: string
          price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          name: string
          price?: number
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          name?: string
          price?: number
        }
        Relationships: []
      }
      customers: {
        Row: {
          created_at: string
          device_token: string | null
          favorite_items: Json | null
          id: string
          last_login_at: string | null
          login_count: number
          marketing_consent: boolean
          marketing_consent_at: string | null
          name: string
          phone: string
          terms_accepted_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device_token?: string | null
          favorite_items?: Json | null
          id?: string
          last_login_at?: string | null
          login_count?: number
          marketing_consent?: boolean
          marketing_consent_at?: string | null
          name: string
          phone: string
          terms_accepted_at?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          device_token?: string | null
          favorite_items?: Json | null
          id?: string
          last_login_at?: string | null
          login_count?: number
          marketing_consent?: boolean
          marketing_consent_at?: string | null
          name?: string
          phone?: string
          terms_accepted_at?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      delivery_requests: {
        Row: {
          address: string
          cart_started_at: string | null
          claimed_at: string | null
          client_token: string
          courier_called_at: string | null
          courier_id: string | null
          courier_on_way_at: string | null
          created_at: string
          customer_name: string | null
          customer_phone: string | null
          delivered_at: string | null
          delivered_by: string | null
          found_sms_sent_at: string | null
          id: string
          lat: number | null
          lng: number | null
          order_id: string | null
          payout: number | null
          price: number
          status: string
          updated_at: string
          zone_id: string | null
          zone_name: string | null
        }
        ComputedFields: never
        Insert: {
          address: string
          cart_started_at?: string | null
          claimed_at?: string | null
          client_token?: string
          courier_called_at?: string | null
          courier_id?: string | null
          courier_on_way_at?: string | null
          created_at?: string
          customer_name?: string | null
          customer_phone?: string | null
          delivered_at?: string | null
          delivered_by?: string | null
          found_sms_sent_at?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          order_id?: string | null
          payout?: number | null
          price?: number
          status?: string
          updated_at?: string
          zone_id?: string | null
          zone_name?: string | null
        }
        Update: {
          address?: string
          cart_started_at?: string | null
          claimed_at?: string | null
          client_token?: string
          courier_called_at?: string | null
          courier_id?: string | null
          courier_on_way_at?: string | null
          created_at?: string
          customer_name?: string | null
          customer_phone?: string | null
          delivered_at?: string | null
          delivered_by?: string | null
          found_sms_sent_at?: string | null
          id?: string
          lat?: number | null
          lng?: number | null
          order_id?: string | null
          payout?: number | null
          price?: number
          status?: string
          updated_at?: string
          zone_id?: string | null
          zone_name?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "delivery_requests_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_requests_zone_id_fkey"
            columns: ["zone_id"]
            isOneToOne: false
            referencedRelation: "delivery_zones"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_zones: {
        Row: {
          active: boolean
          created_at: string
          id: string
          keywords: string[]
          name: string
          price: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          keywords?: string[]
          name: string
          price?: number
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          keywords?: string[]
          name?: string
          price?: number
          updated_at?: string
        }
        Relationships: []
      }
      eta_model: {
        Row: {
          bias: number
          icpt: number
          id: number
          k_ahead_b: number
          k_ahead_s: number
          k_cold: number
          k_open: number
          k_own_b: number
          k_web: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          bias?: number
          icpt: number
          id?: number
          k_ahead_b: number
          k_ahead_s: number
          k_cold: number
          k_open?: number
          k_own_b: number
          k_web: number
          updated_at?: string
        }
        Update: {
          bias?: number
          icpt?: number
          id?: number
          k_ahead_b?: number
          k_ahead_s?: number
          k_cold?: number
          k_open?: number
          k_own_b?: number
          k_web?: number
          updated_at?: string
        }
        Relationships: []
      }
      eta_predictions: {
        Row: {
          actual_minutes: number | null
          bias: number
          features: NonNullable<Json>
          minutes: number
          order_id: string
          predicted_at: string
          raw_minutes: number
          ready_at: string | null
          shown_minutes: number | null
        }
        ComputedFields: never
        Insert: {
          actual_minutes?: number | null
          bias: number
          features: NonNullable<Json>
          minutes: number
          order_id: string
          predicted_at?: string
          raw_minutes: number
          ready_at?: string | null
          shown_minutes?: number | null
        }
        Update: {
          actual_minutes?: number | null
          bias?: number
          features?: NonNullable<Json>
          minutes?: number
          order_id?: string
          predicted_at?: string
          raw_minutes?: number
          ready_at?: string | null
          shown_minutes?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "eta_predictions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      event_blocked_dates: {
        Row: {
          blocked_date: string
          created_at: string
          id: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          blocked_date: string
          created_at?: string
          id?: string
          reason?: string | null
        }
        Update: {
          blocked_date?: string
          created_at?: string
          id?: string
          reason?: string | null
        }
        Relationships: []
      }
      event_bookings: {
        Row: {
          addons: NonNullable<Json>
          at_venue: boolean
          balance_due: number | null
          booking_source: string
          business_id: string | null
          business_signature: string | null
          chili_count: number | null
          client_ip: string | null
          contract_text: string | null
          created_at: string
          customer_email: string
          customer_name: string
          customer_phone: string
          customer_signature: string | null
          deposit_amount: number | null
          deposit_order_id: string | null
          deposit_paid_at: string | null
          dessert_count: number | null
          drink_selections: NonNullable<Json>
          eggs_count: number | null
          end_time: string
          event_address: string
          event_date: string
          event_type: string
          fried_onion_count: number | null
          gf_count: number
          guests_count: number
          id: string
          invoice_name: string | null
          kids_count: number
          kitchen_notes: string | null
          min_applied: boolean
          no_bun_count: number
          onion_jam_count: number | null
          package_id: string
          package_name: string
          package_price_per_person: number
          pdf_url: string | null
          seating_preference: string | null
          signed_at: string | null
          start_time: string
          status: string
          subtotal: number
          total_price: number
          updated_at: string
          veg_count: number
          vegan_count: number
        }
        ComputedFields: never
        Insert: {
          addons?: NonNullable<Json>
          at_venue?: boolean
          balance_due?: number | null
          booking_source?: string
          business_id?: string | null
          business_signature?: string | null
          chili_count?: number | null
          client_ip?: string | null
          contract_text?: string | null
          created_at?: string
          customer_email: string
          customer_name: string
          customer_phone: string
          customer_signature?: string | null
          deposit_amount?: number | null
          deposit_order_id?: string | null
          deposit_paid_at?: string | null
          dessert_count?: number | null
          drink_selections?: NonNullable<Json>
          eggs_count?: number | null
          end_time: string
          event_address: string
          event_date: string
          event_type: string
          fried_onion_count?: number | null
          gf_count?: number
          guests_count: number
          id?: string
          invoice_name?: string | null
          kids_count?: number
          kitchen_notes?: string | null
          min_applied?: boolean
          no_bun_count?: number
          onion_jam_count?: number | null
          package_id: string
          package_name: string
          package_price_per_person: number
          pdf_url?: string | null
          seating_preference?: string | null
          signed_at?: string | null
          start_time: string
          status?: string
          subtotal: number
          total_price: number
          updated_at?: string
          veg_count?: number
          vegan_count?: number
        }
        Update: {
          addons?: NonNullable<Json>
          at_venue?: boolean
          balance_due?: number | null
          booking_source?: string
          business_id?: string | null
          business_signature?: string | null
          chili_count?: number | null
          client_ip?: string | null
          contract_text?: string | null
          created_at?: string
          customer_email?: string
          customer_name?: string
          customer_phone?: string
          customer_signature?: string | null
          deposit_amount?: number | null
          deposit_order_id?: string | null
          deposit_paid_at?: string | null
          dessert_count?: number | null
          drink_selections?: NonNullable<Json>
          eggs_count?: number | null
          end_time?: string
          event_address?: string
          event_date?: string
          event_type?: string
          fried_onion_count?: number | null
          gf_count?: number
          guests_count?: number
          id?: string
          invoice_name?: string | null
          kids_count?: number
          kitchen_notes?: string | null
          min_applied?: boolean
          no_bun_count?: number
          onion_jam_count?: number | null
          package_id?: string
          package_name?: string
          package_price_per_person?: number
          pdf_url?: string | null
          seating_preference?: string | null
          signed_at?: string | null
          start_time?: string
          status?: string
          subtotal?: number
          total_price?: number
          updated_at?: string
          veg_count?: number
          vegan_count?: number
        }
        Relationships: [
          {
            foreignKeyName: "event_bookings_deposit_order_id_fkey"
            columns: ["deposit_order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      event_leads: {
        Row: {
          created_at: string
          full_name: string
          group_type: string | null
          guests_count: number | null
          id: string
          notes: string | null
          phone: string
          preferred_date: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          full_name: string
          group_type?: string | null
          guests_count?: number | null
          id?: string
          notes?: string | null
          phone: string
          preferred_date?: string | null
          status?: string
        }
        Update: {
          created_at?: string
          full_name?: string
          group_type?: string | null
          guests_count?: number | null
          id?: string
          notes?: string | null
          phone?: string
          preferred_date?: string | null
          status?: string
        }
        Relationships: []
      }
      event_settings: {
        Row: {
          business_signature: string | null
          contract_template: string
          id: number
          kitchen_prep: NonNullable<Json>
          minimum_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          business_signature?: string | null
          contract_template?: string
          id?: number
          kitchen_prep?: NonNullable<Json>
          minimum_amount?: number
          updated_at?: string
        }
        Update: {
          business_signature?: string | null
          contract_template?: string
          id?: number
          kitchen_prep?: NonNullable<Json>
          minimum_amount?: number
          updated_at?: string
        }
        Relationships: []
      }
      game_contests: {
        Row: {
          ends_at: string
          game: string
          id: string
          prize: string
          prize2: string | null
          prize3: string | null
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          ends_at: string
          game: string
          id?: string
          prize: string
          prize2?: string | null
          prize3?: string | null
          starts_at?: string
        }
        Update: {
          ends_at?: string
          game?: string
          id?: string
          prize?: string
          prize2?: string | null
          prize3?: string | null
          starts_at?: string
        }
        Relationships: []
      }
      game_entries: {
        Row: {
          best: number
          best_at: string | null
          contest_id: string
          created_at: string
          id: string
          merged_into: string | null
          name: string
          terms_at: string | null
          terms_version: string | null
        }
        ComputedFields: never
        Insert: {
          best?: number
          best_at?: string | null
          contest_id: string
          created_at?: string
          id?: string
          merged_into?: string | null
          name: string
          terms_at?: string | null
          terms_version?: string | null
        }
        Update: {
          best?: number
          best_at?: string | null
          contest_id?: string
          created_at?: string
          id?: string
          merged_into?: string | null
          name?: string
          terms_at?: string | null
          terms_version?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "game_entries_contest_id_fkey"
            columns: ["contest_id"]
            isOneToOne: false
            referencedRelation: "game_contests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_entries_merged_into_fkey"
            columns: ["merged_into"]
            isOneToOne: false
            referencedRelation: "game_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      game_gifts: {
        Row: {
          code: string
          contest_id: string | null
          created_at: string
          device: string
          entry_id: string | null
          expires_at: string
          held_at: string | null
          held_by: string | null
          id: string
          kind: string
          order_id: string | null
          run_id: string
          topping: string | null
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          contest_id?: string | null
          created_at?: string
          device: string
          entry_id?: string | null
          expires_at: string
          held_at?: string | null
          held_by?: string | null
          id?: string
          kind?: string
          order_id?: string | null
          run_id: string
          topping?: string | null
          used_at?: string | null
        }
        Update: {
          code?: string
          contest_id?: string | null
          created_at?: string
          device?: string
          entry_id?: string | null
          expires_at?: string
          held_at?: string | null
          held_by?: string | null
          id?: string
          kind?: string
          order_id?: string | null
          run_id?: string
          topping?: string | null
          used_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "game_gifts_contest_id_fkey"
            columns: ["contest_id"]
            isOneToOne: false
            referencedRelation: "game_contests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_gifts_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "game_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_gifts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      game_group_members: {
        Row: {
          entry_id: string
          group_id: string
          joined_at: string
        }
        ComputedFields: never
        Insert: {
          entry_id: string
          group_id: string
          joined_at?: string
        }
        Update: {
          entry_id?: string
          group_id?: string
          joined_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_group_members_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "game_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "game_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      game_groups: {
        Row: {
          code: string
          contest_id: string
          created_at: string
          id: string
          owner: string
        }
        ComputedFields: never
        Insert: {
          code: string
          contest_id: string
          created_at?: string
          id?: string
          owner: string
        }
        Update: {
          code?: string
          contest_id?: string
          created_at?: string
          id?: string
          owner?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_groups_contest_id_fkey"
            columns: ["contest_id"]
            isOneToOne: false
            referencedRelation: "game_contests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_groups_owner_fkey"
            columns: ["owner"]
            isOneToOne: false
            referencedRelation: "game_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      game_orders: {
        Row: {
          created_at: string
          game: string
          order_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          game?: string
          order_id: string
        }
        Update: {
          created_at?: string
          game?: string
          order_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_orders_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      game_plays: {
        Row: {
          bot: boolean | null
          ended_at: string | null
          first_ever: boolean
          first_shift: boolean | null
          first_today: boolean
          game: string
          id: string
          result: string | null
          served: number | null
          shift: string | null
          stars: number | null
          started_at: string
        }
        ComputedFields: never
        Insert: {
          bot?: boolean | null
          ended_at?: string | null
          first_ever?: boolean
          first_shift?: boolean | null
          first_today?: boolean
          game: string
          id?: string
          result?: string | null
          served?: number | null
          shift?: string | null
          stars?: number | null
          started_at?: string
        }
        Update: {
          bot?: boolean | null
          ended_at?: string | null
          first_ever?: boolean
          first_shift?: boolean | null
          first_today?: boolean
          game?: string
          id?: string
          result?: string | null
          served?: number | null
          shift?: string | null
          stars?: number | null
          started_at?: string
        }
        Relationships: []
      }
      game_runs: {
        Row: {
          approved: boolean
          claimed: number | null
          contest_id: string
          entry_id: string | null
          finished_at: string | null
          held: string | null
          id: string
          play: Json | null
          score: number | null
          started_at: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          claimed?: number | null
          contest_id: string
          entry_id?: string | null
          finished_at?: string | null
          held?: string | null
          id?: string
          play?: Json | null
          score?: number | null
          started_at?: string
        }
        Update: {
          approved?: boolean
          claimed?: number | null
          contest_id?: string
          entry_id?: string | null
          finished_at?: string | null
          held?: string | null
          id?: string
          play?: Json | null
          score?: number | null
          started_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "game_runs_contest_id_fkey"
            columns: ["contest_id"]
            isOneToOne: false
            referencedRelation: "game_contests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "game_runs_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "game_entries"
            referencedColumns: ["id"]
          },
        ]
      }
      internal_config: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      inventory_access_tokens: {
        Row: {
          created_at: string
          expires_at: string | null
          id: string
          label: string | null
          last_used_at: string | null
          revoked_at: string | null
          scope: string
          token: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          expires_at?: string | null
          id?: string
          label?: string | null
          last_used_at?: string | null
          revoked_at?: string | null
          scope?: string
          token: string
        }
        Update: {
          created_at?: string
          expires_at?: string | null
          id?: string
          label?: string | null
          last_used_at?: string | null
          revoked_at?: string | null
          scope?: string
          token?: string
        }
        Relationships: []
      }
      inventory_items: {
        Row: {
          category: string
          created_at: string
          fridge_qty: number
          fridge_target: number
          id: string
          low_threshold: number
          menu_item_id: string | null
          name: string
          notes: string | null
          presets: NonNullable<Json>
          quantity: number
          sort_order: number
          unit: string
          unit_cost: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          fridge_qty?: number
          fridge_target?: number
          id?: string
          low_threshold?: number
          menu_item_id?: string | null
          name: string
          notes?: string | null
          presets?: NonNullable<Json>
          quantity?: number
          sort_order?: number
          unit?: string
          unit_cost?: number
          updated_at?: string
        }
        Update: {
          category?: string
          created_at?: string
          fridge_qty?: number
          fridge_target?: number
          id?: string
          low_threshold?: number
          menu_item_id?: string | null
          name?: string
          notes?: string | null
          presets?: NonNullable<Json>
          quantity?: number
          sort_order?: number
          unit?: string
          unit_cost?: number
          updated_at?: string
        }
        Relationships: []
      }
      inventory_movements: {
        Row: {
          created_at: string
          delta: number
          id: string
          inventory_item_id: string
          note: string | null
          order_id: string | null
          reason: string
          unit_cost: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delta: number
          id?: string
          inventory_item_id: string
          note?: string | null
          order_id?: string | null
          reason: string
          unit_cost?: number | null
        }
        Update: {
          created_at?: string
          delta?: number
          id?: string
          inventory_item_id?: string
          note?: string | null
          order_id?: string | null
          reason?: string
          unit_cost?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_recipes: {
        Row: {
          amount_per_unit: number
          created_at: string
          id: string
          inventory_item_id: string
          menu_item_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount_per_unit?: number
          created_at?: string
          id?: string
          inventory_item_id: string
          menu_item_id: string
          updated_at?: string
        }
        Update: {
          amount_per_unit?: number
          created_at?: string
          id?: string
          inventory_item_id?: string
          menu_item_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_recipes_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
        ]
      }
      job_applications: {
        Row: {
          about: string | null
          age: number
          available_days: string[]
          city: string
          created_at: string
          evening_available: boolean
          full_name: string
          id: string
          noon_available: boolean
          occupation: string
          occupation_other: string | null
          phone: string
          preferred_role: string
          status: string
          travel_mode: string | null
        }
        ComputedFields: never
        Insert: {
          about?: string | null
          age: number
          available_days?: string[]
          city?: string
          created_at?: string
          evening_available?: boolean
          full_name: string
          id?: string
          noon_available?: boolean
          occupation?: string
          occupation_other?: string | null
          phone: string
          preferred_role?: string
          status?: string
          travel_mode?: string | null
        }
        Update: {
          about?: string | null
          age?: number
          available_days?: string[]
          city?: string
          created_at?: string
          evening_available?: boolean
          full_name?: string
          id?: string
          noon_available?: boolean
          occupation?: string
          occupation_other?: string | null
          phone?: string
          preferred_role?: string
          status?: string
          travel_mode?: string | null
        }
        Relationships: []
      }
      job_page_events: {
        Row: {
          created_at: string
          event: string
          visitor_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event: string
          visitor_id: string
        }
        Update: {
          created_at?: string
          event?: string
          visitor_id?: string
        }
        Relationships: []
      }
      menu_availability: {
        Row: {
          archived: boolean
          available: boolean
          category: string
          id: string
          item_id: string
          item_name: string
          manually_disabled: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          archived?: boolean
          available?: boolean
          category?: string
          id?: string
          item_id: string
          item_name: string
          manually_disabled?: boolean
          updated_at?: string
        }
        Update: {
          archived?: boolean
          available?: boolean
          category?: string
          id?: string
          item_id?: string
          item_name?: string
          manually_disabled?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      notification_prompts: {
        Row: {
          action: string
          created_at: string
          device_fingerprint: string | null
          id: string
          order_id: string | null
          phone: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          device_fingerprint?: string | null
          id?: string
          order_id?: string | null
          phone?: string | null
        }
        Update: {
          action?: string
          created_at?: string
          device_fingerprint?: string | null
          id?: string
          order_id?: string | null
          phone?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "notification_prompts_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_group_members: {
        Row: {
          created_at: string
          group_id: string
          late_separate: boolean
          name: string
          order_id: string
          token_hash: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          group_id: string
          late_separate?: boolean
          name: string
          order_id: string
          token_hash: string
        }
        Update: {
          created_at?: string
          group_id?: string
          late_separate?: boolean
          name?: string
          order_id?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_group_members_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "order_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_group_members_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_groups: {
        Row: {
          code: string
          created_at: string
          dine_in: boolean
          id: string
          locked_at: string | null
          manage_hash: string | null
          notify_phone: string | null
          organizer_name: string
          ready_sms_at: string | null
          secret_hash: string
          sent_at: string | null
          status: string
          stuck_ack_at: string | null
          stuck_alert_at: string | null
          stuck_sms_at: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          dine_in?: boolean
          id?: string
          locked_at?: string | null
          manage_hash?: string | null
          notify_phone?: string | null
          organizer_name: string
          ready_sms_at?: string | null
          secret_hash: string
          sent_at?: string | null
          status?: string
          stuck_ack_at?: string | null
          stuck_alert_at?: string | null
          stuck_sms_at?: string | null
        }
        Update: {
          code?: string
          created_at?: string
          dine_in?: boolean
          id?: string
          locked_at?: string | null
          manage_hash?: string | null
          notify_phone?: string | null
          organizer_name?: string
          ready_sms_at?: string | null
          secret_hash?: string
          sent_at?: string | null
          status?: string
          stuck_ack_at?: string | null
          stuck_alert_at?: string | null
          stuck_sms_at?: string | null
        }
        Relationships: []
      }
      order_items: {
        Row: {
          created_at: string
          deal_burgers: Json | null
          deal_drinks: Json | null
          id: string
          item_id: string | null
          item_name: string
          meal_drink: string | null
          meal_side: string | null
          order_id: string
          price: number
          quantity: number
          removals: string[] | null
          toppings: string[] | null
          with_meal: boolean | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deal_burgers?: Json | null
          deal_drinks?: Json | null
          id?: string
          item_id?: string | null
          item_name: string
          meal_drink?: string | null
          meal_side?: string | null
          order_id: string
          price: number
          quantity?: number
          removals?: string[] | null
          toppings?: string[] | null
          with_meal?: boolean | null
        }
        Update: {
          created_at?: string
          deal_burgers?: Json | null
          deal_drinks?: Json | null
          id?: string
          item_id?: string | null
          item_name?: string
          meal_drink?: string | null
          meal_side?: string | null
          order_id?: string
          price?: number
          quantity?: number
          removals?: string[] | null
          toppings?: string[] | null
          with_meal?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_payments: {
        Row: {
          amount: number
          created_at: string
          id: string
          invoice_number: string | null
          note: string | null
          order_id: string
          reference: string | null
          transaction_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          invoice_number?: string | null
          note?: string | null
          order_id: string
          reference?: string | null
          transaction_id?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          invoice_number?: string | null
          note?: string | null
          order_id?: string
          reference?: string | null
          transaction_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_payments_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_ready_sms: {
        Row: {
          kind: string | null
          opted_at: string | null
          order_id: string
          phone: string
          sent_at: string | null
          status: number | null
        }
        ComputedFields: never
        Insert: {
          kind?: string | null
          opted_at?: string | null
          order_id: string
          phone: string
          sent_at?: string | null
          status?: number | null
        }
        Update: {
          kind?: string | null
          opted_at?: string | null
          order_id?: string
          phone?: string
          sent_at?: string | null
          status?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "order_ready_sms_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          almost_ready_notified_at: string | null
          bon_queue_number: number | null
          created_at: string
          customer_address: string | null
          customer_name: string
          customer_on_way_at: string | null
          customer_phone: string
          delivery_address: string | null
          delivery_fee: number | null
          delivery_request_id: string | null
          dine_in: boolean | null
          donation_only: boolean
          estimated_ready_at: string | null
          eta_source: string | null
          group_hold: boolean
          group_id: string | null
          id: string
          invoice_issued_at: string | null
          invoice_number: string | null
          notes: string | null
          order_number: number
          order_source: string
          paid_amount: number | null
          paid_at: string | null
          payment_method: string | null
          payment_reference: string | null
          payment_request: boolean
          payment_session_id: string | null
          payment_transaction_id: string | null
          queue_number: number | null
          scheduled_for: string | null
          soldier_donation: number
          status: string
          ten_min_notified_at: string | null
          terms_accepted_at: string | null
          total: number
          updated_at: string
          group_order_in_payment: boolean | null
        }
        ComputedFields: "group_order_in_payment"
        Insert: {
          almost_ready_notified_at?: string | null
          bon_queue_number?: number | null
          created_at?: string
          customer_address?: string | null
          customer_name: string
          customer_on_way_at?: string | null
          customer_phone: string
          delivery_address?: string | null
          delivery_fee?: number | null
          delivery_request_id?: string | null
          dine_in?: boolean | null
          donation_only?: boolean
          estimated_ready_at?: string | null
          eta_source?: string | null
          group_hold?: boolean
          group_id?: string | null
          id?: string
          invoice_issued_at?: string | null
          invoice_number?: string | null
          notes?: string | null
          order_number?: number
          order_source?: string
          paid_amount?: number | null
          paid_at?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_request?: boolean
          payment_session_id?: string | null
          payment_transaction_id?: string | null
          queue_number?: number | null
          scheduled_for?: string | null
          soldier_donation?: number
          status?: string
          ten_min_notified_at?: string | null
          terms_accepted_at?: string | null
          total: number
          updated_at?: string
        }
        Update: {
          almost_ready_notified_at?: string | null
          bon_queue_number?: number | null
          created_at?: string
          customer_address?: string | null
          customer_name?: string
          customer_on_way_at?: string | null
          customer_phone?: string
          delivery_address?: string | null
          delivery_fee?: number | null
          delivery_request_id?: string | null
          dine_in?: boolean | null
          donation_only?: boolean
          estimated_ready_at?: string | null
          eta_source?: string | null
          group_hold?: boolean
          group_id?: string | null
          id?: string
          invoice_issued_at?: string | null
          invoice_number?: string | null
          notes?: string | null
          order_number?: number
          order_source?: string
          paid_amount?: number | null
          paid_at?: string | null
          payment_method?: string | null
          payment_reference?: string | null
          payment_request?: boolean
          payment_session_id?: string | null
          payment_transaction_id?: string | null
          queue_number?: number | null
          scheduled_for?: string | null
          soldier_donation?: number
          status?: string
          ten_min_notified_at?: string | null
          terms_accepted_at?: string | null
          total?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_delivery_request_id_fkey"
            columns: ["delivery_request_id"]
            isOneToOne: false
            referencedRelation: "delivery_requests"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_group_id_fkey"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "order_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      otp_codes: {
        Row: {
          code_hash: string
          phone: string
          req_id: number | null
          sent_at: string
          tries: number
        }
        ComputedFields: never
        Insert: {
          code_hash: string
          phone: string
          req_id?: number | null
          sent_at?: string
          tries?: number
        }
        Update: {
          code_hash?: string
          phone?: string
          req_id?: number | null
          sent_at?: string
          tries?: number
        }
        Relationships: []
      }
      otp_sends: {
        Row: {
          created_at: string
          id: number
          ip: string | null
          phone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: number
          ip?: string | null
          phone: string
        }
        Update: {
          created_at?: string
          id?: number
          ip?: string | null
          phone?: string
        }
        Relationships: []
      }
      payment_requests: {
        Row: {
          amount: number
          created_at: string
          customer_email: string | null
          description: string | null
          id: string
          notified_at: string | null
          order_id: string
          token: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          customer_email?: string | null
          description?: string | null
          id?: string
          notified_at?: string | null
          order_id: string
          token: string
        }
        Update: {
          amount?: number
          created_at?: string
          customer_email?: string | null
          description?: string | null
          id?: string
          notified_at?: string | null
          order_id?: string
          token?: string
        }
        Relationships: [
          {
            foreignKeyName: "payment_requests_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_audit_log: {
        Row: {
          action: string
          at: string
          details: Json | null
          document_id: string | null
          id: number
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          at?: string
          details?: Json | null
          document_id?: string | null
          id?: never
          user_id?: string | null
        }
        Update: {
          action?: string
          at?: string
          details?: Json | null
          document_id?: string | null
          id?: never
          user_id?: string | null
        }
        Relationships: []
      }
      pos_doc_counters: {
        Row: {
          doc_type: string
          last_number: number
        }
        ComputedFields: never
        Insert: {
          doc_type: string
          last_number?: number
        }
        Update: {
          doc_type?: string
          last_number?: number
        }
        Relationships: []
      }
      pos_documents: {
        Row: {
          before_vat: number
          business: NonNullable<Json>
          cash_received: number | null
          change_given: number | null
          customer_name: string | null
          doc_number: number
          doc_type: string
          hash: string
          id: string
          issued_at: string
          issued_by: string | null
          items: NonNullable<Json>
          order_id: string | null
          order_number: string | null
          payment_method: string
          prev_hash: string | null
          print_count: number
          reason: string | null
          refers_to: string | null
          seq: number
          shift_id: string | null
          total: number
          vat_amount: number
          vat_rate: number
        }
        ComputedFields: never
        Insert: {
          before_vat: number
          business: NonNullable<Json>
          cash_received?: number | null
          change_given?: number | null
          customer_name?: string | null
          doc_number: number
          doc_type: string
          hash: string
          id?: string
          issued_at?: string
          issued_by?: string | null
          items: NonNullable<Json>
          order_id?: string | null
          order_number?: string | null
          payment_method: string
          prev_hash?: string | null
          print_count?: number
          reason?: string | null
          refers_to?: string | null
          seq?: never
          shift_id?: string | null
          total: number
          vat_amount: number
          vat_rate: number
        }
        Update: {
          before_vat?: number
          business?: NonNullable<Json>
          cash_received?: number | null
          change_given?: number | null
          customer_name?: string | null
          doc_number?: number
          doc_type?: string
          hash?: string
          id?: string
          issued_at?: string
          issued_by?: string | null
          items?: NonNullable<Json>
          order_id?: string | null
          order_number?: string | null
          payment_method?: string
          prev_hash?: string | null
          print_count?: number
          reason?: string | null
          refers_to?: string | null
          seq?: never
          shift_id?: string | null
          total?: number
          vat_amount?: number
          vat_rate?: number
        }
        Relationships: [
          {
            foreignKeyName: "pos_documents_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_documents_refers_to_fkey"
            columns: ["refers_to"]
            isOneToOne: false
            referencedRelation: "pos_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_documents_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "pos_shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_shifts: {
        Row: {
          closed_at: string | null
          closing_cash: number | null
          closing_note: string | null
          device: string | null
          id: string
          opened_at: string
          opened_by: string | null
          opened_by_name: string | null
          opening_cash: number
          opening_note: string | null
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          closing_cash?: number | null
          closing_note?: string | null
          device?: string | null
          id?: string
          opened_at?: string
          opened_by?: string | null
          opened_by_name?: string | null
          opening_cash: number
          opening_note?: string | null
        }
        Update: {
          closed_at?: string | null
          closing_cash?: number | null
          closing_note?: string | null
          device?: string | null
          id?: string
          opened_at?: string
          opened_by?: string | null
          opened_by_name?: string | null
          opening_cash?: number
          opening_note?: string | null
        }
        Relationships: []
      }
      pos_transactions: {
        Row: {
          amount: number
          approval_number: string | null
          card4: string | null
          cash_received: number | null
          change_given: number | null
          created_at: string
          created_by: string | null
          id: string
          invoice_number: string | null
          items: Json | null
          kind: string
          note: string | null
          order_id: string | null
          order_number: string | null
          payment_method: string | null
          shift_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          approval_number?: string | null
          card4?: string | null
          cash_received?: number | null
          change_given?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_number?: string | null
          items?: Json | null
          kind: string
          note?: string | null
          order_id?: string | null
          order_number?: string | null
          payment_method?: string | null
          shift_id?: string | null
          status?: string
        }
        Update: {
          amount?: number
          approval_number?: string | null
          card4?: string | null
          cash_received?: number | null
          change_given?: number | null
          created_at?: string
          created_by?: string | null
          id?: string
          invoice_number?: string | null
          items?: Json | null
          kind?: string
          note?: string | null
          order_id?: string | null
          order_number?: string | null
          payment_method?: string | null
          shift_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "pos_transactions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pos_transactions_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "pos_shifts"
            referencedColumns: ["id"]
          },
        ]
      }
      pos_z_reports: {
        Row: {
          closed_at: string
          closed_by: string | null
          closed_by_name: string | null
          counted_cash: number | null
          from_seq: number | null
          id: string
          note: string | null
          report: NonNullable<Json>
          to_seq: number | null
          z_number: number
        }
        ComputedFields: never
        Insert: {
          closed_at?: string
          closed_by?: string | null
          closed_by_name?: string | null
          counted_cash?: number | null
          from_seq?: number | null
          id?: string
          note?: string | null
          report: NonNullable<Json>
          to_seq?: number | null
          z_number: number
        }
        Update: {
          closed_at?: string
          closed_by?: string | null
          closed_by_name?: string | null
          counted_cash?: number | null
          from_seq?: number | null
          id?: string
          note?: string | null
          report?: NonNullable<Json>
          to_seq?: number | null
          z_number?: number
        }
        Relationships: []
      }
      produce_purchases: {
        Row: {
          created_at: string
          id: string
          item_key: string
          prev_finished: boolean
          purchased_at: string
          quantity: number | null
          raw_name: string | null
          supplier: string | null
          total: number
          unit: string | null
          unit_price: number | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_key: string
          prev_finished?: boolean
          purchased_at?: string
          quantity?: number | null
          raw_name?: string | null
          supplier?: string | null
          total: number
          unit?: string | null
          unit_price?: number | null
        }
        Update: {
          created_at?: string
          id?: string
          item_key?: string
          prev_finished?: boolean
          purchased_at?: string
          quantity?: number | null
          raw_name?: string | null
          supplier?: string | null
          total?: number
          unit?: string | null
          unit_price?: number | null
        }
        Relationships: []
      }
      product_aliases: {
        Row: {
          created_at: string
          id: string
          item_key: string
          label: string | null
          raw_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_key: string
          label?: string | null
          raw_name: string
        }
        Update: {
          created_at?: string
          id?: string
          item_key?: string
          label?: string | null
          raw_name?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string | null
          id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string | null
          id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          customer_phone: string | null
          endpoint: string
          for_reopen: boolean
          id: string
          is_kitchen: boolean
          order_id: string | null
          p256dh: string
          receives_daily_summary: boolean
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          customer_phone?: string | null
          endpoint: string
          for_reopen?: boolean
          id?: string
          is_kitchen?: boolean
          order_id?: string | null
          p256dh: string
          receives_daily_summary?: boolean
        }
        Update: {
          auth?: string
          created_at?: string
          customer_phone?: string | null
          endpoint?: string
          for_reopen?: boolean
          id?: string
          is_kitchen?: boolean
          order_id?: string | null
          p256dh?: string
          receives_daily_summary?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "push_subscriptions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limit_attempts: {
        Row: {
          action: string
          created_at: string
          id: string
          ip_address: string | null
          key: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          ip_address?: string | null
          key: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          ip_address?: string | null
          key?: string
        }
        Relationships: []
      }
      reopen_notifications: {
        Row: {
          created_at: string
          id: string
          name: string | null
          notified: boolean
          phone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name?: string | null
          notified?: boolean
          phone: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string | null
          notified?: boolean
          phone?: string
        }
        Relationships: []
      }
      reopen_sms: {
        Row: {
          name: string | null
          phone: string
          requested_at: string
          sent_at: string | null
        }
        ComputedFields: never
        Insert: {
          name?: string | null
          phone: string
          requested_at?: string
          sent_at?: string | null
        }
        Update: {
          name?: string | null
          phone?: string
          requested_at?: string
          sent_at?: string | null
        }
        Relationships: []
      }
      reopen_sms_runs: {
        Row: {
          id: number
          opened_at: string
          sent_count: number
        }
        ComputedFields: never
        Insert: {
          id?: number
          opened_at?: string
          sent_count: number
        }
        Update: {
          id?: number
          opened_at?: string
          sent_count?: number
        }
        Relationships: []
      }
      restaurant_status: {
        Row: {
          cash_enabled: boolean
          closed_tonight_date: string | null
          credit_enabled: boolean
          delivery_enabled: boolean
          high_load: boolean
          high_load_auto: boolean
          high_load_snooze_until: string | null
          id: string
          kiosk_cash_enabled: boolean
          kiosk_credit_enabled: boolean
          kiosk_paybox_enabled: boolean
          last_opened_at: string | null
          patty_grams: number
          preorder_enabled: boolean
          preorder_end_time: string
          preorder_start_time: string
          soldier_fund_enabled: boolean
          station_open: boolean
          strips_meat: string
          updated_at: string
          website_open: boolean
          website_opened_at: string | null
        }
        ComputedFields: never
        Insert: {
          cash_enabled?: boolean
          closed_tonight_date?: string | null
          credit_enabled?: boolean
          delivery_enabled?: boolean
          high_load?: boolean
          high_load_auto?: boolean
          high_load_snooze_until?: string | null
          id?: string
          kiosk_cash_enabled?: boolean
          kiosk_credit_enabled?: boolean
          kiosk_paybox_enabled?: boolean
          last_opened_at?: string | null
          patty_grams?: number
          preorder_enabled?: boolean
          preorder_end_time?: string
          preorder_start_time?: string
          soldier_fund_enabled?: boolean
          station_open?: boolean
          strips_meat?: string
          updated_at?: string
          website_open?: boolean
          website_opened_at?: string | null
        }
        Update: {
          cash_enabled?: boolean
          closed_tonight_date?: string | null
          credit_enabled?: boolean
          delivery_enabled?: boolean
          high_load?: boolean
          high_load_auto?: boolean
          high_load_snooze_until?: string | null
          id?: string
          kiosk_cash_enabled?: boolean
          kiosk_credit_enabled?: boolean
          kiosk_paybox_enabled?: boolean
          last_opened_at?: string | null
          patty_grams?: number
          preorder_enabled?: boolean
          preorder_end_time?: string
          preorder_start_time?: string
          soldier_fund_enabled?: boolean
          station_open?: boolean
          strips_meat?: string
          updated_at?: string
          website_open?: boolean
          website_opened_at?: string | null
        }
        Relationships: []
      }
      sauce_stock_events: {
        Row: {
          created_at: string
          event_date: string
          id: string
          kind: string
          quantity: number
          sauce: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_date?: string
          id?: string
          kind: string
          quantity: number
          sauce: string
        }
        Update: {
          created_at?: string
          event_date?: string
          id?: string
          kind?: string
          quantity?: number
          sauce?: string
        }
        Relationships: []
      }
      saved_carts: {
        Row: {
          created_at: string
          customer_name: string | null
          dine_in: boolean | null
          guest_id: string | null
          id: string
          items: NonNullable<Json>
          last_action: string
          phone: string | null
          resumed_count: number
          total: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          customer_name?: string | null
          dine_in?: boolean | null
          guest_id?: string | null
          id?: string
          items?: NonNullable<Json>
          last_action?: string
          phone?: string | null
          resumed_count?: number
          total?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          customer_name?: string | null
          dine_in?: boolean | null
          guest_id?: string | null
          id?: string
          items?: NonNullable<Json>
          last_action?: string
          phone?: string | null
          resumed_count?: number
          total?: number
          updated_at?: string
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          background_color: string
          banner_enabled: boolean
          banner_text: string | null
          business_hours: NonNullable<Json>
          created_at: string
          fixed_expenses: NonNullable<Json>
          google_review_url: string | null
          hours_overrides: NonNullable<Json>
          id: string
          kiosk_card_image_size_px: number
          kiosk_disable_zoom: boolean
          kiosk_font_scale: number
          kiosk_image_height_px: number
          kiosk_image_scale: number
          kiosk_lock_layout: boolean
          kiosk_modal_height_vh: number
          kiosk_spacing_scale: number
          kiosk_ui_scale: number
          menu_item_overrides: NonNullable<Json>
          menu_order: NonNullable<Json>
          monthly_fixed_costs: number
          monthly_wages: NonNullable<Json>
          primary_color: string
          updated_at: string
          veg_cost_approved: number | null
          website_font_scale: number
          website_modal_height_vh: number
        }
        ComputedFields: never
        Insert: {
          background_color?: string
          banner_enabled?: boolean
          banner_text?: string | null
          business_hours?: NonNullable<Json>
          created_at?: string
          fixed_expenses?: NonNullable<Json>
          google_review_url?: string | null
          hours_overrides?: NonNullable<Json>
          id?: string
          kiosk_card_image_size_px?: number
          kiosk_disable_zoom?: boolean
          kiosk_font_scale?: number
          kiosk_image_height_px?: number
          kiosk_image_scale?: number
          kiosk_lock_layout?: boolean
          kiosk_modal_height_vh?: number
          kiosk_spacing_scale?: number
          kiosk_ui_scale?: number
          menu_item_overrides?: NonNullable<Json>
          menu_order?: NonNullable<Json>
          monthly_fixed_costs?: number
          monthly_wages?: NonNullable<Json>
          primary_color?: string
          updated_at?: string
          veg_cost_approved?: number | null
          website_font_scale?: number
          website_modal_height_vh?: number
        }
        Update: {
          background_color?: string
          banner_enabled?: boolean
          banner_text?: string | null
          business_hours?: NonNullable<Json>
          created_at?: string
          fixed_expenses?: NonNullable<Json>
          google_review_url?: string | null
          hours_overrides?: NonNullable<Json>
          id?: string
          kiosk_card_image_size_px?: number
          kiosk_disable_zoom?: boolean
          kiosk_font_scale?: number
          kiosk_image_height_px?: number
          kiosk_image_scale?: number
          kiosk_lock_layout?: boolean
          kiosk_modal_height_vh?: number
          kiosk_spacing_scale?: number
          kiosk_ui_scale?: number
          menu_item_overrides?: NonNullable<Json>
          menu_order?: NonNullable<Json>
          monthly_fixed_costs?: number
          monthly_wages?: NonNullable<Json>
          primary_color?: string
          updated_at?: string
          veg_cost_approved?: number | null
          website_font_scale?: number
          website_modal_height_vh?: number
        }
        Relationships: []
      }
      soldier_fund_ledger: {
        Row: {
          created_at: string
          delta: number
          id: string
          note: string | null
          order_id: string | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delta: number
          id?: string
          note?: string | null
          order_id?: string | null
          reason: string
        }
        Update: {
          created_at?: string
          delta?: number
          id?: string
          note?: string | null
          order_id?: string | null
          reason?: string
        }
        Relationships: [
          {
            foreignKeyName: "soldier_fund_ledger_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_busy_events: {
        Row: {
          created_at: string
          dismissed_at: string | null
          help_asked_at: string | null
          id: string
          open_orders: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dismissed_at?: string | null
          help_asked_at?: string | null
          id?: string
          open_orders: number
        }
        Update: {
          created_at?: string
          dismissed_at?: string | null
          help_asked_at?: string | null
          id?: string
          open_orders?: number
        }
        Relationships: []
      }
      staff_early_requests: {
        Row: {
          decided_at: string | null
          id: string
          requested_at: string
          shift_id: string | null
          staff_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          decided_at?: string | null
          id?: string
          requested_at?: string
          shift_id?: string | null
          staff_id: string
          status?: string
        }
        Update: {
          decided_at?: string | null
          id?: string
          requested_at?: string
          shift_id?: string | null
          staff_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_early_requests_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "staff_shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_early_requests_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_entry_appeals: {
        Row: {
          claimed_in: string
          created_at: string
          decided_at: string | null
          entry_id: string
          id: string
          staff_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          claimed_in: string
          created_at?: string
          decided_at?: string | null
          entry_id: string
          id?: string
          staff_id: string
          status?: string
        }
        Update: {
          claimed_in?: string
          created_at?: string
          decided_at?: string | null
          entry_id?: string
          id?: string
          staff_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_entry_appeals_entry_id_fkey"
            columns: ["entry_id"]
            isOneToOne: false
            referencedRelation: "staff_time_entries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_entry_appeals_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_help_answers: {
        Row: {
          answered_at: string
          coming: boolean
          event_id: string
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          answered_at?: string
          coming: boolean
          event_id: string
          staff_id: string
        }
        Update: {
          answered_at?: string
          coming?: boolean
          event_id?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_help_answers_event_id_fkey"
            columns: ["event_id"]
            isOneToOne: false
            referencedRelation: "staff_busy_events"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_help_answers_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_kitchen_signal: {
        Row: {
          id: number
          last_customer_at: string | null
          last_touch_at: string | null
          reminder_shown_at: string | null
          reminder_title: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          last_customer_at?: string | null
          last_touch_at?: string | null
          reminder_shown_at?: string | null
          reminder_title?: string | null
        }
        Update: {
          id?: number
          last_customer_at?: string | null
          last_touch_at?: string | null
          reminder_shown_at?: string | null
          reminder_title?: string | null
        }
        Relationships: []
      }
      staff_meal_items: {
        Row: {
          active: boolean
          id: string
          name: string
          price: number
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          id?: string
          name: string
          price: number
          sort_order?: number
        }
        Update: {
          active?: boolean
          id?: string
          name?: string
          price?: number
          sort_order?: number
        }
        Relationships: []
      }
      staff_meal_logs: {
        Row: {
          created_at: string
          id: string
          item_name: string
          price: number
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_name: string
          price: number
          staff_id: string
        }
        Update: {
          created_at?: string
          id?: string
          item_name?: string
          price?: number
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_meal_logs_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_members: {
        Row: {
          active: boolean
          color: string | null
          created_at: string
          display_name: string
          id: string
          is_owner: boolean
          sort_order: number
          token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          color?: string | null
          created_at?: string
          display_name: string
          id?: string
          is_owner?: boolean
          sort_order?: number
          token_hash?: string | null
        }
        Update: {
          active?: boolean
          color?: string | null
          created_at?: string
          display_name?: string
          id?: string
          is_owner?: boolean
          sort_order?: number
          token_hash?: string | null
        }
        Relationships: []
      }
      staff_notification_log: {
        Row: {
          key: string
          kind: string
          sent_at: string
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          key: string
          kind: string
          sent_at?: string
          staff_id: string
        }
        Update: {
          key?: string
          kind?: string
          sent_at?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_notification_log_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          staff_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_push_subscriptions_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_schedule_weeks: {
        Row: {
          notified_at: string | null
          published_at: string | null
          week_start: string
        }
        ComputedFields: never
        Insert: {
          notified_at?: string | null
          published_at?: string | null
          week_start: string
        }
        Update: {
          notified_at?: string | null
          published_at?: string | null
          week_start?: string
        }
        Relationships: []
      }
      staff_shift_assignments: {
        Row: {
          created_at: string
          shift_id: string
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          shift_id: string
          staff_id: string
        }
        Update: {
          created_at?: string
          shift_id?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_shift_assignments_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "staff_shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_shift_assignments_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_shift_requests: {
        Row: {
          created_at: string
          shift_date: string
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          shift_date: string
          staff_id: string
        }
        Update: {
          created_at?: string
          shift_date?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_shift_requests_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_shifts: {
        Row: {
          created_at: string
          ends_at: string
          id: string
          shift_date: string
          starts_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          ends_at: string
          id?: string
          shift_date: string
          starts_at: string
        }
        Update: {
          created_at?: string
          ends_at?: string
          id?: string
          shift_date?: string
          starts_at?: string
        }
        Relationships: []
      }
      staff_special_days: {
        Row: {
          closed: boolean
          day: string
          label: string | null
          opens_at: string | null
          shabbat_ends: string | null
        }
        ComputedFields: never
        Insert: {
          closed?: boolean
          day: string
          label?: string | null
          opens_at?: string | null
          shabbat_ends?: string | null
        }
        Update: {
          closed?: boolean
          day?: string
          label?: string | null
          opens_at?: string | null
          shabbat_ends?: string | null
        }
        Relationships: []
      }
      staff_stock_counts: {
        Row: {
          created_at: string
          id: string
          item_id: string
          quantity: number
          staff_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          quantity: number
          staff_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          quantity?: number
          staff_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_stock_counts_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "staff_stock_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_stock_counts_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_stock_items: {
        Row: {
          active: boolean
          alert_below: number | null
          category: string
          id: string
          inventory_factor: number | null
          inventory_item_id: string | null
          low_only: boolean
          name: string
          order_below: number | null
          order_optional: boolean
          order_rule: string | null
          order_target: number | null
          pack_name: string | null
          pack_size: number | null
          shop_category: string | null
          sort_order: number
          step: number
          supplier: string | null
          unit: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          alert_below?: number | null
          category: string
          id?: string
          inventory_factor?: number | null
          inventory_item_id?: string | null
          low_only?: boolean
          name: string
          order_below?: number | null
          order_optional?: boolean
          order_rule?: string | null
          order_target?: number | null
          pack_name?: string | null
          pack_size?: number | null
          shop_category?: string | null
          sort_order?: number
          step?: number
          supplier?: string | null
          unit?: string
        }
        Update: {
          active?: boolean
          alert_below?: number | null
          category?: string
          id?: string
          inventory_factor?: number | null
          inventory_item_id?: string | null
          low_only?: boolean
          name?: string
          order_below?: number | null
          order_optional?: boolean
          order_rule?: string | null
          order_target?: number | null
          pack_name?: string | null
          pack_size?: number | null
          shop_category?: string | null
          sort_order?: number
          step?: number
          supplier?: string | null
          unit?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_stock_items_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_stock_items_supplier_fkey"
            columns: ["supplier"]
            isOneToOne: false
            referencedRelation: "staff_suppliers"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_stock_purchases: {
        Row: {
          created_at: string
          id: string
          item_id: string
          price: number | null
          quantity: number
          report_id: string | null
          source: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          price?: number | null
          quantity: number
          report_id?: string | null
          source?: string
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          price?: number | null
          quantity?: number
          report_id?: string | null
          source?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_stock_purchases_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "staff_stock_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_stock_purchases_report_id_fkey"
            columns: ["report_id"]
            isOneToOne: false
            referencedRelation: "staff_stock_reports"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_stock_reports: {
        Row: {
          created_at: string
          id: string
          item_id: string
          level: string
          quantity: number | null
          resolved_at: string | null
          staff_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_id: string
          level: string
          quantity?: number | null
          resolved_at?: string | null
          staff_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string
          level?: string
          quantity?: number | null
          resolved_at?: string | null
          staff_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_stock_reports_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "staff_stock_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_stock_reports_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_suppliers: {
        Row: {
          count_required: boolean
          count_weekday: number | null
          count_when_needed: boolean
          delivery_weekday: number | null
          id: string
          name: string
          phone: string | null
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          count_required?: boolean
          count_weekday?: number | null
          count_when_needed?: boolean
          delivery_weekday?: number | null
          id: string
          name: string
          phone?: string | null
          sort_order?: number
        }
        Update: {
          count_required?: boolean
          count_weekday?: number | null
          count_when_needed?: boolean
          delivery_weekday?: number | null
          id?: string
          name?: string
          phone?: string | null
          sort_order?: number
        }
        Relationships: []
      }
      staff_task_runs: {
        Row: {
          action: string | null
          at_opening: boolean
          carried: boolean
          created_at: string
          done_at: string | null
          done_by: string | null
          id: string
          kind: string
          section: string | null
          shift_date: string
          skipped_at: string | null
          sort_order: number | null
          source: string
          supplier: string | null
          task_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          at_opening?: boolean
          carried?: boolean
          created_at?: string
          done_at?: string | null
          done_by?: string | null
          id?: string
          kind: string
          section?: string | null
          shift_date: string
          skipped_at?: string | null
          sort_order?: number | null
          source: string
          supplier?: string | null
          task_id?: string | null
          title: string
        }
        Update: {
          action?: string | null
          at_opening?: boolean
          carried?: boolean
          created_at?: string
          done_at?: string | null
          done_by?: string | null
          id?: string
          kind?: string
          section?: string | null
          shift_date?: string
          skipped_at?: string | null
          sort_order?: number | null
          source?: string
          supplier?: string | null
          task_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_task_runs_done_by_fkey"
            columns: ["done_by"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_task_runs_supplier_fkey"
            columns: ["supplier"]
            isOneToOne: false
            referencedRelation: "staff_suppliers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_task_runs_task_id_fkey"
            columns: ["task_id"]
            isOneToOne: false
            referencedRelation: "staff_tasks"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_tasks: {
        Row: {
          action: string | null
          active: boolean
          at_opening: boolean
          id: string
          idle_ok: boolean
          kind: string
          per_week: number | null
          rule: string | null
          section: string | null
          sort_order: number
          title: string
          weekday: number | null
        }
        ComputedFields: never
        Insert: {
          action?: string | null
          active?: boolean
          at_opening?: boolean
          id?: string
          idle_ok?: boolean
          kind: string
          per_week?: number | null
          rule?: string | null
          section?: string | null
          sort_order?: number
          title: string
          weekday?: number | null
        }
        Update: {
          action?: string | null
          active?: boolean
          at_opening?: boolean
          id?: string
          idle_ok?: boolean
          kind?: string
          per_week?: number | null
          rule?: string | null
          section?: string | null
          sort_order?: number
          title?: string
          weekday?: number | null
        }
        Relationships: []
      }
      staff_time_entries: {
        Row: {
          auto_closed: boolean
          clock_in: string
          clock_out: string | null
          id: string
          shift_id: string | null
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          auto_closed?: boolean
          clock_in?: string
          clock_out?: string | null
          id?: string
          shift_id?: string | null
          staff_id: string
        }
        Update: {
          auto_closed?: boolean
          clock_in?: string
          clock_out?: string | null
          id?: string
          shift_id?: string | null
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_time_entries_shift_id_fkey"
            columns: ["shift_id"]
            isOneToOne: false
            referencedRelation: "staff_shifts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_time_entries_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_waste_items: {
        Row: {
          active: boolean
          amount: number
          id: string
          inventory_item_id: string | null
          name: string
          sort_order: number
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          amount?: number
          id?: string
          inventory_item_id?: string | null
          name: string
          sort_order?: number
        }
        Update: {
          active?: boolean
          amount?: number
          id?: string
          inventory_item_id?: string | null
          name?: string
          sort_order?: number
        }
        Relationships: [
          {
            foreignKeyName: "staff_waste_items_inventory_item_id_fkey"
            columns: ["inventory_item_id"]
            isOneToOne: false
            referencedRelation: "inventory_items"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_waste_logs: {
        Row: {
          created_at: string
          id: string
          item_id: string | null
          item_name: string
          quantity: number
          reason: string
          staff_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          item_id?: string | null
          item_name: string
          quantity: number
          reason: string
          staff_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          item_id?: string | null
          item_name?: string
          quantity?: number
          reason?: string
          staff_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "staff_waste_logs_item_id_fkey"
            columns: ["item_id"]
            isOneToOne: false
            referencedRelation: "staff_waste_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "staff_waste_logs_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_week_submissions: {
        Row: {
          staff_id: string
          submitted_at: string
          week_start: string
        }
        ComputedFields: never
        Insert: {
          staff_id: string
          submitted_at?: string
          week_start: string
        }
        Update: {
          staff_id?: string
          submitted_at?: string
          week_start?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_week_submissions_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      stock_counts: {
        Row: {
          counted_at: string
          created_at: string
          id: string
          item_key: string
          kind: string
          note: string | null
          quantity: number
          unit: string | null
        }
        ComputedFields: never
        Insert: {
          counted_at?: string
          created_at?: string
          id?: string
          item_key: string
          kind?: string
          note?: string | null
          quantity?: number
          unit?: string | null
        }
        Update: {
          counted_at?: string
          created_at?: string
          id?: string
          item_key?: string
          kind?: string
          note?: string | null
          quantity?: number
          unit?: string | null
        }
        Relationships: []
      }
      supply_purchases: {
        Row: {
          amount: number
          created_at: string
          finished_at: string | null
          id: string
          includes_vat: boolean
          kind: string
          name: string
          notes: string | null
          purchased_at: string
          supplier: string | null
        }
        ComputedFields: never
        Insert: {
          amount?: number
          created_at?: string
          finished_at?: string | null
          id?: string
          includes_vat?: boolean
          kind?: string
          name: string
          notes?: string | null
          purchased_at?: string
          supplier?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          finished_at?: string | null
          id?: string
          includes_vat?: boolean
          kind?: string
          name?: string
          notes?: string | null
          purchased_at?: string
          supplier?: string | null
        }
        Relationships: []
      }
      test_customers: {
        Row: {
          created_at: string
          id: string
          kind: string
          value: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          kind: string
          value: string
        }
        Update: {
          created_at?: string
          id?: string
          kind?: string
          value?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      verification_codes: {
        Row: {
          code: string
          created_at: string
          expires_at: string
          id: string
          phone: string
          verified: boolean
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          expires_at: string
          id?: string
          phone: string
          verified?: boolean
        }
        Update: {
          code?: string
          created_at?: string
          expires_at?: string
          id?: string
          phone?: string
          verified?: boolean
        }
        Relationships: []
      }
      verified_phones: {
        Row: {
          phone: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          phone: string
          verified_at?: string
        }
        Update: {
          phone?: string
          verified_at?: string
        }
        Relationships: []
      }
      work_shifts: {
        Row: {
          clock_in: string
          clock_out: string | null
          created_at: string
          employee_name: string
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          clock_in?: string
          clock_out?: string | null
          created_at?: string
          employee_name: string
          id?: string
          updated_at?: string
        }
        Update: {
          clock_in?: string
          clock_out?: string | null
          created_at?: string
          employee_name?: string
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      call_delivery_courier: { Args: { p_request_id: string }; Returns: string }
      cancel_idle_delivery_requests: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      caspit_import: { Args: { p_rows: Json }; Returns: number }
      caspit_import_key: { Args: Record<PropertyKey, never>; Returns: string }
      caspit_import_with_key: {
        Args: { p_key: string; p_rows: Json }
        Returns: number
      }
      caspit_insert_rows: {
        Args: { p_by: string; p_rows: Json }
        Returns: number
      }
      check_and_activate_attack_mode: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      check_otp_rate_limit: { Args: { p_phone: string }; Returns: boolean }
      check_rate_limit: {
        Args: {
          p_action: string
          p_key: string
          p_max_attempts: number
          p_window: string
        }
        Returns: boolean
      }
      cleanup_expired_saved_carts: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_old_rate_limit_attempts: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      cleanup_old_verification_codes: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      courier_my_deliveries: {
        Args: Record<PropertyKey, never>
        Returns: {
          food_to_collect: number
          id: string
          order_number: number
          order_status: string
        }[]
      }
      courier_on_my_way: { Args: { p_request_id: string }; Returns: string }
      courier_release_delivery: {
        Args: { p_request_id: string }
        Returns: boolean
      }
      current_courier_id: { Args: Record<PropertyKey, never>; Returns: string }
      delivery_cart_started: {
        Args: { p_id: string; p_token: string }
        Returns: string
      }
      delivery_request_create: {
        Args: {
          p_address: string
          p_km: number
          p_lat: number
          p_lng: number
          p_minutes: number
          p_name: string
          p_phone: string
        }
        Returns: Json
      }
      delivery_request_status: {
        Args: { p_id: string; p_token: string }
        Returns: string
      }
      edit_order_apply: {
        Args: { p_items: Json; p_order_id: string; p_total: number }
        Returns: Json
      }
      eta_accuracy: { Args: { p_days?: number }; Returns: Json }
      eta_features: { Args: { p_order: string }; Returns: Json }
      eta_learn: { Args: Record<PropertyKey, never>; Returns: undefined }
      eta_predict: { Args: { p_order: string }; Returns: number }
      eta_raw: { Args: { f: Json }; Returns: number }
      eta_record: { Args: { p_order: string }; Returns: undefined }
      event_deposit_split: {
        Args: { p_total: number }
        Returns: Record<string, unknown>
      }
      event_deposit_start: {
        Args: { p_booking: string; p_phone: string }
        Returns: Json
      }
      event_deposit_status: { Args: { p_booking: string }; Returns: Json }
      event_quote: {
        Args: { p_addons: Json; p_guests: number; p_package: string }
        Returns: number
      }
      game_bon_approve: { Args: { p_run: string }; Returns: string }
      game_bon_bot: { Args: { p: Json }; Returns: boolean }
      game_bon_claim: {
        Args: { p_entry: string; p_run: string }
        Returns: boolean
      }
      game_bon_finish: {
        Args: { p_play: Json; p_run: string; p_score: number }
        Returns: string
      }
      game_bon_look: {
        Args: { p_play: Json; p_score: number; p_seconds: number }
        Returns: string
      }
      game_bot: { Args: { p: Json }; Returns: boolean }
      game_check: { Args: { p_data: Json; p_run: string }; Returns: boolean }
      game_contest: {
        Args: { p_entry?: string; p_game: string }
        Returns: Json
      }
      game_drink_gift: {
        Args: { p_device: string; p_play: string }
        Returns: Json
      }
      game_drink_phone: {
        Args: { p_by: string; p_code: string; p_phone: string }
        Returns: boolean
      }
      game_drink_phone_used: {
        Args: { p_but: string; p_phone: string }
        Returns: boolean
      }
      game_drink_spent: { Args: { p_order: string }; Returns: boolean }
      game_enter: {
        Args: { p_game: string; p_name: string; p_run?: string }
        Returns: Json
      }
      game_entry_of: { Args: { p_entry: string }; Returns: string }
      game_finish:
        | { Args: { p_run: string; p_score: number }; Returns: string }
        | {
            Args: { p_play: Json; p_run: string; p_score: number }
            Returns: string
          }
      game_gift: { Args: { p_device: string; p_run: string }; Returns: Json }
      game_gift_done: {
        Args: { p_by: string; p_code: string; p_order: string }
        Returns: boolean
      }
      game_gift_hold: {
        Args: { p_by: string; p_code: string; p_topping: string }
        Returns: string
      }
      game_group: { Args: { p_code: string; p_entry?: string }; Returns: Json }
      game_group_join: {
        Args: { p_code: string; p_entry: string }
        Returns: boolean
      }
      game_group_open: { Args: { p_entry: string }; Returns: string }
      game_order: {
        Args: { p_game: string; p_order: string }
        Returns: boolean
      }
      game_play: {
        Args: {
          p_first: boolean
          p_first_shift?: boolean
          p_game: string
          p_shift?: string
          p_today: boolean
        }
        Returns: string
      }
      game_play_end: {
        Args: {
          p_id: string
          p_play?: Json
          p_result?: string
          p_served?: number
          p_stars?: number
        }
        Returns: undefined
      }
      game_same_name: { Args: { a: string; b: string }; Returns: boolean }
      game_scores: {
        Args: { p_entry?: string; p_game: string }
        Returns: number[]
      }
      game_start: {
        Args: { p_entry?: string; p_game: string }
        Returns: string
      }
      game_table: { Args: { p_entry?: string; p_game: string }; Returns: Json }
      game_terms: {
        Args: { p_entry: string; p_version: string }
        Returns: boolean
      }
      game_void: { Args: { p_run: string }; Returns: undefined }
      generate_daily_order_number: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_public_event_settings: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_webhook_secret: { Args: Record<PropertyKey, never>; Returns: string }
      group_attach: {
        Args: { p_code: string; p_name: string; p_order: string }
        Returns: Json
      }
      group_create: {
        Args: { p_dine_in: boolean; p_name: string; p_phone: string }
        Returns: Json
      }
      group_get: { Args: { p_code: string }; Returns: Json }
      group_hash: { Args: { t: string }; Returns: string }
      group_is_organizer: {
        Args: {
          g: Omit<
            Database["public"]["Tables"]["order_groups"]["Row"],
            Database["public"]["Tables"]["order_groups"]["ComputedFields"]
          >
          p_secret: string
        }
        Returns: boolean
      }
      group_late_choice: {
        Args: {
          p_code: string
          p_order: string
          p_secret: string
          p_separate: boolean
        }
        Returns: Json
      }
      group_lock: { Args: { p_code: string; p_secret: string }; Returns: Json }
      group_order_in_payment: {
        Args: {
          o: Omit<
            Database["public"]["Tables"]["orders"]["Row"],
            Database["public"]["Tables"]["orders"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      group_pay_info: {
        Args: { p_code: string; p_order: string; p_secret: string }
        Returns: Json
      }
      group_remove: {
        Args: { p_code: string; p_order: string; p_secret: string }
        Returns: Json
      }
      group_send_without_unpaid: {
        Args: { p_code: string; p_secret: string }
        Returns: Json
      }
      group_stuck_tick: { Args: Record<PropertyKey, never>; Returns: undefined }
      group_token: { Args: Record<PropertyKey, never>; Returns: string }
      group_try_release: { Args: { p_group: string }; Returns: boolean }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      has_role_admin: { Args: { _uid: string }; Returns: boolean }
      inventory_adjust: {
        Args: { p_delta: number; p_item: string }
        Returns: number
      }
      inventory_set_quantity: {
        Args: { p_item: string; p_qty: number }
        Returns: number
      }
      is_approved_courier: { Args: { _uid: string }; Returns: boolean }
      is_attack_mode_active: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      is_ip_blocked: { Args: { p_ip: string }; Returns: boolean }
      kitchen_ack_stuck_group: { Args: { p_group: string }; Returns: boolean }
      kitchen_burgers_in_prep: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      kitchen_busy_answer: {
        Args: { p_event_id: string; p_need_help: boolean }
        Returns: undefined
      }
      kitchen_busy_status: { Args: Record<PropertyKey, never>; Returns: Json }
      kitchen_customers_active: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      kitchen_deliveries_today: {
        Args: Record<PropertyKey, never>
        Returns: {
          address: string
          bon_queue_number: number
          claimed_at: string
          courier_called_at: string
          courier_id: string
          courier_name: string
          courier_on_way_at: string
          courier_phone: string
          created_at: string
          customer_name: string
          delivered_at: string
          delivered_by: string
          id: string
          order_status: string
          status: string
        }[]
      }
      kitchen_has_open_orders: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      kitchen_reminder_shown: { Args: { p_title: string }; Returns: undefined }
      kitchen_send_group: { Args: { p_group: string }; Returns: Json }
      kitchen_staff_today: { Args: Record<PropertyKey, never>; Returns: Json }
      kitchen_staff_toggle: { Args: { p_staff_id: string }; Returns: Json }
      kitchen_stock_count: { Args: { p_counts: Json }; Returns: undefined }
      kitchen_stuck_groups: { Args: Record<PropertyKey, never>; Returns: Json }
      kitchen_task_count: {
        Args: { p_counts: Json; p_run_id: string }
        Returns: undefined
      }
      kitchen_task_set: {
        Args: { p_done: boolean; p_run_id: string }
        Returns: undefined
      }
      kitchen_task_skip: { Args: { p_run_id: string }; Returns: undefined }
      kitchen_tasks_today: { Args: Record<PropertyKey, never>; Returns: Json }
      kitchen_touch: { Args: Record<PropertyKey, never>; Returns: undefined }
      mark_delivery_delivered: {
        Args: { p_request_id: string }
        Returns: string
      }
      mark_order_paid: { Args: { p_order_id: string }; Returns: number }
      next_daily_queue_number: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      notify_orders_almost_ready: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      order_burger_count: { Args: { p_order: string }; Returns: number }
      order_ready_sms_claim: { Args: { p_order: string }; Returns: Json }
      order_side_count: { Args: { p_order: string }; Returns: number }
      order_sms_optin: {
        Args: { p_order: string; p_phone: string }
        Returns: boolean
      }
      otp_norm_phone: { Args: { p: string }; Returns: string }
      otp_request: { Args: { p_phone: string }; Returns: Json }
      otp_request_status: { Args: { p_req: number }; Returns: string }
      otp_verify: { Args: { p_code: string; p_phone: string }; Returns: Json }
      pay_order_from_soldier_fund: {
        Args: { p_order_id: string }
        Returns: number
      }
      payreq_get: { Args: { p_token: string }; Returns: Json }
      payreq_start: {
        Args: { p_email: string; p_name: string; p_token: string }
        Returns: Json
      }
      pos_business: { Args: Record<PropertyKey, never>; Returns: Json }
      pos_close_day: {
        Args: {
          p_closed_by_name: string
          p_counted_cash: number
          p_note: string
        }
        Returns: {
          closed_at: string
          closed_by: string | null
          closed_by_name: string | null
          counted_cash: number | null
          from_seq: number | null
          id: string
          note: string | null
          report: NonNullable<Json>
          to_seq: number | null
          z_number: number
        }
        SetofOptions: {
          from: "*"
          to: "pos_z_reports"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pos_doc_hash: {
        Args: { p_payload: Json; p_prev: string }
        Returns: string
      }
      pos_issue_cash_invoice: {
        Args: {
          p_cash_received: number
          p_extra_items: Json
          p_order_id: string
          p_shift_id: string
        }
        Returns: {
          before_vat: number
          business: NonNullable<Json>
          cash_received: number | null
          change_given: number | null
          customer_name: string | null
          doc_number: number
          doc_type: string
          hash: string
          id: string
          issued_at: string
          issued_by: string | null
          items: NonNullable<Json>
          order_id: string | null
          order_number: string | null
          payment_method: string
          prev_hash: string | null
          print_count: number
          reason: string | null
          refers_to: string | null
          seq: number
          shift_id: string | null
          total: number
          vat_amount: number
          vat_rate: number
        }
        SetofOptions: {
          from: "*"
          to: "pos_documents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pos_issue_credit_invoice: {
        Args: { p_document_id: string; p_reason: string }
        Returns: {
          before_vat: number
          business: NonNullable<Json>
          cash_received: number | null
          change_given: number | null
          customer_name: string | null
          doc_number: number
          doc_type: string
          hash: string
          id: string
          issued_at: string
          issued_by: string | null
          items: NonNullable<Json>
          order_id: string | null
          order_number: string | null
          payment_method: string
          prev_hash: string | null
          print_count: number
          reason: string | null
          refers_to: string | null
          seq: number
          shift_id: string | null
          total: number
          vat_amount: number
          vat_rate: number
        }
        SetofOptions: {
          from: "*"
          to: "pos_documents"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      pos_mark_printed: { Args: { p_document_id: string }; Returns: number }
      pos_next_number: { Args: { p_type: string }; Returns: number }
      pos_require_staff: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      pull_fridge_for_menu_id: {
        Args: { p_menu_id: string; p_order_id: string; p_qty: number }
        Returns: undefined
      }
      push_caller_is_staff: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      push_sub_order_ok: {
        Args: { p_order: string; p_phone: string }
        Returns: boolean
      }
      record_job_page_event: {
        Args: { p_event: string; p_visitor: string }
        Returns: undefined
      }
      record_rate_limit_attempt: {
        Args: { p_action: string; p_ip_address?: string; p_key: string }
        Returns: undefined
      }
      reopen_sms_day_ok: {
        Args: { p_day: string; p_requested: string }
        Returns: boolean
      }
      reopen_sms_request: {
        Args: { p_name: string; p_phone: string }
        Returns: Json
      }
      reopen_sms_send_all: { Args: Record<PropertyKey, never>; Returns: number }
      reopen_sms_staff_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      reping_kitchen_for_pending_orders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      resolve_fridge_menu_ids: { Args: { p_value: string }; Returns: string[] }
      restaurant_auto_high_load: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      restore_fridge_for_menu_id: {
        Args: { p_menu_id: string; p_order_id: string; p_qty: number }
        Returns: undefined
      }
      restore_fridge_for_order_item: {
        Args: { p_order_id: string; p_row: Json }
        Returns: undefined
      }
      soldier_fund_balance: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      soldier_fund_public_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      staff_busy_check: { Args: Record<PropertyKey, never>; Returns: undefined }
      staff_calendar_feed: { Args: { p_token: string }; Returns: Json }
      staff_caller_is_admin: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      staff_caller_is_kitchen: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      staff_clockout_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      staff_closing_nudge: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      staff_config: { Args: { p_key: string }; Returns: string }
      staff_current_shift: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          ends_at: string
          id: string
          shift_date: string
          starts_at: string
        }
        SetofOptions: {
          from: "*"
          to: "staff_shifts"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      staff_day_brief: { Args: { p_date: string }; Returns: Json }
      staff_day_label: { Args: { p_day: string }; Returns: string }
      staff_day_sold: {
        Args: { p_date: string; p_pattern: string }
        Returns: number
      }
      staff_decide_appeal: {
        Args: { p_appeal_id: string; p_approve: boolean }
        Returns: undefined
      }
      staff_decide_early: {
        Args: { p_approve: boolean; p_request_id: string }
        Returns: undefined
      }
      staff_encouragements: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      staff_ensure_week: { Args: { p_week_start: string }; Returns: undefined }
      staff_ensure_week_impl: {
        Args: { p_week_start: string }
        Returns: undefined
      }
      staff_give_idle_task: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      staff_is_employee_day: { Args: { p_date: string }; Returns: boolean }
      staff_issue_link: { Args: { p_staff_id: string }; Returns: string }
      staff_meals_json: { Args: { p_staff_id: string }; Returns: Json }
      staff_member_by_token: {
        Args: { p_token: string }
        Returns: {
          active: boolean
          color: string | null
          created_at: string
          display_name: string
          id: string
          is_owner: boolean
          sort_order: number
          token_hash: string | null
        }
        SetofOptions: {
          from: "*"
          to: "staff_members"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      staff_month_minutes: { Args: { p_staff_id: string }; Returns: number }
      staff_morning_brief: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      staff_notify_once: {
        Args: {
          p_body: string
          p_key: string
          p_kind: string
          p_staff: string[]
          p_title: string
          p_url?: string
        }
        Returns: undefined
      }
      staff_notify_tick: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      staff_owner_assign: {
        Args: {
          p_on: boolean
          p_shift_id: string
          p_staff_id: string
          p_token: string
        }
        Returns: undefined
      }
      staff_owner_brief: { Args: { p_token: string }; Returns: Json }
      staff_owner_by_token: {
        Args: { p_token: string }
        Returns: {
          active: boolean
          color: string | null
          created_at: string
          display_name: string
          id: string
          is_owner: boolean
          sort_order: number
          token_hash: string | null
        }
        SetofOptions: {
          from: "*"
          to: "staff_members"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      staff_owner_job_application_update: {
        Args: { p_action: string; p_application_id: string; p_token: string }
        Returns: undefined
      }
      staff_owner_job_applications: { Args: { p_token: string }; Returns: Json }
      staff_owner_job_page_stats: { Args: { p_token: string }; Returns: Json }
      staff_owner_order_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      staff_owner_payreq_create: {
        Args: { p_amount: number; p_description?: string; p_token: string }
        Returns: Json
      }
      staff_owner_payreqs: { Args: { p_token: string }; Returns: Json }
      staff_owner_publish: {
        Args: { p_token: string; p_week_start: string }
        Returns: undefined
      }
      staff_owner_task_move: {
        Args: { p_id: string; p_token: string; p_up: boolean }
        Returns: undefined
      }
      staff_owner_task_remove: {
        Args: { p_id: string; p_token: string }
        Returns: undefined
      }
      staff_owner_task_save: {
        Args: {
          p_id: string
          p_kind: string
          p_per_week?: number
          p_section?: string
          p_title: string
          p_token: string
          p_weekday?: number
        }
        Returns: string
      }
      staff_owner_tasks: { Args: { p_token: string }; Returns: Json }
      staff_owner_week: {
        Args: { p_token: string; p_week_start: string }
        Returns: Json
      }
      staff_patty_text: { Args: { p_date: string }; Returns: string }
      staff_portal_appeal: {
        Args: { p_entry_id: string; p_time: string; p_token: string }
        Returns: undefined
      }
      staff_portal_help: { Args: { p_token: string }; Returns: Json }
      staff_portal_help_answer: {
        Args: { p_coming: boolean; p_event_id: string; p_token: string }
        Returns: undefined
      }
      staff_portal_me: { Args: { p_token: string }; Returns: Json }
      staff_portal_meal_add: {
        Args: { p_item_id: string; p_token: string }
        Returns: string
      }
      staff_portal_meal_remove: {
        Args: { p_log_id: string; p_token: string }
        Returns: undefined
      }
      staff_portal_on_shift: {
        Args: {
          me: Omit<
            Database["public"]["Tables"]["staff_members"]["Row"],
            Database["public"]["Tables"]["staff_members"]["ComputedFields"]
          >
          v_shift: Omit<
            Database["public"]["Tables"]["staff_shifts"]["Row"],
            Database["public"]["Tables"]["staff_shifts"]["ComputedFields"]
          >
        }
        Returns: boolean
      }
      staff_portal_push: {
        Args: {
          p_auth: string
          p_endpoint: string
          p_p256dh: string
          p_token: string
        }
        Returns: undefined
      }
      staff_portal_stock_set: {
        Args: {
          p_item_id: string
          p_level: string
          p_qty?: number
          p_token: string
        }
        Returns: undefined
      }
      staff_portal_submit: {
        Args: { p_dates: string[]; p_token: string; p_week_start: string }
        Returns: undefined
      }
      staff_portal_task_set: {
        Args: {
          p_counts?: Json
          p_done: boolean
          p_run_id: string
          p_token: string
        }
        Returns: undefined
      }
      staff_portal_tasks: { Args: { p_token: string }; Returns: Json }
      staff_portal_waste_add: {
        Args: {
          p_item_id: string
          p_qty: number
          p_reason: string
          p_token: string
          p_what?: string
        }
        Returns: undefined
      }
      staff_portal_waste_list: { Args: { p_token: string }; Returns: Json }
      staff_portal_waste_remove: {
        Args: { p_log_id: string; p_token: string }
        Returns: undefined
      }
      staff_push_expired: {
        Args: { p_endpoints: string[]; p_secret: string }
        Returns: undefined
      }
      staff_really_quiet: { Args: Record<PropertyKey, never>; Returns: boolean }
      staff_record_count: {
        Args: { p_counts: Json; p_run_id: string; p_staff: string }
        Returns: undefined
      }
      staff_send_messages: { Args: { p_msgs: Json }; Returns: undefined }
      staff_set_day_closed: {
        Args: { p_closed: boolean; p_day: string }
        Returns: undefined
      }
      staff_shift_summaries: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      staff_stock_amount_text: {
        Args: {
          p_item: Omit<
            Database["public"]["Tables"]["staff_stock_items"]["Row"],
            Database["public"]["Tables"]["staff_stock_items"]["ComputedFields"]
          >
          p_qty: number
        }
        Returns: string
      }
      staff_stock_json: { Args: Record<PropertyKey, never>; Returns: Json }
      staff_stock_purchase: {
        Args: {
          p_price?: number
          p_qty: number
          p_report_id: string
          p_source?: string
        }
        Returns: undefined
      }
      staff_stock_to_inventory: {
        Args: {
          p_item: Omit<
            Database["public"]["Tables"]["staff_stock_items"]["Row"],
            Database["public"]["Tables"]["staff_stock_items"]["ComputedFields"]
          >
          p_qty: number
        }
        Returns: undefined
      }
      staff_submission_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      staff_supplier_needs_count: {
        Args: { p_supplier: string }
        Returns: boolean
      }
      staff_supplier_reminders: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      staff_tasks_ensure: { Args: { p_date: string }; Returns: undefined }
      staff_tasks_json: { Args: { p_date: string }; Returns: Json }
      staff_thaw_text: {
        Args: { p_date: string; p_what: string }
        Returns: string
      }
      staff_untouched_alert: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      staff_weekday_name: { Args: { p_dow: number }; Returns: string }
      unmark_order_paid: { Args: { p_order_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "admin" | "kitchen" | "courier"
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
      app_role: ["admin", "kitchen", "courier"],
    },
  },
} as const
