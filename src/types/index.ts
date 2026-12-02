// ============================================================================
// Chạm An Tâm — Core TypeScript Types & Interfaces
// Khớp 100% với Schema Supabase (Mục 8.2), JSON Schema AI (Mục 6.3),
// Core API Endpoints (Mục 6.2) và Bộ Kịch bản Test (Mục 7.3) trong PRD.md
// ============================================================================

// ----------------------------------------------------------------------------
// 1. Domain Union Types (Khớp CHECK constraints của PostgreSQL & AI Schema)
// ----------------------------------------------------------------------------

export type ProtectionLevel = 'BASIC' | 'STRICT';

export type InputType = 'URL' | 'SEARCH';

export type RiskLevel = 'LOW' | 'MEDIUM' | 'HIGH';

export type AnalysisAction =
  | 'ALLOW'
  | 'WARN_AND_OFFER_HELP'
  | 'BLOCK_AND_NOTIFY_COMPANION';

export type AlertType = 'HIGH_RISK_BLOCKED' | 'ELDER_HELP_REQUEST';

export type AlertStatus = 'PENDING' | 'CONFIRMED_SCAM' | 'MARKED_SAFE';

export type ScamCategory =
  | 'SAFE'
  | 'FAKE_GOVERNMENT_APK'
  | 'FAKE_BANK_PHISHING'
  | 'SCAM_RECOVERY_FRAUD'
  | 'HIGH_YIELD_INVESTMENT_SCAM'
  | 'FAKE_JOB_TASK_SCAM'
  | 'MIRACLE_MEDICINE_SCAM'
  | 'FAKE_PRIZE_SUBSIDY_SCAM'
  | 'CHEAP_TRAVEL_DEPOSIT_SCAM'
  | 'TYPOSQUATTING_OR_SHORTLINK'
  | 'MALWARE_APK_DOWNLOAD'
  | 'VISHING_CALL_SCAM'
  | 'SUSPICIOUS_IMAGE_OR_QR'
  | 'ACCOUNT_TRANSFER_SCAM'
  | 'OTHER_SUSPICIOUS'
  | (string & {});

export type AnalysisSource =
  | 'DEMO'
  | 'RULE_LAYER_1'
  | 'BRAND_IMPERSONATION'
  | 'WHITELIST'
  | 'CACHE'
  | 'GEMINI_AI'
  | 'FALLBACK_SAFE';

// ----------------------------------------------------------------------------
// 2. Cấu trúc JSON đầu ra chuẩn từ AI Engine (Mục 6.3 PRD)
// ----------------------------------------------------------------------------

export interface AIAnalysisResult {
  /** Điểm rủi ro từ 0 đến 100 (0-39: LOW, 40-74: MEDIUM, 75-100: HIGH) */
  risk_score: number;
  /** Mức độ rủi ro phân loại */
  risk_level: RiskLevel;
  /** Nhóm kịch bản lừa đảo tại Việt Nam (ví dụ: FAKE_GOVERNMENT_APK, SAFE...) */
  category: ScamCategory;
  /** Có phải liên kết tải tệp .apk / phần mềm độc hại ngoài kho chính thức không */
  is_apk_or_malware: boolean;
  /** Hành động bắt buộc hệ thống phải thực thi */
  action: AnalysisAction;
  /** Lời giải thích ngắn gọn tối đa 2 câu, xưng hô ấm áp ("bác"), không thuật ngữ kỹ thuật */
  friendly_explanation_elder: string;
  /** Tiêu đề cảnh báo ngắn gọn, bảo vệ quyền riêng tư gửi sang Người đồng hành */
  companion_alert_title: string;
  /** Gợi ý cách trò chuyện tinh tế (Empathy Script) giữ thể diện cho bố mẹ */
  companion_empathy_tip: string;
}

// ----------------------------------------------------------------------------
// 3. Supabase Database Table Interfaces (Mục 8.2 PRD)
// ----------------------------------------------------------------------------

