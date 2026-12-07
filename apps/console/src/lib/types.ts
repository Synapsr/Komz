export type Locale = 'fr' | 'br' | 'en';
export type ThemeMode = 'light' | 'dark';

export type ModelCapability = 'asr' | 'tts' | 'translation';
export type ModelStatus = 'available' | 'open_weights' | 'gpu_only' | 'coming_soon' | 'legacy';
export type TierKind = 'community_free' | 'commercial';
export type UsageType = 'open_source' | 'non_commercial' | 'commercial';
export type AccessRequestStatus = 'pending' | 'approved' | 'rejected';

export type TranscriptionResponseFormat = 'json' | 'verbose_json' | 'text' | 'srt' | 'vtt';
export type TranscriptionLanguageOption = 'br' | 'auto' | 'fr';
export type TtsFormatOption = 'mp3' | 'wav' | 'opus';
export type TranslationLanguageCode = 'fr' | 'br' | 'br-oral' | 'br-gwenedeg' | 'galo';

export interface KomzModelMeta {
  name: string;
  tier: string;
  version: string;
  capability: ModelCapability;
  status: ModelStatus;
  engine: string;
  huggingface_repo: string | null;
  huggingface_url: string | null;
  license?: string | null;
  parameters_m: number | null;
  size_mb: number | null;
  feature_dim?: number | null;
  languages: string[];
  default_language: string;
  priority_gpu: boolean;
  speed_note: string | null;
  benchmarks: Record<string, number | string>;
  aliases: string[];
  description: string;
}

export interface ModelObject {
  id: string;
  object: 'model';
  created: number;
  owned_by: string;
  komz: KomzModelMeta;
}

export interface ModelsListResponse {
  object: 'list';
  data: ModelObject[];
}

export interface TranscriptionSegment {
  id: number;
  start: number;
  end: number;
  text: string;
  avg_logprob?: number;
  no_speech_prob?: number;
}

export interface VerboseTranscriptionJson {
  task: string;
  language: string;
  duration: number;
  text: string;
  segments: TranscriptionSegment[];
}

export interface TranscriptionResultData {
  format: TranscriptionResponseFormat;
  model: string;
  text: string;
  rawOutput: string;
  verbose?: VerboseTranscriptionJson;
  latencyMs: number;
  latencySource: 'header' | 'client';
  durationSeconds?: number;
  rateLimitRemaining?: number;
  quotaSecondsUsed?: number;
  quotaSecondsLimit?: number | 'unlimited';
}

export interface TranslateResultData {
  text: string;
  model: string;
  source_lang: string;
  target_lang: string;
  latency_ms: number;
  usage: {
    input_chars: number;
    output_chars: number;
  };
  rateLimitRemaining?: number;
}

export interface UsageByModelItem {
  model_id: string;
  requests_count: number;
  audio_seconds: number;
  avg_processing_ms: number;
}

export interface UsageResponse {
  api_key: {
    id: string;
    name: string;
    key_prefix: string;
    tier: TierKind | string;
    status: string;
    created_at: string;
    last_used_at: string | null;
  };
  limits: {
    rate_limit_per_hour: number;
    monthly_audio_seconds_limit: number | null;
    max_file_size_mb: number;
  };
  current_hour: {
    requests_used: number;
    requests_remaining: number;
    reset_at: string;
  };
  current_month: {
    billing_month: string;
    requests_count: number;
    audio_seconds_used: number;
    audio_seconds_remaining: number | null;
    total_file_bytes: number;
  };
  by_model: UsageByModelItem[];
}

export interface AccessRequestCreateInput {
  name: string;
  email: string;
  organization?: string | null;
  project_url?: string | null;
  usage_type: UsageType;
  models: string[];
  expected_monthly_minutes?: number | null;
  notes?: string | null;
}

export interface AccessRequestCreateResponse {
  id: string;
  status: AccessRequestStatus;
  suggested_tier: TierKind;
  models: string[];
  created_at: string;
  message: string;
  notifications?: {
    requester_email_sent: boolean;
    admin_email_sent: boolean;
  };
}

