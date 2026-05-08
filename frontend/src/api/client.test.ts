import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

const mockFetch = vi.fn();
vi.stubGlobal('fetch', mockFetch);

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

beforeEach(() => {
  mockFetch.mockReset();
  localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('apiFetch (via sandboxApi.list)', () => {
  it('attaches auth token from localStorage', async () => {
    localStorage.setItem('openshell_auth_token', 'test-token-123');
    mockFetch.mockResolvedValueOnce(jsonResponse([]));

    const { sandboxApi } = await import('./client');
    await sandboxApi.list();

    const [, opts] = mockFetch.mock.calls[0];
    expect(opts.headers['Authorization']).toBe('Bearer test-token-123');
  });

  it('omits Authorization header when no token', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse([]));

    const { sandboxApi } = await import('./client');
    await sandboxApi.list();

    const [, opts] = mockFetch.mock.calls[0];
    expect(opts.headers['Authorization']).toBeUndefined();
  });

  it('returns undefined for 204 responses', async () => {
    mockFetch.mockResolvedValueOnce(
      new Response(null, { status: 204 }),
    );

    const { sandboxApi } = await import('./client');
    const result = await sandboxApi.delete('test');
    expect(result).toBeUndefined();
  });

  it('throws ApiClientError for non-OK responses', async () => {
    mockFetch.mockResolvedValueOnce(
      jsonResponse({ status: 404, message: 'Not found' }, 404),
    );

    const { sandboxApi } = await import('./client');
    await expect(sandboxApi.list()).rejects.toThrow('Not found');
  });

  it('handles non-JSON error responses gracefully', async () => {
    mockFetch.mockResolvedValueOnce(
      new Response('Internal Server Error', {
        status: 500,
        statusText: 'Internal Server Error',
      }),
    );

    const { sandboxApi } = await import('./client');
    await expect(sandboxApi.list()).rejects.toThrow('Internal Server Error');
  });
});

describe('HTTP method helpers', () => {
  it('sandboxApi.list uses GET', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse([]));
    const { sandboxApi } = await import('./client');
    await sandboxApi.list();
    expect(mockFetch.mock.calls[0][1].method).toBe('GET');
  });

  it('sandboxApi.create uses POST with body', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ metadata: { name: 'test' } }));
    const { sandboxApi } = await import('./client');
    await sandboxApi.create({ from: 'base' });
    const [, opts] = mockFetch.mock.calls[0];
    expect(opts.method).toBe('POST');
    expect(JSON.parse(opts.body)).toEqual({ from: 'base' });
  });

  it('sandboxApi.delete uses DELETE', async () => {
    mockFetch.mockResolvedValueOnce(new Response(null, { status: 204 }));
    const { sandboxApi } = await import('./client');
    await sandboxApi.delete('test');
    expect(mockFetch.mock.calls[0][1].method).toBe('DELETE');
  });
});

describe('API endpoint paths', () => {
  it('sandboxApi.list calls /api/sandboxes', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse([]));
    const { sandboxApi } = await import('./client');
    await sandboxApi.list();
    expect(mockFetch.mock.calls[0][0]).toBe('/api/sandboxes');
  });

  it('providerApi.list calls /api/providers', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse([]));
    const { providerApi } = await import('./client');
    await providerApi.list();
    expect(mockFetch.mock.calls[0][0]).toBe('/api/providers');
  });

  it('gatewayApi.list calls /api/gateways', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse([]));
    const { gatewayApi } = await import('./client');
    await gatewayApi.list();
    expect(mockFetch.mock.calls[0][0]).toBe('/api/gateways');
  });

  it('gatewayApi.status calls /api/status', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ status: 'HEALTHY', version: '1.0' }));
    const { gatewayApi } = await import('./client');
    await gatewayApi.status();
    expect(mockFetch.mock.calls[0][0]).toBe('/api/status');
  });

  it('gatewayApi.doctor calls /api/gateways/doctor', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({ status: 'HEALTHY' }));
    const { gatewayApi } = await import('./client');
    await gatewayApi.doctor();
    expect(mockFetch.mock.calls[0][0]).toBe('/api/gateways/doctor');
  });

  it('inferenceApi.get calls /api/inference', async () => {
    mockFetch.mockResolvedValueOnce(jsonResponse({}));
    const { inferenceApi } = await import('./client');
    await inferenceApi.get();
    expect(mockFetch.mock.calls[0][0]).toBe('/api/inference');
  });
});