export interface FamilySettingsRow {
  id: string;
  device_id: string;
  elder_name: string;
  companion_name: string;
  protection_level: ProtectionLevel;
  updated_at: string;
}

export interface FamilySessionFields {
  elder_token_hash: string | null;
  companion_token_hash: string | null;
  connection_id: string | null;
  session_expires_at: string | null;
  invite_hash: string | null;
  invite_expires_at: string | null;
}

export type FamilyRole = 'ELDER' | 'COMPANION';

export interface FamilyProfile {
  elder_name: string;
  companion_name: string;
  protection_level: ProtectionLevel;
  connected: boolean;
  expires_at: string;
}

export interface FamilySettingsInsert extends Partial<FamilySessionFields> {
  id?: string;
  device_id: string;
  elder_name?: string;
  companion_name?: string;
  protection_level?: ProtectionLevel;
  updated_at?: string;
}

export interface FamilySettingsUpdate extends Partial<FamilySessionFields> {
  id?: string;
  device_id?: string;
  elder_name?: string;
  companion_name?: string;
  protection_level?: ProtectionLevel;
  updated_at?: string;
}

export interface UrlCacheRow {
  id: string;
  input_value: string;
  input_type: InputType;
  risk_score: number;
  risk_level: RiskLevel;
  category: string;
  is_apk_or_malware: boolean;
  action: AnalysisAction;
  friendly_explanation_elder: string;
  companion_alert_title: string | null;
  companion_empathy_tip: string | null;
  created_at: string;
}

export interface UrlCacheInsert {
  id?: string;
  input_value: string;
  input_type: InputType;
  risk_score: number;
  risk_level: RiskLevel;
  category: string;
  is_apk_or_malware?: boolean;
  action: AnalysisAction;
  friendly_explanation_elder: string;
  companion_alert_title?: string | null;
  companion_empathy_tip?: string | null;
  created_at?: string;
}

export interface UrlCacheUpdate {
  id?: string;
  input_value?: string;
  input_type?: InputType;
  risk_score?: number;
  risk_level?: RiskLevel;
  category?: string;
  is_apk_or_malware?: boolean;
  action?: AnalysisAction;
  friendly_explanation_elder?: string;
  companion_alert_title?: string | null;
  companion_empathy_tip?: string | null;
  created_at?: string;
}

export interface AlertRow {
  id: string;
  device_id: string;
  alert_type: AlertType;
  target_value: string;
  risk_score: number;
  risk_level: RiskLevel;
  category: string;
  title: string;
  empathy_tip: string | null;
  status: AlertStatus;
  created_at: string;
}

export interface AlertInsert {
  id?: string;
  device_id?: string;
  alert_type: AlertType;
  target_value: string;
  risk_score?: number;
  risk_level: RiskLevel;
  category: string;
  title: string;
  empathy_tip?: string | null;
  status?: AlertStatus;
  created_at?: string;
  connection_id?: string;
  request_id?: string;
  target_digest?: string;
}

export interface AlertUpdate {
  id?: string;
  device_id?: string;
  alert_type?: AlertType;
  target_value?: string;
  risk_score?: number;
  risk_level?: RiskLevel;
  category?: string;
  title?: string;
  empathy_tip?: string | null;
  status?: AlertStatus;
  created_at?: string;
}

/**
 * Schema định nghĩa chuẩn cho createClient<Database>() của @supabase/supabase-js v2
 */
