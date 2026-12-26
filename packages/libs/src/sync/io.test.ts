import { describe, expect, it } from 'vitest';

import { createStreamsClient, readFromQueue, writeToQueue } from './io.js';
import { SharedQueue } from './shared-queue.js';
import { COLOR_ENCODED } from '../logger.js';

const decoder = new TextDecoder();

describe('sync io', () => {
	it('reads chunks from a shared queue as a ReadableStream', async () => {
		const buffer = new SharedArrayBuffer(128);
		const writer = new SharedQueue(buffer);
		writer.pushString('streamed data');
		writer.commit();

		const stream = readFromQueue(new SharedQueue(buffer));
		const reader = stream.getReader();
		const { value, done } = await reader.read();
		expect(done).toBe(false);
		expect(decoder.decode(value)).toBe('streamed data');
		await reader.cancel();
	});

	it('creates a streams client with input and colorized error output', () => {
		const buffer = new SharedArrayBuffer(128);
		const writerQueue = new SharedQueue(buffer);
		writerQueue.pushString('input');
		writerQueue.commit();

		const chunks: Uint8Array[] = [];
		const client = createStreamsClient(new SharedQueue(buffer), {
			write(data) {
				chunks.push(data);
			}
		});

		client.out.write(new Uint8Array([1, 2]));
		client.err.write(new Uint8Array([3, 4]));
		expect(client.in.read()).toEqual(new TextEncoder().encode('input'));
		expect(chunks[0]).toEqual(new Uint8Array([1, 2]));
		expect(chunks[1]).toEqual(COLOR_ENCODED.ERROR);
		expect(chunks[2]).toEqual(new Uint8Array([3, 4]));
		expect(chunks[3]).toEqual(COLOR_ENCODED.RESET);
	});

	it('writes ReadableStream chunks to a shared queue', async () => {
		const buffer = new SharedArrayBuffer(128);
		const input = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.enqueue(new TextEncoder().encode('piped'));
				controller.close();
			}
		});

		const disposable = writeToQueue(input, new SharedQueue(buffer));
		await new Promise((resolve) => setTimeout(resolve, 5));

		const reader = new SharedQueue(buffer);
		const item = reader.blockingRead().next().value;
		expect(decoder.decode(item.bytes)).toBe('piped');
		disposable[Symbol.dispose]();
	});
});
