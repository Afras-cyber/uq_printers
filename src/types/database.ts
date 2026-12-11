export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export type Database = {
  public: {
    Tables: {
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
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      [_ in never]: never;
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
