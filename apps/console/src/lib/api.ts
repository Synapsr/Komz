import { getKomzApiUrl } from './config';
import type {
  AccessRequestCreateInput,
  AccessRequestCreateResponse,
  AccessRequestStatus,
  AdminAccessRequestsResponse,
  AdminApproveRequestBody,
  AdminApproveResponse,
  AdminCreateKeyBody,
  AdminCreateKeyResponse,
  AdminKeysResponse,
  AdminRejectResponse,
  AdminRevokeKeyResponse,
  AdminUsersResponse,
  AuthMeResponse,
  AuthRequestResponse,
  AuthVerifyResponse,
  Locale,
  ModelsListResponse,
  TranscriptionLanguageOption,
  TranscriptionResponseFormat,
  TranscriptionResultData,
  TranslateResultData,
  TranslationLanguageCode,
  UpdateMeInput,
  UpdateMeResponse,
  UsageResponse,
  UserCreateKeyResponse,
  VerboseTranscriptionJson,
} from './types';

export class KomzApiError extends Error {
  status: number;
  code?: string;
  errorType?: string;
  isNetworkError: boolean;

  constructor(
    message: string,
    options: { status: number; code?: string; errorType?: string; isNetworkError?: boolean }
  ) {
    super(message);
    this.name = 'KomzApiError';
    this.status = options.status;
    this.code = options.code;
    this.errorType = options.errorType;
    this.isNetworkError = Boolean(options.isNetworkError);
  }
}

async function parseErrorResponse(response: Response): Promise<KomzApiError> {
  let message = `HTTP ${response.status} ${response.statusText}`.trim();
  let code: string | undefined;
  let errorType: string | undefined;

  try {
    const contentType = response.headers.get('content-type') || '';
    if (contentType.includes('application/json')) {
      const payload = (await response.json()) as {
        error?: { message?: string; code?: string; type?: string };
        detail?: string;
      };
      if (payload.error?.message) {
        message = payload.error.message;
        code = payload.error.code;
        errorType = payload.error.type;
      } else if (typeof payload.detail === 'string') {
        message = payload.detail;
      }
    } else {
      const text = (await response.text()).trim();
      if (text) {
        message = text.slice(0, 300);
      }
    }
  } catch {
    // Keep default HTTP message if error body cannot be parsed.
  }

  return new KomzApiError(message, {
    status: response.status,
    code,
    errorType,
  });
}

async function safeFetch(input: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(input, init);
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'Network error';
    throw new KomzApiError(detail, {
      status: 0,
      code: 'network_error',
      isNetworkError: true,
    });
  }
}

export interface TranscribeAudioParams {
  apiKey?: string;
  sessionToken?: string | null;
  keyId?: string | null;
  file: Blob;
  filename: string;
  model: string;
  language: TranscriptionLanguageOption;
  responseFormat: TranscriptionResponseFormat;
  prompt?: string;
  apiUrl?: string;
}

