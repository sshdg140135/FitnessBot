import { describe, expect, it, vi } from 'vitest';
import { decodeHealth } from '../../features/system/api';
import { ApiClient, ApiError } from './client';

describe('ApiClient', () => {
  it('uses the same-origin API prefix, credentials and cancellation signal', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ status: 'ok', service: 'fitnessbot-api' }),
        ),
      );
    vi.stubGlobal('fetch', fetchMock);
    const controller = new AbortController();
    await expect(
      new ApiClient('/api/').get('/health', decodeHealth, controller.signal),
    ).resolves.toEqual({ status: 'ok', service: 'fitnessbot-api' });
    expect(fetchMock).toHaveBeenCalledWith('/api/health', {
      method: 'GET',
      headers: { Accept: 'application/json' },
      credentials: 'same-origin',
      signal: controller.signal,
    });
  });
  it('keeps HTTP status/request ID without exposing the response body', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue(
        new Response('private-error-body', {
          status: 503,
          headers: { 'x-request-id': 'test-request' },
        }),
      ),
    );
    const error = await new ApiClient()
      .get('/health', decodeHealth)
      .catch((value: unknown) => value);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({ status: 503, requestId: 'test-request' });
    expect(String(error)).not.toContain('private-error-body');
  });
  it.each(['not-json', JSON.stringify({ status: 'ok' })])(
    'rejects malformed health results: %s',
    async (body) => {
      vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(body)));
      await expect(
        new ApiClient().get('/health', decodeHealth),
      ).rejects.toThrow('接口返回格式不正确');
    },
  );
  it('preserves network cancellation', async () => {
    const error = new DOMException('cancelled', 'AbortError');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(error));
    await expect(new ApiClient().get('/health', decodeHealth)).rejects.toBe(
      error,
    );
  });
  it('rejects cross-origin configuration', () => {
    expect(() => new ApiClient('https://other.example.test')).toThrow();
    expect(() => new ApiClient('//other.example.test')).toThrow();
    expect(() => new ApiClient('/\\other.example.test')).toThrow();
  });

  it('rejects malformed endpoint paths before sending requests', async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(
      new ApiClient().get('/\\other.example.test', decodeHealth),
    ).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
