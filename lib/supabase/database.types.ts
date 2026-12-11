/* Loose row typing: the schema lives in supabase/migrations; JSON columns are validated in the mappers. */
type Json = unknown;
type Table<Row> = { Row: Row; Insert: Partial<Row>; Update: Partial<Row>; Relationships: [] };

export interface Database {
  public: {
    Tables: {
      brands: Table<{
        id: string; owner_ref: string; name: string; business_category: string; country: string;
        target_city_region: string | null; language: string; dialect: string | null; tone: string | null;
        brand_guidelines: string | null; brand_colors: Json; typography: Json; restricted_topics: Json;
        social_urls: Json; status: string; profile: Json; created_at: string; updated_at: string;
      }>;
      projects: Table<Record<string, Json>>;
      content_items: Table<Record<string, Json>>;
      tasks: Table<Record<string, Json>>;
      visual_references: Table<Record<string, Json>>;
      agent_settings: Table<{ owner_ref: string; agent_id: string; model: string; fallbacks: string[]; auto_fallback: boolean }>;
      brand_strategies: Table<Record<string, Json>>;
      provider_keys: Table<{ owner_ref: string; provider: string; key_enc: string; last4: string; verified: boolean; updated_at: string }>;
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}
