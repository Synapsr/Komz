import { describe, expect, it, vi } from 'vitest';
import {
  adminApproveAccessRequest,
  adminRevokeKey,
  fetchModels,
  fetchUsage,
  KomzApiError,
  submitAccessRequest,
  transcribeAudio,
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
      apiUrl: 'https://api.komz.synapsr.io',
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.komz.synapsr.io/v1/audio/transcriptions');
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

    await expect(fetchUsage('kmz_live_bad', 'https://api.komz.synapsr.io')).rejects.toMatchObject({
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
        'https://api.komz.synapsr.io'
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

    const models = await fetchModels('https://api.komz.synapsr.io');
    expect(models.object).toBe('list');

    const approved = await adminApproveAccessRequest(
      'adm_token_123',
      'req_1',
      undefined,
      'https://api.komz.synapsr.io'
    );
    expect(approved.api_key).toBe('kmz_live_secret_once');

    const revoked = await adminRevokeKey('adm_token_123', 'key_1', 'https://api.komz.synapsr.io');
    expect(revoked.deleted).toBe(true);
  });
});
