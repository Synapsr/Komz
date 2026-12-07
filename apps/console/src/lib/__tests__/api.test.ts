import { describe, expect, it, vi } from 'vitest';
import {
  adminApproveAccessRequest,
  adminListUsers,
  adminRevokeKey,
  createMyKey,
  fetchAuthMe,
  fetchModels,
  fetchUsage,
  KomzApiError,
  logoutSession,
  requestLoginCode,
  revokeMyKey,
  submitAccessRequest,
  transcribeAudio,
  translateText,
  updateAuthMe,
  verifyLoginCode,
} from '../api';

describe('Komz Cloud API client', () => {
  it('posts multipart FormData to /v1/audio/transcriptions and reads X-Komz-Latency-Ms', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ text: "Demat deoc'h !" }), {
        status: 200,
        headers: {
          'Content-Type': 'application/json',
          'X-Komz-Latency-Ms': '342',
          'X-RateLimit-Remaining': '59',
        },
      })
    );
    vi.stubGlobal('fetch', fetchMock);

    const blob = new Blob(['fake-wav'], { type: 'audio/wav' });
    const res = await transcribeAudio({
      apiKey: 'kmz_live_testkey',
      file: blob,
      filename: 'sample.wav',
      model: 'komz-max-v4',
      language: 'br',
      responseFormat: 'json',
      apiUrl: 'https://api.komz.bzh',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.komz.bzh/v1/audio/transcriptions');
    expect(init.method).toBe('POST');
    expect((init.headers as Record<string, string>).Authorization).toBe('Bearer kmz_live_testkey');
    expect(init.body).toBeInstanceOf(FormData);
    const form = init.body as FormData;
    expect(form.get('model')).toBe('komz-max-v4');
    expect(form.get('language')).toBe('br');
    expect(form.get('response_format')).toBe('json');

    expect(res.text).toBe("Demat deoc'h !");
    expect(res.latencyMs).toBe(342);
    expect(res.latencySource).toBe('header');
    expect(res.rateLimitRemaining).toBe(59);
  });

  it('parses structured OpenAI-style error payloads into KomzApiError', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            error: {
              message: 'Invalid API key.',
              type: 'authentication_error',
              code: 'invalid_api_key',
            },
          }),
          {
            status: 401,
            headers: { 'Content-Type': 'application/json' },
          }
        )
      )
    );

    await expect(fetchUsage('kmz_live_bad', 'https://api.komz.bzh')).rejects.toMatchObject({
      name: 'KomzApiError',
      status: 401,
      code: 'invalid_api_key',
      message: 'Invalid API key.',
    });
  });

  it('flags network failures with isNetworkError=true for mailto fallback', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));

    try {
      await submitAccessRequest(
        {
          name: 'Mael',
          email: 'mael@bzh.example',
          usage_type: 'open_source',
          models: ['komz-max-v4'],
        },
        'https://api.komz.bzh'
      );
      expect.unreachable('Should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(KomzApiError);
      expect((err as KomzApiError).isNetworkError).toBe(true);
    }
  });

  it('calls models and admin approve/revoke endpoints with expected headers', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ object: 'list', data: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            access_request: { id: 'req_1', status: 'approved' },
            key: { id: 'key_1', name: 'Test', key_prefix: 'kmz_live_abcd' },
            api_key: 'kmz_live_secret_once',
            warning: 'Shown once',
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'key_1', deleted: true, status: 'revoked' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    const models = await fetchModels('https://api.komz.bzh');
    expect(models.object).toBe('list');

    const approved = await adminApproveAccessRequest(
      'adm_token_123',
      'req_1',
      undefined,
      'https://api.komz.bzh'
    );
    expect(approved.api_key).toBe('kmz_live_secret_once');

    const revoked = await adminRevokeKey('adm_token_123', 'key_1', 'https://api.komz.bzh');
    expect(revoked.deleted).toBe(true);
  });

  it('calls passwordless auth, account, personal keys, and session STT endpoints cleanly', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({ ok: true, email: 'ana@bzh.org', expires_in_seconds: 900, email_sent: true }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            session_token: 'kmz_sess_abc123',
            expires_at: '2027-01-05T00:00:00Z',
            user: { id: 'usr_1', email: 'ana@bzh.org', name: null, organization: null, usage_type: null, locale: 'br', onboarding_completed_at: null, created_at: '2026-12-06T00:00:00Z', last_login_at: '2026-12-06T00:00:00Z' },
            keys: [],
            needs_onboarding: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            user: { id: 'usr_1', email: 'ana@bzh.org', name: 'Ana', organization: null, usage_type: 'open_source', locale: 'br', onboarding_completed_at: null, created_at: '2026-12-06T00:00:00Z', last_login_at: '2026-12-06T00:00:00Z' },
            keys: [],
            pending_access_requests: [],
            self_serve_enabled: true,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            user: { id: 'usr_1', email: 'ana@bzh.org', name: 'Ana', organization: 'Skol', usage_type: 'open_source', locale: 'br', onboarding_completed_at: '2026-12-06T00:01:00Z', created_at: '2026-12-06T00:00:00Z', last_login_at: '2026-12-06T00:00:00Z' },
            needs_onboarding: false,
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            api_key: 'kmz_live_selfserve_secret',
            key: { id: 'key_me_1', name: 'My Key', key_prefix: 'kmz_live_selfserv', tier: 'community_free', status: 'active' },
            warning: 'Shown once',
          }),
          { status: 201, headers: { 'Content-Type': 'application/json' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ text: 'Demat !' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ id: 'key_me_1', deleted: true, status: 'revoked', revoked_at: '2026-12-06T00:02:00Z' }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ ok: true }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ object: 'list', data: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      );
    vi.stubGlobal('fetch', fetchMock);

    const reqRes = await requestLoginCode('ana@bzh.org', 'br', 'https://api.komz.bzh');
    expect(reqRes.ok).toBe(true);

    const verRes = await verifyLoginCode({ email: 'ana@bzh.org', code: '123456' }, 'https://api.komz.bzh');
    expect(verRes.session_token).toBe('kmz_sess_abc123');

    const meRes = await fetchAuthMe('kmz_sess_abc123', 'https://api.komz.bzh');
    expect(meRes.self_serve_enabled).toBe(true);

    const updated = await updateAuthMe(
      'kmz_sess_abc123',
      { name: 'Ana', complete_onboarding: true },
      'https://api.komz.bzh'
    );
    expect(updated.needs_onboarding).toBe(false);

    const created = await createMyKey('kmz_sess_abc123', 'My Key', 'https://api.komz.bzh');
    expect(created.api_key).toBe('kmz_live_selfserve_secret');

    const stt = await transcribeAudio({
      sessionToken: 'kmz_sess_abc123',
      keyId: 'key_me_1',
      file: new Blob(['wav'], { type: 'audio/wav' }),
      filename: 'test.wav',
      model: 'komz-max-v4',
      language: 'br',
      responseFormat: 'json',
      apiUrl: 'https://api.komz.bzh',
    });
    expect(stt.text).toBe('Demat !');
    const sttCallHeaders = (fetchMock.mock.calls[5]![1] as RequestInit).headers as Record<string, string>;
    expect(sttCallHeaders.Authorization).toBe('Bearer kmz_sess_abc123');
    expect(sttCallHeaders['X-Komz-Key-Id']).toBe('key_me_1');

    const rev = await revokeMyKey('kmz_sess_abc123', 'key_me_1', 'https://api.komz.bzh');
    expect(rev.deleted).toBe(true);

    await logoutSession('kmz_sess_abc123', 'https://api.komz.bzh');

    const users = await adminListUsers('adm_token_123', 'https://api.komz.bzh');
    expect(users.object).toBe('list');
  });

  it('posts JSON payload to /v1/translate and returns latency and usage', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          text: 'Bonjour à tous, voici les nouvelles du jour en Bretagne.',
          model: 'troer-mini-v2',
          source_lang: 'br',
          target_lang: 'fr',
          latency_ms: 340,
          usage: { input_chars: 47, output_chars: 56 },
        }),
        {
          status: 200,
          headers: {
            'Content-Type': 'application/json',
            'X-RateLimit-Remaining': '58',
          },
        }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const res = await translateText({
      sessionToken: 'kmz_sess_tok',
      keyId: 'key_42',
      text: "Demat deoc'h holl, setu keloù an deiz e Breizh.",
      sourceLang: 'br',
      targetLang: 'fr',
      model: 'troer-mini-v2',
      apiUrl: 'https://api.komz.bzh',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.komz.bzh/v1/translate');
    expect(init.method).toBe('POST');
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe('Bearer kmz_sess_tok');
    expect(headers['X-Komz-Key-Id']).toBe('key_42');
    expect(JSON.parse(String(init.body))).toEqual({
      text: "Demat deoc'h holl, setu keloù an deiz e Breizh.",
      source_lang: 'br',
      target_lang: 'fr',
      model: 'troer-mini-v2',
    });
    expect(res.text).toBe('Bonjour à tous, voici les nouvelles du jour en Bretagne.');
    expect(res.latency_ms).toBe(340);
    expect(res.usage.output_chars).toBe(56);
    expect(res.rateLimitRemaining).toBe(58);
  });
});