export interface AccessRequestRecord {
  id: string;
  name: string;
  email: string;
  organization: string | null;
  project_url: string | null;
  usage_type: UsageType;
  models: string[];
  expected_monthly_minutes: number | null;
  notes: string | null;
  status: AccessRequestStatus;
  review_note: string | null;
  issued_key_id: string | null;
  created_at: string;
  reviewed_at: string | null;
}

export interface ApiKeyPublicRecord {
  id: string;
  name: string;
  key_prefix: string;
  tier: TierKind | string;
  user_id?: string | null;
  owner_email: string | null;
  organization: string | null;
  rate_limit_per_hour: number;
  monthly_audio_seconds_limit: number | null;
  max_file_size_mb: number;
  status: 'active' | 'revoked' | string;
  access_request_id: string | null;
  created_at: string;
  revoked_at: string | null;
  last_used_at: string | null;
}

export interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  organization: string | null;
  usage_type: UsageType | null;
  locale: Locale | string;
  onboarding_completed_at: string | null;
  created_at: string;
  last_login_at: string | null;
}

export interface UserApiKeyItem extends ApiKeyPublicRecord {
  current_month_audio_seconds: number;
  current_month_requests: number;
}

export interface AuthRequestResponse {
  ok: boolean;
  email: string;
  expires_in_seconds: number;
  email_sent: boolean;
}

export interface AuthVerifyResponse {
  session_token: string;
  expires_at: string;
  user: UserProfile;
  keys: UserApiKeyItem[];
  needs_onboarding: boolean;
}

export interface AuthMeResponse {
  user: UserProfile;
  keys: UserApiKeyItem[];
  pending_access_requests: AccessRequestRecord[];
  self_serve_enabled: boolean;
  self_serve_max_active_keys?: number;
  needs_onboarding?: boolean;
}

export interface UpdateMeInput {
  name?: string | null;
  organization?: string | null;
  usage_type?: UsageType | null;
  locale?: Locale;
  complete_onboarding?: boolean;
}

export interface UpdateMeResponse {
  user: UserProfile;
  needs_onboarding: boolean;
}

export interface UserCreateKeyResponse {
  api_key: string;
  key: UserApiKeyItem;
  warning: string;
}

export interface AdminKeyItem extends ApiKeyPublicRecord {
  current_month_audio_seconds: number;
  current_month_requests: number;
}

export interface AdminAccessRequestsResponse {
  object: 'list';
  data: AccessRequestRecord[];
}

export interface AdminKeysResponse {
  object: 'list';
  billing_month: string;
  data: AdminKeyItem[];
}

export interface AdminApproveRequestBody {
  tier?: TierKind;
  key_name?: string;
  rate_limit_per_hour?: number;
  monthly_audio_seconds_limit?: number;
  unlimited_monthly_quota?: boolean;
  max_file_size_mb?: number;
  review_note?: string;
  send_email?: boolean;
}

export interface AdminApproveResponse {
  access_request: AccessRequestRecord;
  key: ApiKeyPublicRecord;
  api_key: string;
  warning: string;
  email_sent?: boolean;
  email_error?: string | null;
}

export interface AdminRejectResponse {
  access_request: AccessRequestRecord;
  email_sent?: boolean;
  email_error?: string | null;
}

export interface AdminCreateKeyBody {
  name: string;
  tier: TierKind;
  owner_email?: string | null;
  organization?: string | null;
  rate_limit_per_hour?: number | null;
  monthly_audio_seconds_limit?: number | null;
  unlimited_monthly_quota?: boolean;
  max_file_size_mb?: number | null;
  send_email?: boolean;
}

export interface AdminCreateKeyResponse {
  key: ApiKeyPublicRecord;
  api_key: string;
  warning: string;
  email_sent?: boolean;
  email_error?: string | null;
}

export interface AdminRevokeKeyResponse {
  id: string;
  deleted: boolean;
  status: string;
  revoked_at: string | null;
}

export interface AdminUserItem extends UserProfile {
  onboarding_completed: boolean;
  active_keys_count: number;
  total_keys_count: number;
  keys: ApiKeyPublicRecord[];
}

export interface AdminUsersResponse {
  object: 'list';
  data: AdminUserItem[];
}
