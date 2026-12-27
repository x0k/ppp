import { describe, expect, it } from 'vitest';

import { LANGUAGES, Language } from '#lib/language.ts';

import {
	formatApproximateDownloadSize,
	RUNTIME_APPROXIMATE_DOWNLOAD,
	RUNTIME_DOWNLOAD_THRESHOLD
} from './runtime-download.ts';

describe('runtime download approximation', () => {
	it('provides a coarse estimate for every runtime', () => {
		expect(Object.keys(RUNTIME_APPROXIMATE_DOWNLOAD).sort()).toEqual([...LANGUAGES].sort());
		for (const size of Object.values(RUNTIME_APPROXIMATE_DOWNLOAD)) {
			expect(Number.isFinite(size)).toBe(true);
			expect(size).toBeGreaterThanOrEqual(0);
		}
	});

	it('only warns for runtimes whose estimate exceeds the threshold', () => {
		const warned = LANGUAGES.filter(
			(language) => RUNTIME_APPROXIMATE_DOWNLOAD[language] > RUNTIME_DOWNLOAD_THRESHOLD
		);
		expect(warned).not.toContain(Language.JavaScript);
		expect(warned).not.toContain(Language.Lua);
		expect(warned).toContain(Language.TypeScript);
		expect(warned).toContain(Language.Python);
	});

	it('formats approximate sizes in whole MiB', () => {
		expect(formatApproximateDownloadSize(15 * 1024 * 1024)).toBe('15 MiB');
		expect(formatApproximateDownloadSize(0)).toBe('1 MiB');
	});
});
