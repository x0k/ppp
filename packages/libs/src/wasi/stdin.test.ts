import { describe, expect, it, vi } from 'vitest';

import { Stdin } from './stdin.js';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function createStdin(chunks: string[]) {
	const read = vi.fn(() => encoder.encode(chunks.shift() ?? ''));
	return { stdin: new Stdin(read), read };
}

describe('Stdin', () => {
	it('buffers parts of a chunk that exceed the requested size', () => {
		const { stdin, read } = createStdin(['abcdef', 'ghij']);

		expect(decoder.decode(stdin.fd_read(3).data)).toBe('abc');
		expect(decoder.decode(stdin.fd_read(3).data)).toBe('def');
		expect(read).toHaveBeenCalledTimes(1);
		expect(decoder.decode(stdin.fd_read(4).data)).toBe('ghij');
		expect(read).toHaveBeenCalledTimes(2);
	});

	it('concatenates buffered data with the next chunk', () => {
		const { stdin } = createStdin(['abcdef', 'gh', 'ijklmnop', 'qrstuv']);

		expect(decoder.decode(stdin.fd_read(4).data)).toBe('abcd');
		expect(decoder.decode(stdin.fd_read(5).data)).toBe('efgh');
		expect(decoder.decode(stdin.fd_read(5).data)).toBe('ijklm');
		expect(decoder.decode(stdin.fd_read(2).data)).toBe('no');
		expect(decoder.decode(stdin.fd_read(5).data)).toBe('pqrst');
		expect(decoder.decode(stdin.fd_read(5).data)).toBe('uv');
	});

	it('returns empty data when the reader is exhausted', () => {
		const { stdin } = createStdin([]);
		expect(stdin.fd_read(4).data).toEqual(new Uint8Array());
	});
});