export async function transcribeAudio(
  params: TranscribeAudioParams
): Promise<TranscriptionResultData> {
  const baseUrl = (params.apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const form = new FormData();
  form.append('file', params.file, params.filename);
  form.append('model', params.model);
  form.append('response_format', params.responseFormat);
  if (params.language !== 'auto') {
    form.append('language', params.language);
  }
  if (params.prompt?.trim()) {
    form.append('prompt', params.prompt.trim());
  }

  const headers: Record<string, string> = {};
  const token = params.apiKey?.trim() || params.sessionToken?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (params.keyId?.trim()) {
    headers['X-Komz-Key-Id'] = params.keyId.trim();
  }

  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const response = await safeFetch(`${baseUrl}/v1/audio/transcriptions`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: form,
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const clientElapsedMs = Math.max(
    1,
    Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt)
  );
  const headerLatencyRaw = response.headers.get('X-Komz-Latency-Ms');
  const parsedHeaderLatency = headerLatencyRaw ? Number(headerLatencyRaw) : Number.NaN;
  const hasHeaderLatency = Number.isFinite(parsedHeaderLatency) && parsedHeaderLatency >= 0;

  const rateRemainingRaw = response.headers.get('X-RateLimit-Remaining');
  const quotaUsedRaw = response.headers.get('X-Quota-Seconds-Used');
  const quotaLimitRaw = response.headers.get('X-Quota-Seconds-Limit');

  const rateLimitRemaining =
    rateRemainingRaw !== null && Number.isFinite(Number(rateRemainingRaw))
      ? Number(rateRemainingRaw)
      : undefined;
  const quotaSecondsUsed =
    quotaUsedRaw !== null && Number.isFinite(Number(quotaUsedRaw))
      ? Number(quotaUsedRaw)
      : undefined;
  const quotaSecondsLimit =
    quotaLimitRaw === 'unlimited'
      ? 'unlimited'
      : quotaLimitRaw !== null && Number.isFinite(Number(quotaLimitRaw))
        ? Number(quotaLimitRaw)
        : undefined;

  let text = '';
  let rawOutput = '';
  let verbose: VerboseTranscriptionJson | undefined;
  let durationSeconds: number | undefined;

  if (params.responseFormat === 'json') {
    const data = (await response.json()) as { text?: string };
    text = data.text ?? '';
    rawOutput = JSON.stringify(data, null, 2);
  } else if (params.responseFormat === 'verbose_json') {
    const data = (await response.json()) as VerboseTranscriptionJson;
    verbose = data;
    text = data.text ?? '';
    durationSeconds = typeof data.duration === 'number' ? data.duration : undefined;
    rawOutput = JSON.stringify(data, null, 2);
  } else {
    const plain = await response.text();
    text = plain;
    rawOutput = plain;
  }

  return {
    format: params.responseFormat,
    model: params.model,
    text,
    rawOutput,
    verbose,
    latencyMs: hasHeaderLatency ? Math.round(parsedHeaderLatency) : clientElapsedMs,
    latencySource: hasHeaderLatency ? 'header' : 'client',
    durationSeconds,
    rateLimitRemaining,
    quotaSecondsUsed,
    quotaSecondsLimit,
  };
}

export interface TranslateTextParams {
  apiKey?: string;
  sessionToken?: string | null;
  keyId?: string | null;
  text: string;
  sourceLang: TranslationLanguageCode;
  targetLang: TranslationLanguageCode;
  model: string;
  glossary?: string;
  apiUrl?: string;
}

export async function translateText(params: TranslateTextParams): Promise<TranslateResultData> {
  const baseUrl = (params.apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  const token = params.apiKey?.trim() || params.sessionToken?.trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (!params.apiKey?.trim() && params.keyId?.trim()) {
    headers['X-Komz-Key-Id'] = params.keyId.trim();
  }

  const body: Record<string, string> = {
    text: params.text,
    source_lang: params.sourceLang,
    target_lang: params.targetLang,
    model: params.model,
  };
  if (params.glossary?.trim()) {
    body.glossary = params.glossary.trim();
  }

  const startedAt = typeof performance !== 'undefined' ? performance.now() : Date.now();
  const response = await safeFetch(`${baseUrl}/v1/translate`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw await parseErrorResponse(response);
  }

  const clientElapsedMs = Math.max(
    1,
    Math.round((typeof performance !== 'undefined' ? performance.now() : Date.now()) - startedAt)
  );
  const rateRemainingRaw = response.headers.get('X-RateLimit-Remaining');
  const rateLimitRemaining =
    rateRemainingRaw !== null && Number.isFinite(Number(rateRemainingRaw))
      ? Number(rateRemainingRaw)
      : undefined;

  const data = (await response.json()) as {
    text?: string;
    model?: string;
    source_lang?: string;
    target_lang?: string;
    latency_ms?: number;
    usage?: { input_chars?: number; output_chars?: number };
  };

  const translatedText = data.text ?? '';
  return {
    text: translatedText,
    model: data.model ?? params.model,
    source_lang: data.source_lang ?? params.sourceLang,
    target_lang: data.target_lang ?? params.targetLang,
    latency_ms:
      typeof data.latency_ms === 'number' && Number.isFinite(data.latency_ms)
        ? Math.round(data.latency_ms)
        : clientElapsedMs,
    usage: {
      input_chars: data.usage?.input_chars ?? params.text.trim().length,
      output_chars: data.usage?.output_chars ?? translatedText.length,
    },
    rateLimitRemaining,
  };
}

export async function fetchUsage(
  authToken: string,
  apiUrl?: string,
  keyId?: string | null
): Promise<UsageResponse> {
  const baseUrl = (apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const headers: Record<string, string> = {};
  if (authToken.trim()) {
    headers.Authorization = `Bearer ${authToken.trim()}`;
  }
  if (keyId?.trim()) {
    headers['X-Komz-Key-Id'] = keyId.trim();
  }
  const response = await safeFetch(`${baseUrl}/v1/me/usage`, {
    method: 'GET',
    headers,
    credentials: 'include',
    cache: 'no-store',
  });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as UsageResponse;
}

export async function requestLoginCode(
  email: string,
  locale: Locale = 'fr',
  apiUrl?: string
): Promise<AuthRequestResponse> {
  const baseUrl = (apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const response = await safeFetch(`${baseUrl}/v1/auth/request`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify({ email: email.trim(), locale }),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as AuthRequestResponse;
}

export async function verifyLoginCode(
  payload: { email: string; code: string } | { token: string },
  apiUrl?: string
): Promise<AuthVerifyResponse> {
  const baseUrl = (apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const response = await safeFetch(`${baseUrl}/v1/auth/verify`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    credentials: 'include',
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as AuthVerifyResponse;
}

export async function fetchAuthMe(
  sessionToken?: string | null,
  apiUrl?: string
): Promise<AuthMeResponse> {
  const baseUrl = (apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const headers: Record<string, string> = {};
  if (sessionToken?.trim()) {
    headers.Authorization = `Bearer ${sessionToken.trim()}`;
  }
  const response = await safeFetch(`${baseUrl}/v1/auth/me`, {
    method: 'GET',
    headers,
    credentials: 'include',
    cache: 'no-store',
  });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as AuthMeResponse;
}

export async function updateAuthMe(
  sessionToken: string | null,
  body: UpdateMeInput,
  apiUrl?: string
): Promise<UpdateMeResponse> {
  const baseUrl = (apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (sessionToken?.trim()) {
    headers.Authorization = `Bearer ${sessionToken.trim()}`;
  }
  const response = await safeFetch(`${baseUrl}/v1/auth/me`, {
    method: 'PATCH',
    headers,
    credentials: 'include',
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as UpdateMeResponse;
}

export async function logoutSession(
  sessionToken?: string | null,
  apiUrl?: string
): Promise<void> {
  const baseUrl = (apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const headers: Record<string, string> = {};
  if (sessionToken?.trim()) {
    headers.Authorization = `Bearer ${sessionToken.trim()}`;
  }
  const response = await safeFetch(`${baseUrl}/v1/auth/logout`, {
    method: 'POST',
    headers,
    credentials: 'include',
  });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
}

export async function createMyKey(
  sessionToken: string | null,
  name?: string,
  apiUrl?: string
): Promise<UserCreateKeyResponse> {
  const baseUrl = (apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (sessionToken?.trim()) {
    headers.Authorization = `Bearer ${sessionToken.trim()}`;
  }
  const response = await safeFetch(`${baseUrl}/v1/me/keys`, {
    method: 'POST',
    headers,
    credentials: 'include',
    body: JSON.stringify(name?.trim() ? { name: name.trim() } : {}),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as UserCreateKeyResponse;
}

export async function revokeMyKey(
  sessionToken: string | null,
  keyId: string,
  apiUrl?: string
): Promise<AdminRevokeKeyResponse> {
  const baseUrl = (apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const headers: Record<string, string> = {};
  if (sessionToken?.trim()) {
    headers.Authorization = `Bearer ${sessionToken.trim()}`;
  }
  const response = await safeFetch(`${baseUrl}/v1/me/keys/${encodeURIComponent(keyId)}`, {
    method: 'DELETE',
    headers,
    credentials: 'include',
  });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as AdminRevokeKeyResponse;
}

export async function fetchModels(apiUrl?: string): Promise<ModelsListResponse> {
  const baseUrl = (apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const response = await safeFetch(`${baseUrl}/v1/models`, {
    method: 'GET',
    cache: 'no-store',
  });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as ModelsListResponse;
}

export async function submitAccessRequest(
  payload: AccessRequestCreateInput,
  apiUrl?: string
): Promise<AccessRequestCreateResponse> {
  const baseUrl = (apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const response = await safeFetch(`${baseUrl}/v1/access-requests`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as AccessRequestCreateResponse;
}

export async function adminListAccessRequests(
  adminToken: string,
  status?: AccessRequestStatus,
  apiUrl?: string
): Promise<AdminAccessRequestsResponse> {
  const baseUrl = (apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const query = status ? `?status=${encodeURIComponent(status)}` : '';
  const response = await safeFetch(`${baseUrl}/v1/admin/access-requests${query}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${adminToken.trim()}`,
    },
    cache: 'no-store',
  });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as AdminAccessRequestsResponse;
}

export async function adminApproveAccessRequest(
  adminToken: string,
  requestId: string,
  body?: AdminApproveRequestBody,
  apiUrl?: string
): Promise<AdminApproveResponse> {
  const baseUrl = (apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const response = await safeFetch(
    `${baseUrl}/v1/admin/access-requests/${encodeURIComponent(requestId)}/approve`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body ?? {}),
    }
  );
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as AdminApproveResponse;
}

export async function adminRejectAccessRequest(
  adminToken: string,
  requestId: string,
  reviewNote?: string,
  apiUrl?: string
): Promise<AdminRejectResponse> {
  const baseUrl = (apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const response = await safeFetch(
    `${baseUrl}/v1/admin/access-requests/${encodeURIComponent(requestId)}/reject`,
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${adminToken.trim()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ review_note: reviewNote?.trim() || null }),
    }
  );
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as AdminRejectResponse;
}

export async function adminListKeys(
  adminToken: string,
  apiUrl?: string
): Promise<AdminKeysResponse> {
  const baseUrl = (apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const response = await safeFetch(`${baseUrl}/v1/admin/keys`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${adminToken.trim()}`,
    },
    cache: 'no-store',
  });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as AdminKeysResponse;
}

export async function adminCreateKey(
  adminToken: string,
  body: AdminCreateKeyBody,
  apiUrl?: string
): Promise<AdminCreateKeyResponse> {
  const baseUrl = (apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const response = await safeFetch(`${baseUrl}/v1/admin/keys`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${adminToken.trim()}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as AdminCreateKeyResponse;
}

export async function adminRevokeKey(
  adminToken: string,
  keyId: string,
  apiUrl?: string
): Promise<AdminRevokeKeyResponse> {
  const baseUrl = (apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const response = await safeFetch(`${baseUrl}/v1/admin/keys/${encodeURIComponent(keyId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${adminToken.trim()}`,
    },
  });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as AdminRevokeKeyResponse;
}

export async function adminListUsers(
  adminToken: string,
  apiUrl?: string
): Promise<AdminUsersResponse> {
  const baseUrl = (apiUrl || getKomzApiUrl()).replace(/\/+$/, '');
  const response = await safeFetch(`${baseUrl}/v1/admin/users`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${adminToken.trim()}`,
    },
    cache: 'no-store',
  });
  if (!response.ok) {
    throw await parseErrorResponse(response);
  }
  return (await response.json()) as AdminUsersResponse;
}
