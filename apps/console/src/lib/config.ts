export const DEFAULT_KOMZ_API_URL = 'https://api.komz.bzh';
export const DEFAULT_KOMZ_WEB_URL = 'https://komz.bzh';
export const KOMZ_CONTACT_EMAIL = 'contact@synapsr.io';

function stripTrailingSlashes(url: string): string {
  return url.replace(/\/+$/, '');
}

export function getKomzApiUrl(): string {
  const configured = process.env.NEXT_PUBLIC_KOMZ_API_URL?.trim();
  return stripTrailingSlashes(configured || DEFAULT_KOMZ_API_URL);
}

export function getKomzWebUrl(): string {
  const configured = process.env.NEXT_PUBLIC_KOMZ_WEB_URL?.trim();
  return stripTrailingSlashes(configured || DEFAULT_KOMZ_WEB_URL);
}

export const STORAGE_KEYS = {
  apiKey: 'komz_console_api_key',
  sessionToken: 'komz_console_session_token',
  selectedKeyId: 'komz_console_selected_key_id',
  locale: 'komz_console_locale',
  theme: 'komz_console_theme',
} as const;
