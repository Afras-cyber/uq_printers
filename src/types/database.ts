export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
      audit_log: {
        Row: {
          action: string;
          actor: string | null;
          actor_label: string;
          created_at: string;
          diff: NonNullable<Json>;
          id: string;
          row_id: string | null;
          table_name: string | null;
        };
        ComputedFields: never;
        Insert: {
          action: string;
          actor?: string | null;
          actor_label?: string;
          created_at?: string;
          diff?: NonNullable<Json>;
          id?: string;
          row_id?: string | null;
          table_name?: string | null;
        };
        Update: {
          action?: string;
          actor?: string | null;
          actor_label?: string;
          created_at?: string;
          diff?: NonNullable<Json>;
          id?: string;
          row_id?: string | null;
          table_name?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_fkey";
            columns: ["actor"];
            isOneToOne: false;
            referencedRelation: "staff_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      bank_details: {
        Row: {
          account_name: string;
          account_number: string;
          bank_name: string;
          branch: string | null;
          created_at: string;
          id: string;
          singleton: boolean;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          account_name: string;
          account_number: string;
          bank_name: string;
          branch?: string | null;
          created_at?: string;
          id?: string;
          singleton?: boolean;
          updated_at?: string;
        };
        Update: {
          account_name?: string;
          account_number?: string;
          bank_name?: string;
          branch?: string | null;
          created_at?: string;
          id?: string;
          singleton?: boolean;
          updated_at?: string;
        };
        Relationships: [];
      };
      categories: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          kind: Database["public"]["Enums"]["product_kind"];
          name: string;
          name_i18n: NonNullable<Json>;
          parent_id: string | null;
          slug: string;
          sort: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          kind: Database["public"]["Enums"]["product_kind"];
          name: string;
          name_i18n?: NonNullable<Json>;
          parent_id?: string | null;
          slug: string;
          sort?: number;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          kind?: Database["public"]["Enums"]["product_kind"];
          name?: string;
          name_i18n?: NonNullable<Json>;
          parent_id?: string | null;
          slug?: string;
          sort?: number;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "categories_parent_id_fkey";
            columns: ["parent_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      closures: {
        Row: {
          created_at: string;
          date: string;
          id: string;
          kind: Database["public"]["Enums"]["closure_kind"];
          reason: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          date: string;
          id?: string;
          kind?: Database["public"]["Enums"]["closure_kind"];
          reason: string;
          updated_at?: string;
        };
        Update: {
          created_at?: string;
          date?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["closure_kind"];
          reason?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      coupon_redemptions: {
        Row: {
          coupon_id: string;
          created_at: string;
          id: string;
          order_id: string;
          phone: string;
        };
        ComputedFields: never;
        Insert: {
          coupon_id: string;
          created_at?: string;
          id?: string;
          order_id: string;
          phone: string;
        };
        Update: {
          coupon_id?: string;
          created_at?: string;
          id?: string;
          order_id?: string;
          phone?: string;
        };
        Relationships: [
          {
            foreignKeyName: "coupon_redemptions_coupon_id_fkey";
            columns: ["coupon_id"];
            isOneToOne: false;
            referencedRelation: "coupons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "coupon_redemptions_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      coupons: {
        Row: {
          code: string;
          created_at: string;
          id: string;
          is_active: boolean;
          max_uses: number | null;
          offer_id: string;
          per_phone_limit: number | null;
          updated_at: string;
          used_count: number;
        };
        ComputedFields: never;
        Insert: {
          code: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          max_uses?: number | null;
          offer_id: string;
          per_phone_limit?: number | null;
          updated_at?: string;
          used_count?: number;
        };
        Update: {
          code?: string;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          max_uses?: number | null;
          offer_id?: string;
          per_phone_limit?: number | null;
          updated_at?: string;
          used_count?: number;
        };
        Relationships: [
          {
            foreignKeyName: "coupons_offer_id_fkey";
            columns: ["offer_id"];
            isOneToOne: false;
            referencedRelation: "offers";
            referencedColumns: ["id"];
          },
        ];
      };
      customer_notes: {
        Row: {
          body: string;
          created_at: string;
          customer_id: string;
          id: string;
          staff_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          customer_id: string;
          id?: string;
          staff_id?: string | null;
        };
        Update: {
          body?: string;
          created_at?: string;
          customer_id?: string;
          id?: string;
          staff_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "customer_notes_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "customer_notes_staff_id_fkey";
            columns: ["staff_id"];
            isOneToOne: false;
            referencedRelation: "staff_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      customers: {
        Row: {
          anonymized_at: string | null;
          blocked_reason: string | null;
          cancelled_orders_count: number;
          completed_orders_count: number;
          created_at: string;
          email: string | null;
          first_order_at: string | null;
          id: string;
          is_blocked: boolean;
          largest_order_cents: number;
          last_order_at: string | null;
          lifetime_spend_cents: number;
          marketing_opt_in: boolean;
          name: string | null;
          orders_count: number;
          phone_e164: string;
          tags: string[];
          updated_at: string;
          whatsapp_phone: string | null;
        };
        ComputedFields: never;
        Insert: {
          anonymized_at?: string | null;
          blocked_reason?: string | null;
          cancelled_orders_count?: number;
          completed_orders_count?: number;
          created_at?: string;
          email?: string | null;
          first_order_at?: string | null;
          id?: string;
          is_blocked?: boolean;
          largest_order_cents?: number;
          last_order_at?: string | null;
          lifetime_spend_cents?: number;
          marketing_opt_in?: boolean;
          name?: string | null;
          orders_count?: number;
          phone_e164: string;
          tags?: string[];
          updated_at?: string;
          whatsapp_phone?: string | null;
        };
        Update: {
          anonymized_at?: string | null;
          blocked_reason?: string | null;
          cancelled_orders_count?: number;
          completed_orders_count?: number;
          created_at?: string;
          email?: string | null;
          first_order_at?: string | null;
          id?: string;
          is_blocked?: boolean;
          largest_order_cents?: number;
          last_order_at?: string | null;
          lifetime_spend_cents?: number;
          marketing_opt_in?: boolean;
          name?: string | null;
          orders_count?: number;
          phone_e164?: string;
          tags?: string[];
          updated_at?: string;
          whatsapp_phone?: string | null;
        };
        Relationships: [];
      };
      delivery_areas: {
        Row: {
          cod_allowed: boolean;
          cod_fee_cents: number | null;
          created_at: string;
          fee_cents: number;
          free_delivery_eligible: boolean;
          id: string;
          is_active: boolean;
          local_delivery: boolean;
          name: string;
          sort: number;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          cod_allowed?: boolean;
          cod_fee_cents?: number | null;
          created_at?: string;
          fee_cents?: number;
          free_delivery_eligible?: boolean;
          id?: string;
          is_active?: boolean;
          local_delivery?: boolean;
          name: string;
          sort?: number;
          updated_at?: string;
        };
        Update: {
          cod_allowed?: boolean;
          cod_fee_cents?: number | null;
          created_at?: string;
          fee_cents?: number;
          free_delivery_eligible?: boolean;
          id?: string;
          is_active?: boolean;
          local_delivery?: boolean;
          name?: string;
          sort?: number;
          updated_at?: string;
        };
        Relationships: [];
      };
      design_events: {
        Row: {
          count: number;
          created_at: string;
          day: string;
          design_id: string;
          id: string;
          kind: Database["public"]["Enums"]["design_event_kind"];
        };
        ComputedFields: never;
        Insert: {
          count?: number;
          created_at?: string;
          day?: string;
          design_id: string;
          id?: string;
          kind: Database["public"]["Enums"]["design_event_kind"];
        };
        Update: {
          count?: number;
          created_at?: string;
          day?: string;
          design_id?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["design_event_kind"];
        };
        Relationships: [
          {
            foreignKeyName: "design_events_design_id_fkey";
            columns: ["design_id"];
            isOneToOne: false;
            referencedRelation: "gallery_designs";
            referencedColumns: ["id"];
          },
        ];
      };
      design_images: {
        Row: {
          alt: string;
          created_at: string;
          design_id: string;
          id: string;
          path: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          alt?: string;
          created_at?: string;
          design_id: string;
          id?: string;
          path: string;
          sort?: number;
        };
        Update: {
          alt?: string;
          created_at?: string;
          design_id?: string;
          id?: string;
          path?: string;
          sort?: number;
        };
        Relationships: [
          {
            foreignKeyName: "design_images_design_id_fkey";
            columns: ["design_id"];
            isOneToOne: false;
            referencedRelation: "gallery_designs";
            referencedColumns: ["id"];
          },
        ];
      };
      gallery_designs: {
        Row: {
          colours: string[];
          created_at: string;
          description: string | null;
          finishes: string[];
          id: string;
          is_published: boolean;
          languages: string[];
          occasions: string[];
          old_slugs: string[];
          papers: string[];
          pinned: boolean;
          quote_count: number;
          service_slug: string;
          sizes: string[];
          slug: string;
          title: string;
          title_i18n: NonNullable<Json>;
          trend_score: number;
          updated_at: string;
          view_count: number;
        };
        ComputedFields: never;
        Insert: {
          colours?: string[];
          created_at?: string;
          description?: string | null;
          finishes?: string[];
          id?: string;
          is_published?: boolean;
          languages?: string[];
          occasions?: string[];
          old_slugs?: string[];
          papers?: string[];
          pinned?: boolean;
          quote_count?: number;
          service_slug: string;
          sizes?: string[];
          slug: string;
          title: string;
          title_i18n?: NonNullable<Json>;
          trend_score?: number;
          updated_at?: string;
          view_count?: number;
        };
        Update: {
          colours?: string[];
          created_at?: string;
          description?: string | null;
          finishes?: string[];
          id?: string;
          is_published?: boolean;
          languages?: string[];
          occasions?: string[];
          old_slugs?: string[];
          papers?: string[];
          pinned?: boolean;
          quote_count?: number;
          service_slug?: string;
          sizes?: string[];
          slug?: string;
          title?: string;
          title_i18n?: NonNullable<Json>;
          trend_score?: number;
          updated_at?: string;
          view_count?: number;
        };
        Relationships: [
          {
            foreignKeyName: "gallery_designs_service_slug_fkey";
            columns: ["service_slug"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["slug"];
          },
        ];
      };
      idempotency_keys: {
        Row: {
          created_at: string;
          key: string;
          response: Json | null;
          scope: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          key: string;
          response?: Json | null;
          scope: string;
        };
        Update: {
          created_at?: string;
          key?: string;
          response?: Json | null;
          scope?: string;
        };
        Relationships: [];
      };
      notification_outbox: {
        Row: {
          attempts: number;
          channel: string;
          created_at: string;
          id: string;
          last_error: string | null;
          next_attempt_at: string;
          order_id: string | null;
          payload: NonNullable<Json>;
          sent_at: string | null;
          status: string;
          template: string;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          attempts?: number;
          channel?: string;
          created_at?: string;
          id?: string;
          last_error?: string | null;
          next_attempt_at?: string;
          order_id?: string | null;
          payload?: NonNullable<Json>;
          sent_at?: string | null;
          status?: string;
          template: string;
          updated_at?: string;
        };
        Update: {
          attempts?: number;
          channel?: string;
          created_at?: string;
          id?: string;
          last_error?: string | null;
          next_attempt_at?: string;
          order_id?: string | null;
          payload?: NonNullable<Json>;
          sent_at?: string | null;
          status?: string;
          template?: string;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "notification_outbox_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      offer_targets: {
        Row: {
          created_at: string;
          id: string;
          is_exclusion: boolean;
          offer_id: string;
          target_ref: string | null;
          target_type: Database["public"]["Enums"]["offer_target_type"];
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_exclusion?: boolean;
          offer_id: string;
          target_ref?: string | null;
          target_type: Database["public"]["Enums"]["offer_target_type"];
        };
        Update: {
          created_at?: string;
          id?: string;
          is_exclusion?: boolean;
          offer_id?: string;
          target_ref?: string | null;
          target_type?: Database["public"]["Enums"]["offer_target_type"];
        };
        Relationships: [
          {
            foreignKeyName: "offer_targets_offer_id_fkey";
            columns: ["offer_id"];
            isOneToOne: false;
            referencedRelation: "offers";
            referencedColumns: ["id"];
          },
        ];
      };
      offers: {
        Row: {
          auto_apply: boolean;
          banner_text: string | null;
          created_at: string;
          ends_at: string | null;
          id: string;
          is_active: boolean;
          kind: Database["public"]["Enums"]["offer_kind"];
          max_discount_cents: number | null;
          min_subtotal_cents: number | null;
          show_banner: boolean;
          stackable_with_free_delivery: boolean;
          starts_at: string;
          title: string;
          updated_at: string;
          value: number;
        };
        ComputedFields: never;
        Insert: {
          auto_apply?: boolean;
          banner_text?: string | null;
          created_at?: string;
          ends_at?: string | null;
          id?: string;
          is_active?: boolean;
          kind: Database["public"]["Enums"]["offer_kind"];
          max_discount_cents?: number | null;
          min_subtotal_cents?: number | null;
          show_banner?: boolean;
          stackable_with_free_delivery?: boolean;
          starts_at: string;
          title: string;
          updated_at?: string;
          value?: number;
        };
        Update: {
          auto_apply?: boolean;
          banner_text?: string | null;
          created_at?: string;
          ends_at?: string | null;
          id?: string;
          is_active?: boolean;
          kind?: Database["public"]["Enums"]["offer_kind"];
          max_discount_cents?: number | null;
          min_subtotal_cents?: number | null;
          show_banner?: boolean;
          stackable_with_free_delivery?: boolean;
          starts_at?: string;
          title?: string;
          updated_at?: string;
          value?: number;
        };
        Relationships: [];
      };
      opening_hours: {
        Row: {
          closes: string | null;
          created_at: string;
          id: string;
          is_closed: boolean;
          opens: string | null;
          updated_at: string;
          weekday: number;
        };
        ComputedFields: never;
        Insert: {
          closes?: string | null;
          created_at?: string;
          id?: string;
          is_closed?: boolean;
          opens?: string | null;
          updated_at?: string;
          weekday: number;
        };
        Update: {
          closes?: string | null;
          created_at?: string;
          id?: string;
          is_closed?: boolean;
          opens?: string | null;
          updated_at?: string;
          weekday?: number;
        };
        Relationships: [];
      };
      order_events: {
        Row: {
          actor_id: string | null;
          actor_type: string;
          created_at: string;
          from_status: Database["public"]["Enums"]["order_status"] | null;
          id: string;
          note: string | null;
          order_id: string;
          to_status: Database["public"]["Enums"]["order_status"];
        };
        ComputedFields: never;
        Insert: {
          actor_id?: string | null;
          actor_type: string;
          created_at?: string;
          from_status?: Database["public"]["Enums"]["order_status"] | null;
          id?: string;
          note?: string | null;
          order_id: string;
          to_status: Database["public"]["Enums"]["order_status"];
        };
        Update: {
          actor_id?: string | null;
          actor_type?: string;
          created_at?: string;
          from_status?: Database["public"]["Enums"]["order_status"] | null;
          id?: string;
          note?: string | null;
          order_id?: string;
          to_status?: Database["public"]["Enums"]["order_status"];
        };
        Relationships: [
          {
            foreignKeyName: "order_events_actor_id_fkey";
            columns: ["actor_id"];
            isOneToOne: false;
            referencedRelation: "staff_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_events_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      order_files: {
        Row: {
          created_at: string;
          id: string;
          kind: Database["public"]["Enums"]["order_file_kind"];
          mime: string;
          order_id: string;
          original_name: string | null;
          path: string;
          purged_at: string | null;
          size: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          kind: Database["public"]["Enums"]["order_file_kind"];
          mime: string;
          order_id: string;
          original_name?: string | null;
          path: string;
          purged_at?: string | null;
          size: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          kind?: Database["public"]["Enums"]["order_file_kind"];
          mime?: string;
          order_id?: string;
          original_name?: string | null;
          path?: string;
          purged_at?: string | null;
          size?: number;
        };
        Relationships: [
          {
            foreignKeyName: "order_files_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
        ];
      };
      order_items: {
        Row: {
          created_at: string;
          id: string;
          line_total_cents: number;
          name: string;
          order_id: string;
          product_id: string | null;
          qty: number;
          unit_price_cents: number;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          line_total_cents: number;
          name: string;
          order_id: string;
          product_id?: string | null;
          qty: number;
          unit_price_cents: number;
        };
        Update: {
          created_at?: string;
          id?: string;
          line_total_cents?: number;
          name?: string;
          order_id?: string;
          product_id?: string | null;
          qty?: number;
          unit_price_cents?: number;
        };
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_items_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      order_messages: {
        Row: {
          body: string;
          created_at: string;
          from_staff: boolean;
          id: string;
          order_id: string;
          staff_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          from_staff?: boolean;
          id?: string;
          order_id: string;
          staff_id?: string | null;
        };
        Update: {
          body?: string;
          created_at?: string;
          from_staff?: boolean;
          id?: string;
          order_id?: string;
          staff_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "order_messages_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_messages_staff_id_fkey";
            columns: ["staff_id"];
            isOneToOne: false;
            referencedRelation: "staff_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      order_notes: {
        Row: {
          body: string;
          created_at: string;
          id: string;
          order_id: string;
          staff_id: string | null;
        };
        ComputedFields: never;
        Insert: {
          body: string;
          created_at?: string;
          id?: string;
          order_id: string;
          staff_id?: string | null;
        };
        Update: {
          body?: string;
          created_at?: string;
          id?: string;
          order_id?: string;
          staff_id?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "order_notes_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "order_notes_staff_id_fkey";
            columns: ["staff_id"];
            isOneToOne: false;
            referencedRelation: "staff_profiles";
            referencedColumns: ["id"];
          },
        ];
      };
      order_transitions: {
        Row: {
          allowed_roles: Database["public"]["Enums"]["staff_role"][];
          customer_allowed: boolean;
          from_status: Database["public"]["Enums"]["order_status"];
          kind: Database["public"]["Enums"]["order_kind"];
          system_allowed: boolean;
          to_status: Database["public"]["Enums"]["order_status"];
        };
        ComputedFields: never;
        Insert: {
          allowed_roles?: Database["public"]["Enums"]["staff_role"][];
          customer_allowed?: boolean;
          from_status: Database["public"]["Enums"]["order_status"];
          kind: Database["public"]["Enums"]["order_kind"];
          system_allowed?: boolean;
          to_status: Database["public"]["Enums"]["order_status"];
        };
        Update: {
          allowed_roles?: Database["public"]["Enums"]["staff_role"][];
          customer_allowed?: boolean;
          from_status?: Database["public"]["Enums"]["order_status"];
          kind?: Database["public"]["Enums"]["order_kind"];
          system_allowed?: boolean;
          to_status?: Database["public"]["Enums"]["order_status"];
        };
        Relationships: [];
      };
      orders: {
        Row: {
          address: Json | null;
          cod_fee_cents: number;
          code: string;
          coupon_id: string | null;
          courier_name: string | null;
          created_at: string;
          customer_id: string | null;
          delivery_area_id: string | null;
          delivery_fee_cents: number;
          delivery_fee_pending: boolean;
          discount_cents: number;
          email: string | null;
          expires_at: string | null;
          fee_note: string | null;
          fulfilment: Database["public"]["Enums"]["fulfilment"] | null;
          id: string;
          idempotency_key: string | null;
          kind: Database["public"]["Enums"]["order_kind"];
          name: string;
          notes: string | null;
          payment_method: Database["public"]["Enums"]["payment_method"] | null;
          phone: string;
          placed_at: string;
          pricing_snapshot: NonNullable<Json>;
          reload_phone: string | null;
          reload_provider: string | null;
          status: Database["public"]["Enums"]["order_status"];
          subtotal_cents: number;
          total_cents: number;
          tracking_number: string | null;
          updated_at: string;
          fees_editable: boolean | null;
        };
        ComputedFields: "fees_editable";
        Insert: {
          address?: Json | null;
          cod_fee_cents?: number;
          code?: string;
          coupon_id?: string | null;
          courier_name?: string | null;
          created_at?: string;
          customer_id?: string | null;
          delivery_area_id?: string | null;
          delivery_fee_cents?: number;
          delivery_fee_pending?: boolean;
          discount_cents?: number;
          email?: string | null;
          expires_at?: string | null;
          fee_note?: string | null;
          fulfilment?: Database["public"]["Enums"]["fulfilment"] | null;
          id?: string;
          idempotency_key?: string | null;
          kind: Database["public"]["Enums"]["order_kind"];
          name: string;
          notes?: string | null;
          payment_method?: Database["public"]["Enums"]["payment_method"] | null;
          phone: string;
          placed_at?: string;
          pricing_snapshot?: NonNullable<Json>;
          reload_phone?: string | null;
          reload_provider?: string | null;
          status?: Database["public"]["Enums"]["order_status"];
          subtotal_cents?: number;
          total_cents?: number;
          tracking_number?: string | null;
          updated_at?: string;
        };
        Update: {
          address?: Json | null;
          cod_fee_cents?: number;
          code?: string;
          coupon_id?: string | null;
          courier_name?: string | null;
          created_at?: string;
          customer_id?: string | null;
          delivery_area_id?: string | null;
          delivery_fee_cents?: number;
          delivery_fee_pending?: boolean;
          discount_cents?: number;
          email?: string | null;
          expires_at?: string | null;
          fee_note?: string | null;
          fulfilment?: Database["public"]["Enums"]["fulfilment"] | null;
          id?: string;
          idempotency_key?: string | null;
          kind?: Database["public"]["Enums"]["order_kind"];
          name?: string;
          notes?: string | null;
          payment_method?: Database["public"]["Enums"]["payment_method"] | null;
          phone?: string;
          placed_at?: string;
          pricing_snapshot?: NonNullable<Json>;
          reload_phone?: string | null;
          reload_provider?: string | null;
          status?: Database["public"]["Enums"]["order_status"];
          subtotal_cents?: number;
          total_cents?: number;
          tracking_number?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "orders_coupon_id_fkey";
            columns: ["coupon_id"];
            isOneToOne: false;
            referencedRelation: "coupons";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orders_customer_id_fkey";
            columns: ["customer_id"];
            isOneToOne: false;
            referencedRelation: "customers";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "orders_delivery_area_id_fkey";
            columns: ["delivery_area_id"];
            isOneToOne: false;
            referencedRelation: "delivery_areas";
            referencedColumns: ["id"];
          },
        ];
      };
      payments: {
        Row: {
          amount_cents: number;
          created_at: string;
          id: string;
          method: Database["public"]["Enums"]["payment_method"];
          order_id: string;
          reject_reason: string | null;
          reviewed_at: string | null;
          reviewed_by: string | null;
          slip_file_id: string | null;
          status: Database["public"]["Enums"]["payment_status"];
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          created_at?: string;
          id?: string;
          method: Database["public"]["Enums"]["payment_method"];
          order_id: string;
          reject_reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          slip_file_id?: string | null;
          status?: Database["public"]["Enums"]["payment_status"];
          updated_at?: string;
        };
        Update: {
          amount_cents?: number;
          created_at?: string;
          id?: string;
          method?: Database["public"]["Enums"]["payment_method"];
          order_id?: string;
          reject_reason?: string | null;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          slip_file_id?: string | null;
          status?: Database["public"]["Enums"]["payment_status"];
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payments_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: false;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_reviewed_by_fkey";
            columns: ["reviewed_by"];
            isOneToOne: false;
            referencedRelation: "staff_profiles";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payments_slip_file_id_fkey";
            columns: ["slip_file_id"];
            isOneToOne: false;
            referencedRelation: "order_files";
            referencedColumns: ["id"];
          },
        ];
      };
      product_images: {
        Row: {
          alt: string;
          created_at: string;
          id: string;
          path: string;
          product_id: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          alt?: string;
          created_at?: string;
          id?: string;
          path: string;
          product_id: string;
          sort?: number;
        };
        Update: {
          alt?: string;
          created_at?: string;
          id?: string;
          path?: string;
          product_id?: string;
          sort?: number;
        };
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_fkey";
            columns: ["product_id"];
            isOneToOne: false;
            referencedRelation: "products";
            referencedColumns: ["id"];
          },
        ];
      };
      products: {
        Row: {
          category_id: string;
          compare_at_cents: number | null;
          created_at: string;
          description: string | null;
          grade: string | null;
          id: string;
          is_published: boolean;
          kind: Database["public"]["Enums"]["product_kind"];
          low_stock_at: number | null;
          medium: string | null;
          name: string;
          name_i18n: NonNullable<Json>;
          old_slugs: string[];
          price_cents: number;
          search: unknown;
          slug: string;
          stock_qty: number | null;
          subject: string | null;
          updated_at: string;
          year: number | null;
        };
        ComputedFields: never;
        Insert: {
          category_id: string;
          compare_at_cents?: number | null;
          created_at?: string;
          description?: string | null;
          grade?: string | null;
          id?: string;
          is_published?: boolean;
          kind: Database["public"]["Enums"]["product_kind"];
          low_stock_at?: number | null;
          medium?: string | null;
          name: string;
          name_i18n?: NonNullable<Json>;
          old_slugs?: string[];
          price_cents: number;
          search?: never;
          slug: string;
          stock_qty?: number | null;
          subject?: string | null;
          updated_at?: string;
          year?: number | null;
        };
        Update: {
          category_id?: string;
          compare_at_cents?: number | null;
          created_at?: string;
          description?: string | null;
          grade?: string | null;
          id?: string;
          is_published?: boolean;
          kind?: Database["public"]["Enums"]["product_kind"];
          low_stock_at?: number | null;
          medium?: string | null;
          name?: string;
          name_i18n?: NonNullable<Json>;
          old_slugs?: string[];
          price_cents?: number;
          search?: never;
          slug?: string;
          stock_qty?: number | null;
          subject?: string | null;
          updated_at?: string;
          year?: number | null;
        };
        Relationships: [
          {
            foreignKeyName: "products_category_id_fkey";
            columns: ["category_id"];
            isOneToOne: false;
            referencedRelation: "categories";
            referencedColumns: ["id"];
          },
        ];
      };
      quote_lines: {
        Row: {
          amount_cents: number;
          created_at: string;
          id: string;
          label: string;
          quote_id: string;
          sort: number;
        };
        ComputedFields: never;
        Insert: {
          amount_cents: number;
          created_at?: string;
          id?: string;
          label: string;
          quote_id: string;
          sort?: number;
        };
        Update: {
          amount_cents?: number;
          created_at?: string;
          id?: string;
          label?: string;
          quote_id?: string;
          sort?: number;
        };
        Relationships: [
          {
            foreignKeyName: "quote_lines_quote_id_fkey";
            columns: ["quote_id"];
            isOneToOne: false;
            referencedRelation: "quotes";
            referencedColumns: ["id"];
          },
        ];
      };
      quotes: {
        Row: {
          accepted_at: string | null;
          created_at: string;
          design_id: string | null;
          id: string;
          order_id: string;
          sent_at: string | null;
          service_slug: string;
          spec: NonNullable<Json>;
          status: string;
          updated_at: string;
          valid_until: string | null;
        };
        ComputedFields: never;
        Insert: {
          accepted_at?: string | null;
          created_at?: string;
          design_id?: string | null;
          id?: string;
          order_id: string;
          sent_at?: string | null;
          service_slug: string;
          spec?: NonNullable<Json>;
          status?: string;
          updated_at?: string;
          valid_until?: string | null;
        };
        Update: {
          accepted_at?: string | null;
          created_at?: string;
          design_id?: string | null;
          id?: string;
          order_id?: string;
          sent_at?: string | null;
          service_slug?: string;
          spec?: NonNullable<Json>;
          status?: string;
          updated_at?: string;
          valid_until?: string | null;
        };
        Relationships: [
          {
            foreignKeyName: "quotes_design_id_fkey";
            columns: ["design_id"];
            isOneToOne: false;
            referencedRelation: "gallery_designs";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "quotes_order_id_fkey";
            columns: ["order_id"];
            isOneToOne: true;
            referencedRelation: "orders";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "quotes_service_slug_fkey";
            columns: ["service_slug"];
            isOneToOne: false;
            referencedRelation: "services";
            referencedColumns: ["slug"];
          },
        ];
      };
      rate_limits: {
        Row: {
          count: number;
          key: string;
          window_start: string;
        };
        ComputedFields: never;
        Insert: {
          count?: number;
          key: string;
          window_start: string;
        };
        Update: {
          count?: number;
          key?: string;
          window_start?: string;
        };
        Relationships: [];
      };
      services: {
        Row: {
          config: NonNullable<Json>;
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          name_i18n: NonNullable<Json>;
          slug: string;
          sort: number;
          summary: string | null;
          summary_i18n: NonNullable<Json>;
          updated_at: string;
        };
        ComputedFields: never;
        Insert: {
          config?: NonNullable<Json>;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          name_i18n?: NonNullable<Json>;
          slug: string;
          sort?: number;
          summary?: string | null;
          summary_i18n?: NonNullable<Json>;
          updated_at?: string;
        };
        Update: {
          config?: NonNullable<Json>;
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          name_i18n?: NonNullable<Json>;
          slug?: string;
          sort?: number;
          summary?: string | null;
          summary_i18n?: NonNullable<Json>;
          updated_at?: string;
        };
        Relationships: [];
      };
      shop_settings: {
        Row: {
          address: string | null;
          cod_fee_cents: number;
          cod_fee_enabled: boolean;
          cod_fee_waive_above_cents: number | null;
          cod_fee_waived_with_free_delivery: boolean;
          courier_fee_hint: string | null;
          created_at: string;
          customer_retention_enabled: boolean;
          customer_retention_years: number;
          email: string | null;
          emergency_closed: boolean;
          emergency_message: string | null;
          free_delivery_banner: string | null;
          free_delivery_enabled: boolean;
          free_delivery_ends_at: string | null;
          free_delivery_fulfilment: Database["public"]["Enums"]["fulfilment"][];
          free_delivery_min_subtotal_cents: number | null;
          free_delivery_starts_at: string | null;
          id: string;
          phone: string | null;
          quote_valid_days: number;
          reload_max_cents: number;
          reload_min_cents: number;
          reload_providers: string[];
          shop_name: string;
          singleton: boolean;
          unpaid_expiry_days: number;
          updated_at: string;
          whatsapp_number: string | null;
        };
        ComputedFields: never;
        Insert: {
          address?: string | null;
          cod_fee_cents?: number;
          cod_fee_enabled?: boolean;
          cod_fee_waive_above_cents?: number | null;
          cod_fee_waived_with_free_delivery?: boolean;
          courier_fee_hint?: string | null;
          created_at?: string;
          customer_retention_enabled?: boolean;
          customer_retention_years?: number;
          email?: string | null;
          emergency_closed?: boolean;
          emergency_message?: string | null;
          free_delivery_banner?: string | null;
          free_delivery_enabled?: boolean;
          free_delivery_ends_at?: string | null;
          free_delivery_fulfilment?: Database["public"]["Enums"]["fulfilment"][];
          free_delivery_min_subtotal_cents?: number | null;
          free_delivery_starts_at?: string | null;
          id?: string;
          phone?: string | null;
          quote_valid_days?: number;
          reload_max_cents?: number;
          reload_min_cents?: number;
          reload_providers?: string[];
          shop_name?: string;
          singleton?: boolean;
          unpaid_expiry_days?: number;
          updated_at?: string;
          whatsapp_number?: string | null;
        };
        Update: {
          address?: string | null;
          cod_fee_cents?: number;
          cod_fee_enabled?: boolean;
          cod_fee_waive_above_cents?: number | null;
          cod_fee_waived_with_free_delivery?: boolean;
          courier_fee_hint?: string | null;
          created_at?: string;
          customer_retention_enabled?: boolean;
          customer_retention_years?: number;
          email?: string | null;
          emergency_closed?: boolean;
          emergency_message?: string | null;
          free_delivery_banner?: string | null;
          free_delivery_enabled?: boolean;
          free_delivery_ends_at?: string | null;
          free_delivery_fulfilment?: Database["public"]["Enums"]["fulfilment"][];
          free_delivery_min_subtotal_cents?: number | null;
          free_delivery_starts_at?: string | null;
          id?: string;
          phone?: string | null;
          quote_valid_days?: number;
          reload_max_cents?: number;
          reload_min_cents?: number;
          reload_providers?: string[];
          shop_name?: string;
          singleton?: boolean;
          unpaid_expiry_days?: number;
          updated_at?: string;
          whatsapp_number?: string | null;
        };
        Relationships: [];
      };
      staff_profiles: {
        Row: {
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          role: Database["public"]["Enums"]["staff_role"];
          updated_at: string;
          user_id: string;
        };
        ComputedFields: never;
        Insert: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name: string;
          role?: Database["public"]["Enums"]["staff_role"];
          updated_at?: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          is_active?: boolean;
          name?: string;
          role?: Database["public"]["Enums"]["staff_role"];
          updated_at?: string;
          user_id?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      anonymize_customer: { Args: { p_id: string }; Returns: Json };
      anonymize_customer_record: { Args: { p_id: string; p_staff_id: string }; Returns: Json };
      apply_order_fees: {
        Args: {
          p_cod_fee_cents: number;
          p_delivery_fee_cents: number;
          p_note: string;
          p_order: Omit<
            Database["public"]["Tables"]["orders"]["Row"],
            Database["public"]["Tables"]["orders"]["ComputedFields"]
          >;
        };
        Returns: {
          address: Json | null;
          cod_fee_cents: number;
          code: string;
          coupon_id: string | null;
          courier_name: string | null;
          created_at: string;
          customer_id: string | null;
          delivery_area_id: string | null;
          delivery_fee_cents: number;
          delivery_fee_pending: boolean;
          discount_cents: number;
          email: string | null;
          expires_at: string | null;
          fee_note: string | null;
          fulfilment: Database["public"]["Enums"]["fulfilment"] | null;
          id: string;
          idempotency_key: string | null;
          kind: Database["public"]["Enums"]["order_kind"];
          name: string;
          notes: string | null;
          payment_method: Database["public"]["Enums"]["payment_method"] | null;
          phone: string;
          placed_at: string;
          pricing_snapshot: NonNullable<Json>;
          reload_phone: string | null;
          reload_provider: string | null;
          status: Database["public"]["Enums"]["order_status"];
          subtotal_cents: number;
          total_cents: number;
          tracking_number: string | null;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "orders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      attach_slip: { Args: { p_code: string; p_order_file_id: string }; Returns: Json };
      call_scheduled_job: { Args: { p_path: string; p_url_secret: string }; Returns: number };
      claim_outbox: { Args: { p_limit?: number }; Returns: Json };
      compute_order_pricing: {
        Args: {
          p_coupon_code?: string;
          p_delivery_area_id?: string;
          p_fulfilment?: Database["public"]["Enums"]["fulfilment"];
          p_items: Json;
          p_now?: string;
          p_payment_method?: Database["public"]["Enums"]["payment_method"];
          p_phone?: string;
        };
        Returns: Json;
      };
      consume_rate_limit: {
        Args: { p_key: string; p_limit: number; p_window_seconds: number };
        Returns: boolean;
      };
      current_staff_id: { Args: Record<PropertyKey, never>; Returns: string };
      customer_can: {
        Args: {
          p_order: Omit<
            Database["public"]["Tables"]["orders"]["Row"],
            Database["public"]["Tables"]["orders"]["ComputedFields"]
          >;
          p_to: Database["public"]["Enums"]["order_status"];
        };
        Returns: boolean;
      };
      customer_cancel: { Args: { p_code: string; p_reason?: string }; Returns: Json };
      customer_message: { Args: { p_body: string; p_code: string }; Returns: Json };
      customer_quote_action: {
        Args: {
          p_action: string;
          p_code: string;
          p_payment_method?: Database["public"]["Enums"]["payment_method"];
        };
        Returns: Json;
      };
      customer_report: { Args: { p_from: string; p_to: string }; Returns: Json };
      customer_summary: { Args: { p_id: string }; Returns: Json };
      delete_offer: { Args: { p_id: string }; Returns: undefined };
      enqueue_order_email: {
        Args: {
          p_order: Omit<
            Database["public"]["Tables"]["orders"]["Row"],
            Database["public"]["Tables"]["orders"]["ComputedFields"]
          >;
          p_template: string;
        };
        Returns: undefined;
      };
      expire_orders: { Args: { p_limit?: number }; Returns: Json };
      fees_editable: {
        Args: {
          p_order: Omit<
            Database["public"]["Tables"]["orders"]["Row"],
            Database["public"]["Tables"]["orders"]["ComputedFields"]
          >;
        };
        Returns: boolean;
      };
      finish_outbox: { Args: { p_error?: string; p_id: string }; Returns: undefined };
      get_shop_status: {
        Args: { p_now?: string };
        Returns: {
          closes_at: string;
          is_open: boolean;
          message: string;
          next_open_at: string;
          reason: string;
        }[];
      };
      has_staff_role: {
        Args: { p_roles: Database["public"]["Enums"]["staff_role"][] };
        Returns: boolean;
      };
      idempotent_replay: { Args: { p_key: string; p_scope: string }; Returns: Json };
      is_staff: { Args: Record<PropertyKey, never>; Returns: boolean };
      merge_customers: { Args: { p_keep_id: string; p_merge_id: string }; Returns: Json };
      offer_covers_product: {
        Args: { p_offer_id: string; p_product_id: string };
        Returns: boolean;
      };
      order_view: { Args: { p_code: string }; Returns: Json };
      place_order: {
        Args: {
          p_address?: Json;
          p_coupon_code?: string;
          p_delivery_area_id?: string;
          p_email?: string;
          p_fulfilment: Database["public"]["Enums"]["fulfilment"];
          p_idempotency_key: string;
          p_items: Json;
          p_marketing_opt_in?: boolean;
          p_name: string;
          p_notes?: string;
          p_payment_method: Database["public"]["Enums"]["payment_method"];
          p_phone: string;
        };
        Returns: Json;
      };
      place_reload: {
        Args: {
          p_amount_cents: number;
          p_email?: string;
          p_idempotency_key: string;
          p_marketing_opt_in?: boolean;
          p_name: string;
          p_phone: string;
          p_provider: string;
          p_reload_phone: string;
        };
        Returns: Json;
      };
      preview_totals: {
        Args: {
          p_coupon_code?: string;
          p_delivery_area_id?: string;
          p_fulfilment?: Database["public"]["Enums"]["fulfilment"];
          p_items: Json;
          p_payment_method?: Database["public"]["Enums"]["payment_method"];
          p_phone?: string;
        };
        Returns: Json;
      };
      quote_open: { Args: { p_order_id: string }; Returns: boolean };
      record_design_event: {
        Args: { p_design_id: string; p_kind: Database["public"]["Enums"]["design_event_kind"] };
        Returns: boolean;
      };
      refresh_trending: { Args: Record<PropertyKey, never>; Returns: undefined };
      release_for_payment: {
        Args: {
          p_order: Omit<
            Database["public"]["Tables"]["orders"]["Row"],
            Database["public"]["Tables"]["orders"]["ComputedFields"]
          >;
          p_staff_id: string;
        };
        Returns: {
          address: Json | null;
          cod_fee_cents: number;
          code: string;
          coupon_id: string | null;
          courier_name: string | null;
          created_at: string;
          customer_id: string | null;
          delivery_area_id: string | null;
          delivery_fee_cents: number;
          delivery_fee_pending: boolean;
          discount_cents: number;
          email: string | null;
          expires_at: string | null;
          fee_note: string | null;
          fulfilment: Database["public"]["Enums"]["fulfilment"] | null;
          id: string;
          idempotency_key: string | null;
          kind: Database["public"]["Enums"]["order_kind"];
          name: string;
          notes: string | null;
          payment_method: Database["public"]["Enums"]["payment_method"] | null;
          phone: string;
          placed_at: string;
          pricing_snapshot: NonNullable<Json>;
          reload_phone: string | null;
          reload_provider: string | null;
          status: Database["public"]["Enums"]["order_status"];
          subtotal_cents: number;
          total_cents: number;
          tracking_number: string | null;
          updated_at: string;
        };
        SetofOptions: {
          from: "*";
          to: "orders";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      require_staff: {
        Args: { p_min?: Database["public"]["Enums"]["staff_role"] };
        Returns: {
          created_at: string;
          id: string;
          is_active: boolean;
          name: string;
          role: Database["public"]["Enums"]["staff_role"];
          updated_at: string;
          user_id: string;
        };
        SetofOptions: {
          from: "*";
          to: "staff_profiles";
          isOneToOne: true;
          isSetofReturn: false;
        };
      };
      review_payment: {
        Args: { p_approve: boolean; p_payment_id: string; p_reason?: string };
        Returns: Json;
      };
      run_customer_retention: { Args: { p_limit?: number }; Returns: Json };
      sales_report: { Args: { p_from: string; p_to: string }; Returns: Json };
      save_offer: {
        Args: { p_coupon?: Json; p_id: string; p_offer: Json; p_targets: Json };
        Returns: string;
      };
      send_quote: {
        Args: {
          p_delivery_fee_cents?: number;
          p_lines: Json;
          p_order_id: string;
          p_valid_until?: string;
        };
        Returns: Json;
      };
      set_courier_fee: { Args: { p_fee_cents: number; p_order_id: string }; Returns: Json };
      set_order_fees: {
        Args: {
          p_cod_fee_cents: number;
          p_delivery_fee_cents: number;
          p_order_id: string;
          p_reason: string;
        };
        Returns: Json;
      };
      set_order_status: {
        Args: {
          p_courier_name?: string;
          p_note?: string;
          p_order_id: string;
          p_to_status: Database["public"]["Enums"]["order_status"];
          p_tracking_number?: string;
        };
        Returns: Json;
      };
      staff_directory: {
        Args: Record<PropertyKey, never>;
        Returns: {
          id: string;
          name: string;
        }[];
      };
      staff_role_of: {
        Args: Record<PropertyKey, never>;
        Returns: Database["public"]["Enums"]["staff_role"];
      };
      submit_quote: {
        Args: {
          p_address?: Json;
          p_delivery_area_id?: string;
          p_design_id?: string;
          p_email?: string;
          p_files?: string[];
          p_fulfilment?: Database["public"]["Enums"]["fulfilment"];
          p_idempotency_key: string;
          p_marketing_opt_in?: boolean;
          p_name: string;
          p_notes?: string;
          p_phone: string;
          p_service_slug: string;
          p_spec: Json;
        };
        Returns: Json;
      };
      top_customers: {
        Args: { p_from: string; p_limit?: number; p_order_by?: string; p_to: string };
        Returns: {
          completed: number;
          customer_id: string;
          name: string;
          orders: number;
          phone: string;
          spend_cents: number;
        }[];
      };
      track_order: { Args: { p_code: string; p_phone: string }; Returns: Json };
      transition_order: {
        Args: {
          p_actor_id?: string;
          p_actor_type: string;
          p_note?: string;
          p_order_id: string;
          p_to_status: Database["public"]["Enums"]["order_status"];
        };
        Returns: undefined;
      };
      unpaid_expiry_at: { Args: Record<PropertyKey, never>; Returns: string };
      upsert_customer: {
        Args: { p_email: string; p_marketing_opt_in: boolean; p_name: string; p_phone: string };
        Returns: string;
      };
      validate_order_contact: {
        Args: {
          p_email: string;
          p_idempotency_key: string;
          p_name: string;
          p_notes: string;
          p_phone: string;
        };
        Returns: undefined;
      };
      write_audit: {
        Args: {
          p_action: string;
          p_actor: string;
          p_diff?: Json;
          p_row_id?: string;
          p_table?: string;
        };
        Returns: string;
      };
    };
    Enums: {
      closure_kind: "poya" | "holiday" | "other";
      design_event_kind: "view" | "quote";
      fulfilment: "pickup" | "local_delivery" | "courier";
      offer_kind: "percent" | "fixed" | "free_delivery";
      offer_target_type:
        | "all"
        | "all_services"
        | "all_products"
        | "service"
        | "product_kind"
        | "category"
        | "product"
        | "design";
      order_file_kind: "design" | "slip" | "proof";
      order_kind: "shop" | "quote" | "reload";
      order_status:
        | "received"
        | "quote_ready"
        | "quote_accepted"
        | "awaiting_payment"
        | "payment_review"
        | "payment_confirmed"
        | "confirmed"
        | "proofing"
        | "printing"
        | "packing"
        | "ready"
        | "dispatched"
        | "delivered"
        | "completed"
        | "cancelled"
        | "declined"
        | "expired";
      payment_method: "cod" | "bank_transfer";
      payment_status: "pending" | "slip_uploaded" | "confirmed" | "rejected" | "refunded";
      product_kind: "stationery" | "school_book" | "story_book" | "past_paper";
      staff_role: "owner" | "manager" | "staff";
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    keyof DefaultSchema["CompositeTypes"] | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {
      closure_kind: ["poya", "holiday", "other"],
      design_event_kind: ["view", "quote"],
      fulfilment: ["pickup", "local_delivery", "courier"],
      offer_kind: ["percent", "fixed", "free_delivery"],
      offer_target_type: [
        "all",
        "all_services",
        "all_products",
        "service",
        "product_kind",
        "category",
        "product",
        "design",
      ],
      order_file_kind: ["design", "slip", "proof"],
      order_kind: ["shop", "quote", "reload"],
      order_status: [
        "received",
        "quote_ready",
        "quote_accepted",
        "awaiting_payment",
        "payment_review",
        "payment_confirmed",
        "confirmed",
        "proofing",
        "printing",
        "packing",
        "ready",
        "dispatched",
        "delivered",
        "completed",
        "cancelled",
        "declined",
        "expired",
      ],
      payment_method: ["cod", "bank_transfer"],
      payment_status: ["pending", "slip_uploaded", "confirmed", "rejected", "refunded"],
      product_kind: ["stationery", "school_book", "story_book", "past_paper"],
      staff_role: ["owner", "manager", "staff"],
    },
  },
} as const;
