import { describe, expect, it } from 'vitest';

import { Language } from '#lib/language.ts';

import { RUNTIME_APPROXIMATE_DOWNLOAD } from './runtime-download.ts';
import { createRuntimeLoadingState } from './runtime-loading.svelte.ts';

function createMemoryStorage(): Storage {
	const data = new Map<string, string>();
	return {
		get length() {
			return data.size;
		},
		clear() {
			data.clear();
		},
		getItem(key) {
			return data.get(key) ?? null;
		},
		key(index) {
			return [...data.keys()][index] ?? null;
		},
		removeItem(key) {
			data.delete(key);
		},
		setItem(key, value) {
			data.set(key, value);
		}
	};
}

describe('runtime loading state', () => {
	it('cancels a pending confirmation and asks again next time', async () => {
		const storage = createMemoryStorage();
		const state = createRuntimeLoadingState(storage);

		const pending = state.withLoading(Language.Python, async () => 'ok');
		expect(state.confirmation).toEqual({
			language: Language.Python,
			approximateBytes: RUNTIME_APPROXIMATE_DOWNLOAD[Language.Python]
		});

		state.cancel();
		await expect(pending).resolves.toBeUndefined();
		expect(state.confirmation).toBeNull();
		expect(storage.getItem('runtime-download-approved:python')).toBeNull();
	});

	it('approves a download and remembers approval', async () => {
		const storage = createMemoryStorage();
		const state = createRuntimeLoadingState(storage);
		let resolveLoad!: (value: string) => void;

		const pending = state.withLoading(
			Language.Python,
			() =>
				new Promise<string>((resolve) => {
					resolveLoad = resolve;
				})
		);
		expect(state.confirmation).not.toBeNull();
		state.approve();
		await Promise.resolve();

		expect(state.confirmation).toBeNull();
		expect(storage.getItem('runtime-download-approved:python')).toBe('true');

		resolveLoad('loaded');
		await expect(pending).resolves.toBe('loaded');

		const next = state.withLoading(Language.Python, async () => 'reused');
		expect(state.confirmation).toBeNull();
		await expect(next).resolves.toBe('reused');
	});

	it('skips confirmation for small runtimes and discards stale results after reset', async () => {
		const state = createRuntimeLoadingState(createMemoryStorage());
		let resolveLoad!: (value: string) => void;
		const pending = state.withLoading(
			Language.JavaScript,
			() =>
				new Promise<string>((resolve) => {
					resolveLoad = resolve;
				})
		);

		expect(state.confirmation).toBeNull();
		await Promise.resolve();

		state.reset();
		resolveLoad('stale');
		await expect(pending).resolves.toBeUndefined();
	});
});
