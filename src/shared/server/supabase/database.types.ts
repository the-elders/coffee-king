
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "admin_users": {
                  Row: {
                    "created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"coupons": {
                  Row: {
                    "coupon_id": string,"issued_at": string,"milestone_seq": number,"source_stamp_id": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "coupon_id"?: string,"issued_at"?: string,"milestone_seq": number,"source_stamp_id": string,"user_id": string
                  }
                  Update: {
                    "coupon_id"?: string,"issued_at"?: string,"milestone_seq"?: number,"source_stamp_id"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "coupons_source_stamp_fkey"
      columns: ["user_id","milestone_seq","source_stamp_id"]
isOneToOne: false
      referencedRelation: "stamps"
      referencedColumns: ["user_id","seq","stamp_id"]
    }
                  ]
                },"daily_counters": {
                  Row: {
                    "last_display_no": number,"order_date": string
                  }
                  ComputedFields: never
                  Insert: {
                    "last_display_no"?: number,"order_date": string
                  }
                  Update: {
                    "last_display_no"?: number,"order_date"?: string
                  }
                  Relationships: [
                    
                  ]
                },"guest_order_tokens": {
                  Row: {
                    "created_at": string,"expires_at": string,"guest_order_token_id": string,"order_ref": string,"token_hash": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"expires_at": string,"guest_order_token_id"?: string,"order_ref": string,"token_hash": string
                  }
                  Update: {
                    "created_at"?: string,"expires_at"?: string,"guest_order_token_id"?: string,"order_ref"?: string,"token_hash"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "guest_order_tokens_order_ref_fkey"
      columns: ["order_ref"]
isOneToOne: true
      referencedRelation: "orders"
      referencedColumns: ["order_id"]
    }
                  ]
                },"menu_option_links": {
                  Row: {
                    "menu_id": string,"option_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "menu_id": string,"option_id": string
                  }
                  Update: {
                    "menu_id"?: string,"option_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "menu_option_links_menu_id_fkey"
      columns: ["menu_id"]
isOneToOne: false
      referencedRelation: "menus"
      referencedColumns: ["menu_id"]
    },{
      foreignKeyName: "menu_option_links_option_id_fkey"
      columns: ["option_id"]
isOneToOne: false
      referencedRelation: "menu_options"
      referencedColumns: ["option_id"]
    }
                  ]
                },"menu_options": {
                  Row: {
                    "group_id": string,"group_title": string,"label": string,"option_id": string,"price": number,"selection": string
                  }
                  ComputedFields: never
                  Insert: {
                    "group_id": string,"group_title": string,"label": string,"option_id": string,"price"?: number,"selection": string
                  }
                  Update: {
                    "group_id"?: string,"group_title"?: string,"label"?: string,"option_id"?: string,"price"?: number,"selection"?: string
                  }
                  Relationships: [
                    
                  ]
                },"menus": {
                  Row: {
                    "created_at": string,"description": string,"image_url": string | null,"is_coupon_eligible": boolean,"is_sold_out": boolean,"menu_id": string,"name": string,"price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string,"image_url"?: string | null,"is_coupon_eligible"?: boolean,"is_sold_out"?: boolean,"menu_id": string,"name": string,"price": number
                  }
                  Update: {
                    "created_at"?: string,"description"?: string,"image_url"?: string | null,"is_coupon_eligible"?: boolean,"is_sold_out"?: boolean,"menu_id"?: string,"name"?: string,"price"?: number
                  }
                  Relationships: [
                    
                  ]
                },"order_items": {
                  Row: {
                    "base_unit_price": number,"created_at": string,"menu_name": string,"menu_ref": string | null,"option_unit_price": number,"options": NonNullable<Json>,"order_item_id": string,"order_ref": string,"quantity": number,"stamp_unit_index_high_water": number,"subtotal": number,"unit_price": number
                  }
                  ComputedFields: never
                  Insert: {
                    "base_unit_price": number,"created_at"?: string,"menu_name": string,"menu_ref"?: string | null,"option_unit_price"?: number,"options"?: NonNullable<Json>,"order_item_id"?: string,"order_ref": string,"quantity": number,"stamp_unit_index_high_water"?: number,"subtotal": number,"unit_price": number
                  }
                  Update: {
                    "base_unit_price"?: number,"created_at"?: string,"menu_name"?: string,"menu_ref"?: string | null,"option_unit_price"?: number,"options"?: NonNullable<Json>,"order_item_id"?: string,"order_ref"?: string,"quantity"?: number,"stamp_unit_index_high_water"?: number,"subtotal"?: number,"unit_price"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "order_items_menu_ref_fkey"
      columns: ["menu_ref"]
isOneToOne: false
      referencedRelation: "menus"
      referencedColumns: ["menu_id"]
    },{
      foreignKeyName: "order_items_order_ref_fkey"
      columns: ["order_ref"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["order_id"]
    }
                  ]
                },"orders": {
                  Row: {
                    "cancel_idempotency_key": string | null,"cancel_reason": string | null,"created_at": string,"display_no": number | null,"estimated_ready_at": string | null,"order_date": string | null,"order_id": string,"order_status": string | null,"payment_key": string | null,"payment_status": string,"total_amount": number,"user_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "cancel_idempotency_key"?: string | null,"cancel_reason"?: string | null,"created_at"?: string,"display_no"?: number | null,"estimated_ready_at"?: string | null,"order_date"?: string | null,"order_id": string,"order_status"?: string | null,"payment_key"?: string | null,"payment_status"?: string,"total_amount": number,"user_id"?: string | null
                  }
                  Update: {
                    "cancel_idempotency_key"?: string | null,"cancel_reason"?: string | null,"created_at"?: string,"display_no"?: number | null,"estimated_ready_at"?: string | null,"order_date"?: string | null,"order_id"?: string,"order_status"?: string | null,"payment_key"?: string | null,"payment_status"?: string,"total_amount"?: number,"user_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"payment_attempts": {
                  Row: {
                    "amount": number,"created_at": string,"idempotency_key": string,"order_ref": string,"payment_attempt_id": string,"payment_key": string
                  }
                  ComputedFields: never
                  Insert: {
                    "amount": number,"created_at"?: string,"idempotency_key": string,"order_ref": string,"payment_attempt_id"?: string,"payment_key": string
                  }
                  Update: {
                    "amount"?: number,"created_at"?: string,"idempotency_key"?: string,"order_ref"?: string,"payment_attempt_id"?: string,"payment_key"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_attempts_order_ref_fkey"
      columns: ["order_ref"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["order_id"]
    }
                  ]
                },"payment_logs": {
                  Row: {
                    "created_at": string,"error_code": string | null,"from_order_status": string | null,"from_payment_status": string | null,"order_ref": string,"payment_log_id": string,"to_order_status": string | null,"to_payment_status": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"error_code"?: string | null,"from_order_status"?: string | null,"from_payment_status"?: string | null,"order_ref": string,"payment_log_id"?: string,"to_order_status"?: string | null,"to_payment_status"?: string | null
                  }
                  Update: {
                    "created_at"?: string,"error_code"?: string | null,"from_order_status"?: string | null,"from_payment_status"?: string | null,"order_ref"?: string,"payment_log_id"?: string,"to_order_status"?: string | null,"to_payment_status"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "payment_logs_order_ref_fkey"
      columns: ["order_ref"]
isOneToOne: false
      referencedRelation: "orders"
      referencedColumns: ["order_id"]
    }
                  ]
                },"stamps": {
                  Row: {
                    "created_at": string,"order_item_ref": string,"order_ref": string,"seq": number,"stamp_id": string,"unit_index": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"order_item_ref": string,"order_ref": string,"seq": number,"stamp_id"?: string,"unit_index": number,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"order_item_ref"?: string,"order_ref"?: string,"seq"?: number,"stamp_id"?: string,"unit_index"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "stamps_order_item_fkey"
      columns: ["order_ref","order_item_ref"]
isOneToOne: false
      referencedRelation: "order_items"
      referencedColumns: ["order_ref","order_item_id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "begin_payment_confirmation":
{ Args: { "p_amount": number,"p_order_id": string,"p_payment_key": string }; Returns: Json
                           },
"create_order":
{ Args: { "p_expires_at": string,"p_items": Json,"p_order_id": string,"p_token_hash": string,"p_total_amount": number }; Returns: Json
                           },
"finalize_payment_confirmation":
{ Args: { "p_order_id": string,"p_paid": boolean,"p_payment_key": string }; Returns: Json
                           },
"health_check":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
