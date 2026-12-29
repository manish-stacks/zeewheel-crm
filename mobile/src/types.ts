export interface UserInfo {
  id: number;
  emp_code?: string | null;
  name: string;
  email: string;
  mobile?: string | null;
  role_id: number;
  role_slug: string;
  role_name: string;
  branch_name?: string | null;
  scope: string;
}

export interface BrandingInfo {
  company_name: string;
  company_tagline: string;
  theme_primary: string;
  theme_accent: string;
  theme_sidebar: string;
  call_recording_enabled?: boolean;
  mobile_api_base_url?: string;
}

export interface LeadItem {
  id: number;
  lead_code: string;
  customer_name: string;
  mobile: string;
  whatsapp?: string | null;
  city?: string | null;
  area?: string | null;
  brand_name?: string | null;
  model_name?: string | null;
  variant_name?: string | null;
  mfg_year?: number | null;
  reg_no?: string | null;
  status_id?: number | null;
  status_name?: string | null;
  status_slug?: string | null;
  status_color?: string | null;
  stage?: string | null;
  priority?: string | null;
  source_name?: string | null;
  assignee_name?: string | null;
  inspector_name?: string | null;
  inspection_id?: number | null;
  inspection_status?: string | null;
  expected_price?: number | null;
  created_at?: string | null;
  next_followup_at?: string | null;
}

export interface InspectionItem {
  id: number;
  inspection_code: string;
  lead_id: number;
  customer_name?: string | null;
  mobile?: string | null;
  city?: string | null;
  brand_name?: string | null;
  model_name?: string | null;
  reg_no?: string | null;
  mfg_year?: number | null;
  status: string;
  overall_grade?: string | null;
  passed_count?: number | null;
  failed_count?: number | null;
  inspector_name?: string | null;
  estimated_price?: number | null;
  scheduled_date?: string | null;
  inspection_date?: string | null;
  final_recommendation?: string | null;
}

export interface InspectorOption {
  id: number;
  name: string;
  email?: string;
}
