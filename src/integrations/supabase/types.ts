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
      access_logs: {
        Row: {
          created_at: string
          event: string
          id: number
          ip: string | null
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event?: string
          id?: never
          ip?: string | null
          user_agent?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          event?: string
          id?: never
          ip?: string | null
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      assets: {
        Row: {
          created_at: string
          id: string
          last_used_at: string
          metadata: NonNullable<Json>
          presentation_id: string | null
          query: string | null
          source: string
          url: string
          usage_count: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_used_at?: string
          metadata?: NonNullable<Json>
          presentation_id?: string | null
          query?: string | null
          source: string
          url: string
          usage_count?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_used_at?: string
          metadata?: NonNullable<Json>
          presentation_id?: string | null
          query?: string | null
          source?: string
          url?: string
          usage_count?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "assets_presentation_id_fkey"
            columns: ["presentation_id"]
            isOneToOne: false
            referencedRelation: "presentations"
            referencedColumns: ["id"]
          },
        ]
      }
      billing_profiles: {
        Row: {
          auto_renew: boolean
          billing_alert: string | null
          billing_alert_at: string | null
          card_brand: string | null
          card_last4: string | null
          next_payment_date: string | null
          payment_method: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auto_renew?: boolean
          billing_alert?: string | null
          billing_alert_at?: string | null
          card_brand?: string | null
          card_last4?: string | null
          next_payment_date?: string | null
          payment_method?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          auto_renew?: boolean
          billing_alert?: string | null
          billing_alert_at?: string | null
          card_brand?: string | null
          card_last4?: string | null
          next_payment_date?: string | null
          payment_method?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      credit_transactions: {
        Row: {
          amount: number
          balance_bonus_after: number
          balance_monthly_after: number
          created_at: string
          id: string
          metadata: NonNullable<Json>
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          balance_bonus_after: number
          balance_monthly_after: number
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          type: string
          user_id: string
        }
        Update: {
          amount?: number
          balance_bonus_after?: number
          balance_monthly_after?: number
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      edge_rate_limits: {
        Row: {
          fn_name: string
          request_count: number
          rl_key: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          fn_name: string
          request_count?: number
          rl_key: string
          window_start: string
        }
        Update: {
          fn_name?: string
          request_count?: number
          rl_key?: string
          window_start?: string
        }
        Relationships: []
      }
      email_log: {
        Row: {
          created_at: string
          dedupe_key: string
          error: string | null
          event: string
          id: string
          provider_id: string | null
          recipient: string
          status: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dedupe_key: string
          error?: string | null
          event: string
          id?: string
          provider_id?: string | null
          recipient: string
          status?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          dedupe_key?: string
          error?: string | null
          event?: string
          id?: string
          provider_id?: string | null
          recipient?: string
          status?: string
          user_id?: string | null
        }
        Relationships: []
      }
      email_preferences: {
        Row: {
          relationship_emails: boolean
          token: string
          unsubscribed_at: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          relationship_emails?: boolean
          token?: string
          unsubscribed_at?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          relationship_emails?: boolean
          token?: string
          unsubscribed_at?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      email_schedule: {
        Row: {
          attempts: number
          claimed_at: string | null
          created_at: string
          data: NonNullable<Json>
          dedupe_key: string
          id: string
          processed_at: string | null
          reason: string | null
          send_at: string
          status: string
          template: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          data?: NonNullable<Json>
          dedupe_key: string
          id?: string
          processed_at?: string | null
          reason?: string | null
          send_at: string
          status?: string
          template: string
          user_id: string
        }
        Update: {
          attempts?: number
          claimed_at?: string | null
          created_at?: string
          data?: NonNullable<Json>
          dedupe_key?: string
          id?: string
          processed_at?: string | null
          reason?: string | null
          send_at?: string
          status?: string
          template?: string
          user_id?: string
        }
        Relationships: []
      }
      enterprise_contracts: {
        Row: {
          created_at: string
          created_by: string | null
          ended_at: string | null
          ends_at: string
          id: string
          monthly_credits: number
          notes: string | null
          organization: string
          starts_at: string
          status: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          ended_at?: string | null
          ends_at: string
          id?: string
          monthly_credits: number
          notes?: string | null
          organization: string
          starts_at?: string
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          ended_at?: string | null
          ends_at?: string
          id?: string
          monthly_credits?: number
          notes?: string | null
          organization?: string
          starts_at?: string
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      error_catalog: {
        Row: {
          ai_can_resolve: boolean
          code: string
          created_at: string
          flow: string | null
          module: string
          probable_causes: string[]
          related_articles: string[]
          related_codes: string[]
          resolution_steps: string[]
          severity: Database["public"]["Enums"]["error_severity"]
          tech_description: string
          title: string
          updated_at: string
          user_description: string
          version: number
        }
        ComputedFields: never
        Insert: {
          ai_can_resolve?: boolean
          code: string
          created_at?: string
          flow?: string | null
          module: string
          probable_causes?: string[]
          related_articles?: string[]
          related_codes?: string[]
          resolution_steps?: string[]
          severity?: Database["public"]["Enums"]["error_severity"]
          tech_description: string
          title: string
          updated_at?: string
          user_description: string
          version?: number
        }
        Update: {
          ai_can_resolve?: boolean
          code?: string
          created_at?: string
          flow?: string | null
          module?: string
          probable_causes?: string[]
          related_articles?: string[]
          related_codes?: string[]
          resolution_steps?: string[]
          severity?: Database["public"]["Enums"]["error_severity"]
          tech_description?: string
          title?: string
          updated_at?: string
          user_description?: string
          version?: number
        }
        Relationships: []
      }
      error_catalog_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          code: string
          field: string
          id: string
          new_value: Json | null
          old_value: Json | null
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          code: string
          field: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          code?: string
          field?: string
          id?: string
          new_value?: Json | null
          old_value?: Json | null
        }
        Relationships: []
      }
      error_occurrences: {
        Row: {
          context: NonNullable<Json>
          created_at: string
          error_code: string | null
          id: string
          request_id: string | null
          resolved_at: string | null
          resolved_by: string | null
          route: string | null
          session_id: string | null
          stack_summary: string | null
          status: Database["public"]["Enums"]["occurrence_status"]
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          context?: NonNullable<Json>
          created_at?: string
          error_code?: string | null
          id?: string
          request_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          route?: string | null
          session_id?: string | null
          stack_summary?: string | null
          status?: Database["public"]["Enums"]["occurrence_status"]
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          context?: NonNullable<Json>
          created_at?: string
          error_code?: string | null
          id?: string
          request_id?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          route?: string | null
          session_id?: string | null
          stack_summary?: string | null
          status?: Database["public"]["Enums"]["occurrence_status"]
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "error_occurrences_error_code_fkey"
            columns: ["error_code"]
            isOneToOne: false
            referencedRelation: "error_catalog"
            referencedColumns: ["code"]
          },
        ]
      }
      generation_attempts: {
        Row: {
          created_at: string
          credits: number
          finished_at: string | null
          id: string
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits: number
          finished_at?: string | null
          id: string
          status?: string
          user_id: string
        }
        Update: {
          created_at?: string
          credits?: number
          finished_at?: string | null
          id?: string
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      generation_logs: {
        Row: {
          actual_cost_usd: number
          created_at: string
          credits_charged: number
          duration_ms: number
          estimated_cost_usd: number
          id: string
          images_ai: number
          images_pexels: number
          metadata: NonNullable<Json>
          mode: string | null
          model: string | null
          presentation_id: string | null
          reason: string | null
          slides_count: number
          status: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          actual_cost_usd?: number
          created_at?: string
          credits_charged?: number
          duration_ms?: number
          estimated_cost_usd?: number
          id?: string
          images_ai?: number
          images_pexels?: number
          metadata?: NonNullable<Json>
          mode?: string | null
          model?: string | null
          presentation_id?: string | null
          reason?: string | null
          slides_count?: number
          status?: string
          user_id: string
        }
        Update: {
          actual_cost_usd?: number
          created_at?: string
          credits_charged?: number
          duration_ms?: number
          estimated_cost_usd?: number
          id?: string
          images_ai?: number
          images_pexels?: number
          metadata?: NonNullable<Json>
          mode?: string | null
          model?: string | null
          presentation_id?: string | null
          reason?: string | null
          slides_count?: number
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      help_article_feedback: {
        Row: {
          article_slug: string
          created_at: string
          helpful: boolean
          id: number
          voter_hash: string
        }
        ComputedFields: never
        Insert: {
          article_slug: string
          created_at?: string
          helpful: boolean
          id?: number
          voter_hash: string
        }
        Update: {
          article_slug?: string
          created_at?: string
          helpful?: boolean
          id?: number
          voter_hash?: string
        }
        Relationships: []
      }
      help_articles: {
        Row: {
          category: string
          content_md: string
          created_at: string
          id: string
          is_published: boolean
          keywords: string[]
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          content_md: string
          created_at?: string
          id?: string
          is_published?: boolean
          keywords?: string[]
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          category?: string
          content_md?: string
          created_at?: string
          id?: string
          is_published?: boolean
          keywords?: string[]
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      legal_acceptances: {
        Row: {
          accepted_at: string
          id: string
          ip: string | null
          privacy_version: string
          source: string
          terms_version: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          accepted_at?: string
          id?: string
          ip?: string | null
          privacy_version: string
          source?: string
          terms_version: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          accepted_at?: string
          id?: string
          ip?: string | null
          privacy_version?: string
          source?: string
          terms_version?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      maintenance_runs: {
        Row: {
          last_result: Json | null
          last_run_at: string
          task: string
        }
        ComputedFields: never
        Insert: {
          last_result?: Json | null
          last_run_at: string
          task: string
        }
        Update: {
          last_result?: Json | null
          last_run_at?: string
          task?: string
        }
        Relationships: []
      }
      ops_alerts: {
        Row: {
          created_at: string
          dedupe_key: string
          details: NonNullable<Json>
          id: string
          kind: string
          notified_at: string | null
          severity: string
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          dedupe_key: string
          details?: NonNullable<Json>
          id?: string
          kind: string
          notified_at?: string | null
          severity?: string
          title: string
        }
        Update: {
          created_at?: string
          dedupe_key?: string
          details?: NonNullable<Json>
          id?: string
          kind?: string
          notified_at?: string | null
          severity?: string
          title?: string
        }
        Relationships: []
      }
      payment_events: {
        Row: {
          cakto_id: string | null
          created_at: string
          error_message: string | null
          event_type: string | null
          id: string
          payload: NonNullable<Json>
          processed: boolean
          provider: string
          user_email: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cakto_id?: string | null
          created_at?: string
          error_message?: string | null
          event_type?: string | null
          id?: string
          payload?: NonNullable<Json>
          processed?: boolean
          provider?: string
          user_email?: string | null
          user_id?: string | null
        }
        Update: {
          cakto_id?: string | null
          created_at?: string
          error_message?: string | null
          event_type?: string | null
          id?: string
          payload?: NonNullable<Json>
          processed?: boolean
          provider?: string
          user_email?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      pending_charges: {
        Row: {
          amount: number | null
          created_at: string
          expires_at: string | null
          id: string
          kind: string
          order_id: string | null
          pay_url: string | null
          pix_code: string | null
          resolved_at: string | null
          subscription_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string
          expires_at?: string | null
          id?: string
          kind: string
          order_id?: string | null
          pay_url?: string | null
          pix_code?: string | null
          resolved_at?: string | null
          subscription_id?: string | null
          user_id: string
        }
        Update: {
          amount?: number | null
          created_at?: string
          expires_at?: string | null
          id?: string
          kind?: string
          order_id?: string | null
          pay_url?: string | null
          pix_code?: string | null
          resolved_at?: string | null
          subscription_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      plan_payments: {
        Row: {
          created_at: string
          credits: number
          event_type: string | null
          id: string
          order_key: string
          outcome: string
          period_end: string | null
          period_start: string | null
          plan: string
          refunded_at: string | null
          subscription_id: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          credits?: number
          event_type?: string | null
          id?: string
          order_key: string
          outcome: string
          period_end?: string | null
          period_start?: string | null
          plan: string
          refunded_at?: string | null
          subscription_id?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          credits?: number
          event_type?: string | null
          id?: string
          order_key?: string
          outcome?: string
          period_end?: string | null
          period_start?: string | null
          plan?: string
          refunded_at?: string | null
          subscription_id?: string | null
          user_id?: string
        }
        Relationships: []
      }
      presentation_asset_quotas: {
        Row: {
          ai_consumed: number
          ai_cost_usd: number
          ai_planned: number
          created_at: string
          expires_at: string
          photo_consumed: number
          photo_planned: number
          presentation_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          ai_consumed?: number
          ai_cost_usd?: number
          ai_planned?: number
          created_at?: string
          expires_at?: string
          photo_consumed?: number
          photo_planned?: number
          presentation_id: string
          user_id: string
        }
        Update: {
          ai_consumed?: number
          ai_cost_usd?: number
          ai_planned?: number
          created_at?: string
          expires_at?: string
          photo_consumed?: number
          photo_planned?: number
          presentation_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "presentation_asset_quotas_presentation_id_fkey"
            columns: ["presentation_id"]
            isOneToOne: true
            referencedRelation: "presentations"
            referencedColumns: ["id"]
          },
        ]
      }
      presentations: {
        Row: {
          ai_edit_complex: number
          ai_edit_messages: number
          brand_identity: Json | null
          created_at: string
          creative_brief: Json | null
          deleted_at: string | null
          depth_level: string | null
          description: string | null
          dynamic_theme: Json | null
          engine_version: number
          font_style: string | null
          hosting_expires_at: string | null
          id: string
          include_speeches: boolean
          is_paid: boolean
          is_published: boolean
          language: string | null
          offline_since: string | null
          persona: string | null
          presenters_count: number
          presenters_names: Json | null
          slides_count: number
          slug: string
          speech_regen_count: number
          theme: string | null
          title: string
          type: string | null
          updated_at: string
          user_id: string
          view_count: number
        }
        ComputedFields: never
        Insert: {
          ai_edit_complex?: number
          ai_edit_messages?: number
          brand_identity?: Json | null
          created_at?: string
          creative_brief?: Json | null
          deleted_at?: string | null
          depth_level?: string | null
          description?: string | null
          dynamic_theme?: Json | null
          engine_version?: number
          font_style?: string | null
          hosting_expires_at?: string | null
          id?: string
          include_speeches?: boolean
          is_paid?: boolean
          is_published?: boolean
          language?: string | null
          offline_since?: string | null
          persona?: string | null
          presenters_count?: number
          presenters_names?: Json | null
          slides_count?: number
          slug: string
          speech_regen_count?: number
          theme?: string | null
          title: string
          type?: string | null
          updated_at?: string
          user_id: string
          view_count?: number
        }
        Update: {
          ai_edit_complex?: number
          ai_edit_messages?: number
          brand_identity?: Json | null
          created_at?: string
          creative_brief?: Json | null
          deleted_at?: string | null
          depth_level?: string | null
          description?: string | null
          dynamic_theme?: Json | null
          engine_version?: number
          font_style?: string | null
          hosting_expires_at?: string | null
          id?: string
          include_speeches?: boolean
          is_paid?: boolean
          is_published?: boolean
          language?: string | null
          offline_since?: string | null
          persona?: string | null
          presenters_count?: number
          presenters_names?: Json | null
          slides_count?: number
          slug?: string
          speech_regen_count?: number
          theme?: string | null
          title?: string
          type?: string | null
          updated_at?: string
          user_id?: string
          view_count?: number
        }
        Relationships: []
      }
      profile_access_requests: {
        Row: {
          created_at: string
          id: string
          message: string | null
          owner_id: string
          requester_id: string
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          message?: string | null
          owner_id: string
          requester_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          message?: string | null
          owner_id?: string
          requester_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          allow_access_requests: boolean
          avatar_url: string | null
          bio: string | null
          cakto_customer_id: string | null
          cakto_subscription_id: string | null
          created_at: string
          credits_bonus: number
          credits_cycle_anchor: string | null
          credits_monthly: number
          credits_monthly_quota: number | null
          email: string | null
          full_name: string | null
          generations_count: number
          id: string
          is_public: boolean
          location: string | null
          plan: string
          role: string | null
          scheduled_plan: Json | null
          social_links: NonNullable<Json>
          subscription_period_start: string | null
          subscription_renews_at: string | null
          subscription_status: string | null
          total_views: number
          updated_at: string
          username: string | null
          website: string | null
          profile_monthly_quota: number | null
          with_due_plan_change: {
            allow_access_requests: boolean
            avatar_url: string | null
            bio: string | null
            cakto_customer_id: string | null
            cakto_subscription_id: string | null
            created_at: string
            credits_bonus: number
            credits_cycle_anchor: string | null
            credits_monthly: number
            credits_monthly_quota: number | null
            email: string | null
            full_name: string | null
            generations_count: number
            id: string
            is_public: boolean
            location: string | null
            plan: string
            role: string | null
            scheduled_plan: Json | null
            social_links: NonNullable<Json>
            subscription_period_start: string | null
            subscription_renews_at: string | null
            subscription_status: string | null
            total_views: number
            updated_at: string
            username: string | null
            website: string | null
          } | null
        }
        ComputedFields: "profile_monthly_quota" | "with_due_plan_change"
        Insert: {
          allow_access_requests?: boolean
          avatar_url?: string | null
          bio?: string | null
          cakto_customer_id?: string | null
          cakto_subscription_id?: string | null
          created_at?: string
          credits_bonus?: number
          credits_cycle_anchor?: string | null
          credits_monthly?: number
          credits_monthly_quota?: number | null
          email?: string | null
          full_name?: string | null
          generations_count?: number
          id: string
          is_public?: boolean
          location?: string | null
          plan?: string
          role?: string | null
          scheduled_plan?: Json | null
          social_links?: NonNullable<Json>
          subscription_period_start?: string | null
          subscription_renews_at?: string | null
          subscription_status?: string | null
          total_views?: number
          updated_at?: string
          username?: string | null
          website?: string | null
        }
        Update: {
          allow_access_requests?: boolean
          avatar_url?: string | null
          bio?: string | null
          cakto_customer_id?: string | null
          cakto_subscription_id?: string | null
          created_at?: string
          credits_bonus?: number
          credits_cycle_anchor?: string | null
          credits_monthly?: number
          credits_monthly_quota?: number | null
          email?: string | null
          full_name?: string | null
          generations_count?: number
          id?: string
          is_public?: boolean
          location?: string | null
          plan?: string
          role?: string | null
          scheduled_plan?: Json | null
          social_links?: NonNullable<Json>
          subscription_period_start?: string | null
          subscription_renews_at?: string | null
          subscription_status?: string | null
          total_views?: number
          updated_at?: string
          username?: string | null
          website?: string | null
        }
        Relationships: []
      }
      security_events: {
        Row: {
          created_at: string
          detail: NonNullable<Json>
          event_type: string
          fn_name: string | null
          id: string
          ip_hash: string | null
          request_id: string | null
          severity: string
          status_code: number | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: NonNullable<Json>
          event_type: string
          fn_name?: string | null
          id?: string
          ip_hash?: string | null
          request_id?: string | null
          severity?: string
          status_code?: number | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          detail?: NonNullable<Json>
          event_type?: string
          fn_name?: string | null
          id?: string
          ip_hash?: string | null
          request_id?: string | null
          severity?: string
          status_code?: number | null
          user_id?: string | null
        }
        Relationships: []
      }
      slide_views: {
        Row: {
          created_at: string
          id: string
          presentation_id: string
          user_agent: string | null
          viewer_ip_hash: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          presentation_id: string
          user_agent?: string | null
          viewer_ip_hash?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          presentation_id?: string
          user_agent?: string | null
          viewer_ip_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "slide_views_presentation_id_fkey"
            columns: ["presentation_id"]
            isOneToOne: false
            referencedRelation: "presentations"
            referencedColumns: ["id"]
          },
        ]
      }
      slides: {
        Row: {
          animation_transition: string | null
          background_color: string | null
          background_image_url: string | null
          content: NonNullable<Json>
          created_at: string
          id: string
          layout_template: string | null
          position: number
          presentation_id: string
          presenters_data: Json | null
          slide_type: string
          speaker_notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          animation_transition?: string | null
          background_color?: string | null
          background_image_url?: string | null
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          layout_template?: string | null
          position: number
          presentation_id: string
          presenters_data?: Json | null
          slide_type?: string
          speaker_notes?: string | null
          updated_at?: string
        }
        Update: {
          animation_transition?: string | null
          background_color?: string | null
          background_image_url?: string | null
          content?: NonNullable<Json>
          created_at?: string
          id?: string
          layout_template?: string | null
          position?: number
          presentation_id?: string
          presenters_data?: Json | null
          slide_type?: string
          speaker_notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "slides_presentation_id_fkey"
            columns: ["presentation_id"]
            isOneToOne: false
            referencedRelation: "presentations"
            referencedColumns: ["id"]
          },
        ]
      }
      support_conversations: {
        Row: {
          auto_closed: boolean
          awaiting_confirmation_at: string | null
          channel: string
          closed_at: string | null
          created_at: string
          enterprise_lead: Json | null
          escalated_at: string | null
          escalation_reason: string | null
          id: string
          rating: number | null
          related_error_code: string | null
          related_occurrence_id: string | null
          reopen_count: number
          resolved_by_ai: boolean | null
          resolved_by_human: boolean | null
          state: Database["public"]["Enums"]["conversation_state"]
          subject: string | null
          ticket_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          auto_closed?: boolean
          awaiting_confirmation_at?: string | null
          channel?: string
          closed_at?: string | null
          created_at?: string
          enterprise_lead?: Json | null
          escalated_at?: string | null
          escalation_reason?: string | null
          id?: string
          rating?: number | null
          related_error_code?: string | null
          related_occurrence_id?: string | null
          reopen_count?: number
          resolved_by_ai?: boolean | null
          resolved_by_human?: boolean | null
          state?: Database["public"]["Enums"]["conversation_state"]
          subject?: string | null
          ticket_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          auto_closed?: boolean
          awaiting_confirmation_at?: string | null
          channel?: string
          closed_at?: string | null
          created_at?: string
          enterprise_lead?: Json | null
          escalated_at?: string | null
          escalation_reason?: string | null
          id?: string
          rating?: number | null
          related_error_code?: string | null
          related_occurrence_id?: string | null
          reopen_count?: number
          resolved_by_ai?: boolean | null
          resolved_by_human?: boolean | null
          state?: Database["public"]["Enums"]["conversation_state"]
          subject?: string | null
          ticket_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "support_conversations_related_error_code_fkey"
            columns: ["related_error_code"]
            isOneToOne: false
            referencedRelation: "error_catalog"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "support_conversations_related_occurrence_id_fkey"
            columns: ["related_occurrence_id"]
            isOneToOne: false
            referencedRelation: "error_occurrences"
            referencedColumns: ["id"]
          },
        ]
      }
      support_messages: {
        Row: {
          code_ref: string | null
          content: string
          conversation_id: string
          created_at: string
          id: string
          metadata: NonNullable<Json>
          role: Database["public"]["Enums"]["message_role"]
        }
        ComputedFields: never
        Insert: {
          code_ref?: string | null
          content: string
          conversation_id: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          role: Database["public"]["Enums"]["message_role"]
        }
        Update: {
          code_ref?: string | null
          content?: string
          conversation_id?: string
          created_at?: string
          id?: string
          metadata?: NonNullable<Json>
          role?: Database["public"]["Enums"]["message_role"]
        }
        Relationships: [
          {
            foreignKeyName: "support_messages_code_ref_fkey"
            columns: ["code_ref"]
            isOneToOne: false
            referencedRelation: "error_catalog"
            referencedColumns: ["code"]
          },
          {
            foreignKeyName: "support_messages_conversation_id_fkey"
            columns: ["conversation_id"]
            isOneToOne: false
            referencedRelation: "support_conversations"
            referencedColumns: ["id"]
          },
        ]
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
      video_search_cache: {
        Row: {
          fetched_at: string
          poster: string | null
          query_key: string
          url: string | null
        }
        ComputedFields: never
        Insert: {
          fetched_at?: string
          poster?: string | null
          query_key: string
          url?: string | null
        }
        Update: {
          fetched_at?: string
          poster?: string | null
          query_key?: string
          url?: string | null
        }
        Relationships: []
      }
      view_dedupe_salt: {
        Row: {
          day: string
          salt: string
        }
        ComputedFields: never
        Insert: {
          day: string
          salt: string
        }
        Update: {
          day?: string
          salt?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_legal_terms: {
        Args: {
          _privacy_version: string
          _source?: string
          _terms_version: string
        }
        Returns: Json
      }
      accepts_access_requests: { Args: { _owner: string }; Returns: boolean }
      add_ai_edit_usage: {
        Args: { _complex: boolean; _presentation_id: string; _uid: string }
        Returns: Json
      }
      add_presentation_asset_cost: {
        Args: { _cost_usd: number; _presentation_id: string; _uid: string }
        Returns: undefined
      }
      admin_end_enterprise_contract: {
        Args: { _contract_id: string }
        Returns: Json
      }
      admin_list_enterprise_contracts: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          credits_monthly: number
          email: string
          ends_at: string
          id: string
          monthly_credits: number
          notes: string
          organization: string
          starts_at: string
          status: string
          user_id: string
        }[]
      }
      admin_save_enterprise_contract: {
        Args: {
          _email: string
          _ends_at: string
          _monthly_credits: number
          _notes?: string
          _organization: string
        }
        Returns: Json
      }
      apply_due_plan_change: { Args: { _uid: string }; Returns: boolean }
      apply_order_refund: {
        Args: {
          _order_key: string
          _plan?: string
          _subscription_id?: string
          _uid: string
        }
        Returns: Json
      }
      apply_single_purchase: {
        Args: {
          _customer_id?: string
          _event?: string
          _order_key: string
          _uid: string
        }
        Returns: Json
      }
      apply_subscription_cancel: {
        Args: { _plan?: string; _subscription_id: string; _uid: string }
        Returns: string
      }
      apply_subscription_pause: {
        Args: {
          _paused: boolean
          _plan: string
          _subscription_id: string
          _uid: string
        }
        Returns: string
      }
      apply_subscription_payment: {
        Args: {
          _customer_id?: string
          _event?: string
          _order_key: string
          _plan: string
          _subscription_id?: string
          _uid: string
        }
        Returns: Json
      }
      assert_staff: { Args: Record<PropertyKey, never>; Returns: undefined }
      can_user_generate: {
        Args: { _credits_cost?: number; _uid: string }
        Returns: Json
      }
      can_view_portfolio: {
        Args: { _owner: string; _viewer: string }
        Returns: boolean
      }
      charge_generation: {
        Args: { _attempt: string; _credits: number; _uid: string }
        Returns: Json
      }
      check_rate_limit: {
        Args: { _fn: string; _key: string; _max_per_hour: number }
        Returns: boolean
      }
      check_rate_limit_daily: {
        Args: { _fn: string; _key: string; _max_per_day: number }
        Returns: boolean
      }
      claim_due_emails: {
        Args: { _limit?: number }
        Returns: {
          attempts: number
          claimed_at: string | null
          created_at: string
          data: NonNullable<Json>
          dedupe_key: string
          id: string
          processed_at: string | null
          reason: string | null
          send_at: string
          status: string
          template: string
          user_id: string
        }[]
        SetofOptions: {
          from: "*"
          to: "email_schedule"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      consume_credits: {
        Args: { _credits_cost: number; _uid: string }
        Returns: Json
      }
      consume_credits_with_metadata: {
        Args: { _credits_cost: number; _extra: Json; _uid: string }
        Returns: Json
      }
      consume_presentation_asset: {
        Args: { _kind: string; _presentation_id: string; _uid: string }
        Returns: Json
      }
      email_dispatch_secret_ok: { Args: { _secret: string }; Returns: boolean }
      end_current_plan: { Args: { _uid: string }; Returns: undefined }
      ensure_email_preferences: { Args: { _uid: string }; Returns: string }
      ensure_monthly_credits: { Args: { _uid: string }; Returns: undefined }
      extend_presentations_hosting: { Args: { _uid: string }; Returns: number }
      find_user_id_by_email: { Args: { _email: string }; Returns: string }
      generate_ticket_id: { Args: Record<PropertyKey, never>; Returns: string }
      get_email_preferences_by_token: {
        Args: { _token: string }
        Returns: Json
      }
      get_my_email_preferences: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_portfolio_presentations: {
        Args: { _owner: string }
        Returns: {
          cover_image_url: string
          created_at: string
          description: string
          id: string
          slides_count: number
          slug: string
          title: string
          view_count: number
        }[]
      }
      get_profile_for_viewer: {
        Args: { _username: string }
        Returns: {
          access_state: string
          allow_access_requests: boolean
          avatar_url: string
          bio: string
          created_at: string
          full_name: string
          id: string
          is_public: boolean
          location: string
          social_links: Json
          username: string
          website: string
        }[]
      }
      get_public_profile: {
        Args: { _username: string }
        Returns: {
          avatar_url: string
          bio: string
          created_at: string
          full_name: string
          id: string
          location: string
          social_links: Json
          username: string
          website: string
        }[]
      }
      get_shared_presentation: { Args: { _slug: string }; Returns: Json }
      grant_bonus_credits: {
        Args: { _amount: number; _type?: string; _uid: string }
        Returns: number
      }
      grant_bonus_credits_once: {
        Args: { _amount: number; _type: string; _uid: string }
        Returns: Json
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      help_feedback_summary: {
        Args: { _days?: number }
        Returns: {
          article_slug: string
          helpful: number
          not_helpful: number
          title: string
        }[]
      }
      increment_own_generations_count: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      increment_profile_generations: { Args: { _uid: string }; Returns: number }
      is_internal_account: { Args: { _uid: string }; Returns: boolean }
      monthly_cycle_due: {
        Args: { _anchor: string; _now?: string; _renews_at: string }
        Returns: boolean
      }
      my_hosting_status: { Args: Record<PropertyKey, never>; Returns: Json }
      owner_hosting_active: { Args: { _uid: string }; Returns: boolean }
      plan_cycle_months: { Args: { _plan: string }; Returns: number }
      plan_lifecycle_emails: { Args: { _now?: string }; Returns: Json }
      plan_monthly_credits: { Args: { _plan: string }; Returns: number }
      plan_rank: { Args: { _plan: string }; Returns: number }
      presentation_is_hosted: {
        Args: { _presentation_id: string }
        Returns: boolean
      }
      presentation_purge_candidates: {
        Args: { _limit?: number }
        Returns: {
          id: string
          user_id: string
        }[]
      }
      profile_monthly_quota: {
        Args: {
          _p: Omit<
            Database["public"]["Tables"]["profiles"]["Row"],
            Database["public"]["Tables"]["profiles"]["ComputedFields"]
          >
        }
        Returns: number
      }
      purge_expired_data: { Args: Record<PropertyKey, never>; Returns: Json }
      purge_offline_presentation: {
        Args: { _presentation_id: string }
        Returns: boolean
      }
      purge_ops_data: { Args: Record<PropertyKey, never>; Returns: Json }
      record_access: { Args: { _event?: string }; Returns: undefined }
      record_help_feedback: {
        Args: { _helpful: boolean; _slug: string }
        Returns: undefined
      }
      record_slide_view: {
        Args: { _presentation_id: string }
        Returns: undefined
      }
      refund_generation_credits: {
        Args: {
          _credits: number
          _reason?: string
          _reference: string
          _uid: string
        }
        Returns: Json
      }
      refund_generation_shortfall: {
        Args: { _credits: number; _reference: string; _uid: string }
        Returns: Json
      }
      refund_stale_generations: {
        Args: { _older_than?: string }
        Returns: Json
      }
      refund_stale_generations_if_due: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      release_ai_edit: {
        Args: {
          _complex: number
          _messages: number
          _presentation_id: string
          _uid: string
        }
        Returns: Json
      }
      release_presentation_asset: {
        Args: { _kind: string; _presentation_id: string; _uid: string }
        Returns: Json
      }
      release_speech_regen: {
        Args: { _presentation_id: string; _uid: string }
        Returns: Json
      }
      release_storage_paths: {
        Args: { _paths: string[]; _uid: string }
        Returns: string[]
      }
      request_client_info: { Args: Record<PropertyKey, never>; Returns: Json }
      reserve_ai_edit: {
        Args: {
          _complex: number
          _max_complex: number
          _max_messages: number
          _messages: number
          _presentation_id: string
          _uid: string
        }
        Returns: Json
      }
      reserve_speech_regen: {
        Args: { _max: number; _presentation_id: string; _uid: string }
        Returns: Json
      }
      revoke_credits: { Args: { _type?: string; _uid: string }; Returns: Json }
      revoke_order_credits: {
        Args: {
          _order_id: string
          _revoke_bonus: number
          _type?: string
          _uid: string
          _zero_monthly: boolean
        }
        Returns: Json
      }
      revoke_presentations_hosting: { Args: { _uid: string }; Returns: Json }
      run_data_retention_if_due: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      run_presentation_hosting_if_due: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      set_email_preferences_by_token: {
        Args: { _relationship: boolean; _token: string }
        Returns: boolean
      }
      set_monthly_credits: {
        Args: { _amount: number; _type?: string; _uid: string }
        Returns: number
      }
      set_my_email_preferences: {
        Args: { _relationship: boolean }
        Returns: boolean
      }
      single_purchase_credits: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      sp_local_at: {
        Args: { _days: number; _hour: number; _ts: string }
        Returns: string
      }
      staff_content_stats: { Args: Record<PropertyKey, never>; Returns: Json }
      subscription_is_current: {
        Args: { _plan: string; _renews_at: string; _status: string }
        Returns: boolean
      }
      subscription_role: {
        Args: { _plan?: string; _subscription_id: string; _uid: string }
        Returns: string
      }
      subscription_role_of: {
        Args: {
          _p: Omit<
            Database["public"]["Tables"]["profiles"]["Row"],
            Database["public"]["Tables"]["profiles"]["ComputedFields"]
          >
          _plan: string
          _subscription_id: string
        }
        Returns: string
      }
      sync_user_presentation_hosting: { Args: { _uid: string }; Returns: Json }
      user_has_purchased: { Args: { _uid: string }; Returns: boolean }
      with_due_plan_change: {
        Args: {
          _p: Omit<
            Database["public"]["Tables"]["profiles"]["Row"],
            Database["public"]["Tables"]["profiles"]["ComputedFields"]
          >
        }
        Returns: {
          allow_access_requests: boolean
          avatar_url: string | null
          bio: string | null
          cakto_customer_id: string | null
          cakto_subscription_id: string | null
          created_at: string
          credits_bonus: number
          credits_cycle_anchor: string | null
          credits_monthly: number
          credits_monthly_quota: number | null
          email: string | null
          full_name: string | null
          generations_count: number
          id: string
          is_public: boolean
          location: string | null
          plan: string
          role: string | null
          scheduled_plan: Json | null
          social_links: NonNullable<Json>
          subscription_period_start: string | null
          subscription_renews_at: string | null
          subscription_status: string | null
          total_views: number
          updated_at: string
          username: string | null
          website: string | null
        }
        SetofOptions: {
          from: "profiles"
          to: "profiles"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      app_role: "admin" | "developer" | "user"
      conversation_state:
        | "open"
        | "diagnosing"
        | "awaiting_user"
        | "resolved"
        | "escalated"
        | "closed"
        | "awaiting_confirmation"
      error_severity: "critical" | "high" | "medium" | "low" | "info"
      message_role: "user" | "assistant" | "system"
      occurrence_status: "open" | "investigating" | "resolved" | "reopened"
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
      app_role: ["admin", "developer", "user"],
      conversation_state: [
        "open",
        "diagnosing",
        "awaiting_user",
        "resolved",
        "escalated",
        "closed",
        "awaiting_confirmation",
      ],
      error_severity: ["critical", "high", "medium", "low", "info"],
      message_role: ["user", "assistant", "system"],
      occurrence_status: ["open", "investigating", "resolved", "reopened"],
    },
  },
} as const
