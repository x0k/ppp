import { describe, expect, it } from 'vitest';
import { File, OpenDirectory } from '@bjorn3/browser_wasi_shim';

import { dir, lookup, lookupFile } from './fs.js';

describe('wasi fs helpers', () => {
	it('looks up inodes in an open directory', () => {
		const file = new File(new Uint8Array([1]));
		const open = new OpenDirectory(dir({ 'a.txt': file }));

		const found = lookup(open, 'a.txt');
		expect(found.ok).toBe(true);
		if (found.ok) {
			expect(found.value).toBe(file);
		}

		const missing = lookup(open, 'missing.txt');
		expect(missing.ok).toBe(false);
		if (!missing.ok) {
			expect(missing.error).toContain('failed to lookup "missing.txt"');
		}
	});

	it('looks up files and rejects directories', () => {
		const file = new File(new Uint8Array([1]));
		const open = new OpenDirectory(dir({ 'a.txt': file, folder: dir({}) }));

		const found = lookupFile(open, 'a.txt');
		expect(found.ok).toBe(true);
		if (found.ok) {
			expect(found.value).toBe(file);
		}

		const directoryResult = lookupFile(open, 'folder');
		expect(directoryResult.ok).toBe(false);
		if (!directoryResult.ok) {
			expect(directoryResult.error).toBe('folder is not a file');
		}

		const missing = lookupFile(open, 'missing.txt');
		expect(missing.ok).toBe(false);
		if (!missing.ok) {
			expect(missing.error).toContain('failed to lookup "missing.txt"');
		}
	});
});
