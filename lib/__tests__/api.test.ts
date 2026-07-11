import { ApiError, FallWatchClient, normalizeServerUrl } from '../api';

describe('normalizeServerUrl', () => {
  it('defaults bare hosts to http (the demo server speaks plain HTTP)', () => {
    expect(normalizeServerUrl('13.135.223.53:8000')).toBe('http://13.135.223.53:8000');
  });

  it('preserves an explicit scheme and strips trailing slashes', () => {
    expect(normalizeServerUrl('https://fallwatch.example.com/')).toBe(
      'https://fallwatch.example.com',
    );
    expect(normalizeServerUrl('  http://localhost:8000// ')).toBe('http://localhost:8000');
  });
});

describe('FallWatchClient', () => {
  const originalFetch = globalThis.fetch;
  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  function mockFetch(response: Partial<Response> & { jsonBody?: unknown }) {
    const mock = jest.fn().mockResolvedValue({
      ok: response.ok ?? true,
      status: response.status ?? 200,
      json: async () => response.jsonBody ?? {},
    });
    globalThis.fetch = mock as unknown as typeof fetch;
    return mock;
  }

  it('sends the API key header on requests', async () => {
    const mock = mockFetch({ jsonBody: { status: 'ok' } });
    const client = new FallWatchClient({ url: 'http://x', apiKey: 'secret' });
    await client.health();
    const [, init] = mock.mock.calls[0];
    expect(init.headers['X-API-Key']).toBe('secret');
  });

  it('serialises JSON bodies and sets the content type', async () => {
    const mock = mockFetch({ jsonBody: { id: 1 } });
    const client = new FallWatchClient({ url: 'http://x', apiKey: 'k' });
    await client.registerPushToken('ExponentPushToken[t]', 'Pixel');
    const [url, init] = mock.mock.calls[0];
    expect(url).toBe('http://x/api/v1/push-tokens');
    expect(init.headers['Content-Type']).toBe('application/json');
    expect(JSON.parse(init.body)).toEqual({
      token: 'ExponentPushToken[t]',
      device_name: 'Pixel',
    });
  });

  it('surfaces the API detail message on HTTP errors', async () => {
    mockFetch({ ok: false, status: 404, jsonBody: { detail: 'Event 9 not found' } });
    const client = new FallWatchClient({ url: 'http://x' });
    await expect(client.event(9)).rejects.toThrow(new ApiError('Event 9 not found', 404));
  });

  it('maps network failures to a friendly message', async () => {
    globalThis.fetch = jest
      .fn()
      .mockRejectedValue(new TypeError('Network request failed')) as unknown as typeof fetch;
    const client = new FallWatchClient({ url: 'http://x' });
    await expect(client.health()).rejects.toThrow(/Could not reach the server/);
  });
});
