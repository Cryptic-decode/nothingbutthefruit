export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type BookProductType = 'physical' | 'ebook';
export type BookPublicationStatus = 'draft' | 'published' | 'archived';
export type EbookCommerceStatus = 'inactive' | 'active';
export type EbookOrderStatus =
  | 'pending_checkout'
  | 'processing'
  | 'paid'
  | 'fulfilled'
  | 'cancelled'
  | 'expired'
  | 'payment_failed'
  | 'refunded'
  | 'disputed'
  | 'fulfillment_error';
export type StripeWebhookProcessingStatus =
  | 'received'
  | 'processing'
  | 'completed'
  | 'failed';

export type Database = {
  public: {
    Tables: {
      admin_users: {
        Row: {
          user_id: string;
          created_at: string;
        };
        Insert: {
          user_id: string;
          created_at?: string;
        };
        Update: {
          user_id?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      book_categories: {
        Row: {
          id: string;
          name: string;
          slug: string;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      books: {
        Row: {
          id: string;
          product_type: BookProductType;
          status: BookPublicationStatus;
          title: string;
          slug: string;
          description: string;
          price_cents: number | null;
          cover_path: string | null;
          cover_alt: string;
          ebook_path: string | null;
          category_id: string | null;
          created_by: string;
          created_at: string;
          updated_at: string;
          published_at: string | null;
        };
        Insert: {
          id?: string;
          product_type?: BookProductType;
          status?: BookPublicationStatus;
          title: string;
          slug: string;
          description?: string;
          price_cents?: number | null;
          cover_path?: string | null;
          cover_alt?: string;
          ebook_path?: string | null;
          category_id?: string | null;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
          published_at?: string | null;
        };
        Update: {
          id?: string;
          product_type?: BookProductType;
          status?: BookPublicationStatus;
          title?: string;
          slug?: string;
          description?: string;
          price_cents?: number | null;
          cover_path?: string | null;
          cover_alt?: string;
          ebook_path?: string | null;
          category_id?: string | null;
          created_by?: string;
          created_at?: string;
          updated_at?: string;
          published_at?: string | null;
        };
        Relationships: [];
      };
      ebook_commerce: {
        Row: {
          book_id: string;
          stripe_product_id: string;
          stripe_price_id: string;
          currency: string;
          status: EbookCommerceStatus;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          book_id: string;
          stripe_product_id: string;
          stripe_price_id: string;
          currency: string;
          status?: EbookCommerceStatus;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          book_id?: string;
          stripe_product_id?: string;
          stripe_price_id?: string;
          currency?: string;
          status?: EbookCommerceStatus;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      ebook_entitlements: {
        Row: {
          id: string;
          order_id: string;
          access_token_hash: string;
          granted_at: string;
          revoked_at: string | null;
          expires_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          access_token_hash: string;
          granted_at?: string;
          revoked_at?: string | null;
          expires_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          order_id?: string;
          access_token_hash?: string;
          granted_at?: string;
          revoked_at?: string | null;
          expires_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      ebook_orders: {
        Row: {
          id: string;
          book_id: string;
          buyer_email: string | null;
          purchase_attempt_id: string;
          stripe_checkout_session_id: string | null;
          stripe_payment_intent_id: string | null;
          expected_stripe_price_id: string;
          amount_total: number | null;
          currency: string;
          status: EbookOrderStatus;
          checkout_expires_at: string | null;
          paid_at: string | null;
          fulfilled_at: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          book_id: string;
          buyer_email?: string | null;
          purchase_attempt_id: string;
          stripe_checkout_session_id?: string | null;
          stripe_payment_intent_id?: string | null;
          expected_stripe_price_id: string;
          amount_total?: number | null;
          currency: string;
          status?: EbookOrderStatus;
          checkout_expires_at?: string | null;
          paid_at?: string | null;
          fulfilled_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          book_id?: string;
          buyer_email?: string | null;
          purchase_attempt_id?: string;
          stripe_checkout_session_id?: string | null;
          stripe_payment_intent_id?: string | null;
          expected_stripe_price_id?: string;
          amount_total?: number | null;
          currency?: string;
          status?: EbookOrderStatus;
          checkout_expires_at?: string | null;
          paid_at?: string | null;
          fulfilled_at?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      free_resource_downloads: {
        Row: {
          id: string;
          resource_slug: string;
          full_name: string;
          email: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          resource_slug: string;
          full_name: string;
          email: string;
          created_at?: string;
        };
        Update: {
          id?: string;
          resource_slug?: string;
          full_name?: string;
          email?: string;
          created_at?: string;
        };
        Relationships: [];
      };
      stripe_webhook_events: {
        Row: {
          event_id: string;
          event_type: string;
          processing_status: StripeWebhookProcessingStatus;
          attempts: number;
          last_error: string | null;
          received_at: string;
          processed_at: string | null;
          updated_at: string;
        };
        Insert: {
          event_id: string;
          event_type: string;
          processing_status?: StripeWebhookProcessingStatus;
          attempts?: number;
          last_error?: string | null;
          received_at?: string;
          processed_at?: string | null;
          updated_at?: string;
        };
        Update: {
          event_id?: string;
          event_type?: string;
          processing_status?: StripeWebhookProcessingStatus;
          attempts?: number;
          last_error?: string | null;
          received_at?: string;
          processed_at?: string | null;
          updated_at?: string;
        };
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: {
      is_admin: {
        Args: Record<PropertyKey, never>;
        Returns: boolean;
      };
    };
    Enums: {
      book_product_type: BookProductType;
      book_publication_status: BookPublicationStatus;
      ebook_commerce_status: EbookCommerceStatus;
      ebook_order_status: EbookOrderStatus;
      stripe_webhook_processing_status: StripeWebhookProcessingStatus;
    };
    CompositeTypes: { [_ in never]: never };
  };
};
