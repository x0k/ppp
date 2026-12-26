import { afterEach, describe, expect, it, vi } from 'vitest';

import { cache, createCachedFetch } from './fetch.js';

function createResponse(options: { ok?: boolean; type?: ResponseType; body?: string } = {}) {
	const body = options.body ?? 'body';
	return {
		ok: options.ok ?? true,
		type: options.type ?? 'basic',
		body,
		clone: vi.fn(function (this: { body: string; ok: boolean; type: string }) {
			return { ...this, clone: vi.fn(), text: async () => body };
		})
	} as unknown as Response;
}

describe('createCachedFetch', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('returns a cached response on a cache hit', async () => {
		const cached = createResponse({ body: 'cached' });
		const clone = createResponse({ body: 'cached clone' });
		cached.clone = vi.fn(() => clone);
		const cache = {
			match: vi.fn().mockResolvedValue(cached),
			put: vi.fn()
		} as unknown as Cache;
		const fetchMock = vi.fn();
		vi.stubGlobal('fetch', fetchMock);

		const fetchCached = createCachedFetch(cache);
		const response = await fetchCached('https://example.com/data', { method: 'GET' });

		expect(response).toBe(clone);
		expect(cached.clone).toHaveBeenCalledTimes(1);
		expect(fetchMock).not.toHaveBeenCalled();
		expect(cache.put).not.toHaveBeenCalled();
		expect((cache.match as unknown as ReturnType<typeof vi.fn>).mock.calls[0]![0]).toBeInstanceOf(
			Request
		);
	});

	it('fetches and caches a successful basic response on a cache miss', async () => {
		const cache = {
			match: vi.fn().mockResolvedValue(undefined),
			put: vi.fn().mockResolvedValue(undefined)
		} as unknown as Cache;
		const response = createResponse({ body: 'network' });
		const cloned = createResponse({ body: 'network clone' });
		response.clone = vi.fn(() => cloned);
		const fetchMock = vi.fn().mockResolvedValue(response);
		vi.stubGlobal('fetch', fetchMock);

		const fetchCached = createCachedFetch(cache);
		const result = await fetchCached('https://example.com/data', {
			method: 'POST',
			headers: { 'x-test': '1' }
		});

		expect(result).toBe(response);
		expect(fetchMock).toHaveBeenCalledTimes(1);
		const request = fetchMock.mock.calls[0]![0] as Request;
		expect(request).toBeInstanceOf(Request);
		expect(request.url).toBe('https://example.com/data');
		expect(request.method).toBe('POST');
		expect(request.headers.get('x-test')).toBe('1');
		expect(response.clone).toHaveBeenCalledTimes(1);
		expect(cache.put).toHaveBeenCalledTimes(1);
		expect((cache.put as unknown as ReturnType<typeof vi.fn>).mock.calls[0]).toEqual([
			request,
			cloned
		]);
	});

	it('does not cache unsuccessful responses', async () => {
		const cache = {
			match: vi.fn().mockResolvedValue(undefined),
			put: vi.fn()
		} as unknown as Cache;
		const response = createResponse({ ok: false });
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));

		const result = await createCachedFetch(cache)('https://example.com/fail');
		expect(result).toBe(response);
		expect(cache.put).not.toHaveBeenCalled();
	});

	it('does not cache responses that are not basic', async () => {
		const cache = {
			match: vi.fn().mockResolvedValue(undefined),
			put: vi.fn()
		} as unknown as Cache;
		const response = createResponse({ type: 'cors' });
		vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));

		const result = await createCachedFetch(cache)('https://example.com/cors');
		expect(result).toBe(response);
		expect(cache.put).not.toHaveBeenCalled();
	});
});

describe('cache', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('deletes stale cache versions for the same prefix', async () => {
		const opened = { name: 'app-v3' } as unknown as Cache;
		const cachesMock = {
			keys: vi.fn().mockResolvedValue(['app-v1', 'app-v2', 'app-v3', 'other-v1']),
			delete: vi.fn().mockResolvedValue(true),
			open: vi.fn().mockResolvedValue(opened)
		};
		vi.stubGlobal('caches', cachesMock as unknown as CacheStorage);

		const result = await cache('app-', 'v3');

		expect(result).toBe(opened);
		expect(cachesMock.delete.mock.calls).toEqual([['app-v1'], ['app-v2']]);
		expect(cachesMock.open).toHaveBeenCalledWith('app-v3');
	});
});
