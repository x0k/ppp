import type { Terminal } from '@xterm/xterm';
import { describe, expect, it } from 'vitest';

import { createLineInputMode, createRawInputMode } from './terminal.ts';

function createFakeTerminal() {
	const writes: string[] = [];
	return {
		terminal: {
			write(data: string) {
				writes.push(data);
			}
		} as unknown as Terminal,
		writes
	};
}

function readableStream(chunks: string[]) {
	return new ReadableStream<string>({
		start(controller) {
			for (const chunk of chunks) {
				controller.enqueue(chunk);
			}
			controller.close();
		}
	});
}

async function readChunks(stream: ReadableStream<Uint8Array>) {
	const reader = stream.getReader();
	const chunks: Uint8Array[] = [];
	while (true) {
		const { done, value } = await reader.read();
		if (done) return chunks;
		chunks.push(value);
	}
}

const decoder = new TextDecoder();

function decodeChunks(chunks: Uint8Array[]) {
	return chunks.map((chunk) => (chunk.length === 0 ? null : decoder.decode(chunk)));
}

describe('terminal input modes', () => {
	it('forwards raw input and turns Ctrl-D into EOF', async () => {
		const { terminal, writes } = createFakeTerminal();
		const output = readableStream(['a', '\x04', 'bc']).pipeThrough(createRawInputMode(terminal));
		const chunks = await readChunks(output);

		expect(decodeChunks(chunks)).toEqual(['a', null, 'bc']);
		expect(writes).toEqual(['a', '<EOF>', 'bc']);
	});

	it('buffers line input, handles backspace, and emits a final line on close', async () => {
		const { terminal, writes } = createFakeTerminal();
		const output = readableStream(['h', 'i', '\x7f', '!', '\r', 'x', '\r', '\r', 'y']).pipeThrough(
			createLineInputMode(terminal)
		);
		const chunks = await readChunks(output);

		expect(decodeChunks(chunks)).toEqual(['h!\n', null, 'x\n', null, null, 'y\n']);
		expect(writes).toEqual(['h', 'i', '\x08 \x08', '!', '\r\n', 'x', '\r\n', '\r\n', 'y']);
	});

	it('ignores backspace on an empty line', async () => {
		const { terminal, writes } = createFakeTerminal();
		const output = readableStream(['\x7f', 'a', '\r']).pipeThrough(createLineInputMode(terminal));
		const chunks = await readChunks(output);

		expect(decodeChunks(chunks)).toEqual(['a\n', null]);
		expect(writes).toEqual(['a', '\r\n']);
	});
});