export interface Database {
  public: {
    Tables: {
      family_settings: {
        Row: FamilySettingsRow & FamilySessionFields;
        Insert: FamilySettingsInsert;
        Update: FamilySettingsUpdate;
        Relationships: [];
      };
      url_cache: {
        Row: UrlCacheRow;
        Insert: UrlCacheInsert;
        Update: UrlCacheUpdate;
        Relationships: [];
      };
      alerts: {
        Row: AlertRow & {
          connection_id: string | null;
          request_id: string | null;
          target_digest: string | null;
        };
        Insert: AlertInsert;
        Update: AlertUpdate;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

// ----------------------------------------------------------------------------
// 4. Core API Request / Response DTOs (Mục 6.2 PRD)
// ----------------------------------------------------------------------------

export interface AnalyzeUrlRequest {
  url: string;
  request_id: string;
  context_text?: string;
}

export interface AnalyzeUrlResponse extends AIAnalysisResult {
  normalized_url: string;
  final_url?: string;
  redirect_hops?: number;
  companion_approved?: boolean;
  source: AnalysisSource;
  model_used?: string;
  alert_created: boolean;
  alert_id?: string;
  alert_delivery?: 'SENT' | 'UNPAIRED' | 'FAILED';
  alert_receipt?: string;
  latency_ms: number;
}

export interface SearchResultItem {
  title: string;
  link: string;
  snippet: string;
  displayLink?: string;
  position?: number;
}

export interface AnalyzeSearchRequest {
  query: string;
  request_id?: string;
  approved_alert_id?: string;
}

export interface AnalyzeSearchResponse {
  query: string;
  analysis: AIAnalysisResult;
  results: SearchResultItem[];
  can_browse?: boolean;
  search_performed?: boolean;
  source: AnalysisSource;
  model_used?: string;
  alert_created: boolean;
  alert_id?: string;
  alert_delivery?: 'SENT' | 'UNPAIRED' | 'FAILED';
  alert_receipt?: string;
  latency_ms: number;
}

export type ImageMimeType = 'image/jpeg' | 'image/png' | 'image/webp';

export interface AnalyzeImageRequest {
  image_base64: string;
  mime_type: ImageMimeType;
  qr_text?: string;
  request_id: string;
}

export interface AnalyzeImageResponse {
  analysis: AIAnalysisResult;
  detected_qr_url?: string;
  target_label: string;
  source: AnalysisSource;
  model_used?: string;
  alert_created: boolean;
  alert_id?: string;
  alert_delivery?: 'SENT' | 'UNPAIRED' | 'FAILED';
  alert_receipt?: string;
  latency_ms: number;
}

export type VishingScenarioKey =
  | 'AUTHORITY_THREAT'
  | 'BANK_OTP_TRAP'
  | 'SAFE_ACCOUNT_TRANSFER'
  | 'IMPERSONATED_RELATIVE';

export interface VishingAlertRequest {
  scenario: VishingScenarioKey;
  request_id: string;
}

export interface VishingAlertResponse {
  success: boolean;
  alert_created: boolean;
  alert_delivery: 'SENT' | 'UNPAIRED' | 'FAILED';
  alert_id?: string;
}

export type ElderRecentAlert = Pick<
  AlertRow,
  'id' | 'alert_type' | 'target_value' | 'risk_score' | 'risk_level' | 'category' | 'title' | 'status' | 'created_at'
>;

export interface ElderAlertsResponse {
  alerts: ElderRecentAlert[];
}

export interface CompanionHelpRequest {
  receipt: string;
  target_value: string;
}

export interface CompanionHelpResponse {
  success: boolean;
  alert: AlertRow;
}

export interface CompanionAlertsResponse {
  alerts: AlertRow[];
  settings: FamilyProfile;
}

export interface CompanionResolveRequest {
  alert_id: string;
  status: Extract<AlertStatus, 'CONFIRMED_SCAM' | 'MARKED_SAFE'>;
}

export interface CompanionResolveResponse {
  success: boolean;
  alert: AlertRow;
}

export interface UpdateFamilySettingsRequest {
  elder_name?: string;
  companion_name?: string;
  protection_level?: ProtectionLevel;
}

// ----------------------------------------------------------------------------
// 5. Bộ 8 Kịch bản Test mẫu cho Ban Giám Khảo
// ----------------------------------------------------------------------------

export interface DemoScenario {
  id: number;
  label: string;
  channel: 'Zalo' | 'SMS' | 'Facebook' | 'Tìm kiếm' | 'Tin tức';
  inputType: InputType;
  inputValue: string;
  expectedRiskLevel: RiskLevel;
  expectedRiskScore: number;
  description: string;
}
