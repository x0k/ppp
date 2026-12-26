import { describe, expect, it, vi } from 'vitest';

import { createContext, withCancel } from '../context.js';
import { WorkerConnection } from './worker-connection.js';

function createWorker() {
	const listeners: Array<{ type: string; listener: (event: unknown) => void }> = [];
	const addEventListener = vi.fn(
		(type: string, listener: (event: unknown) => void, options?: AddEventListenerOptions) => {
			listeners.push({ type, listener });
			options?.signal?.addEventListener('abort', () => {
				const index = listeners.findIndex((entry) => entry.listener === listener);
				if (index !== -1) {
					listeners.splice(index, 1);
				}
			});
		}
	);
	const postMessage = vi.fn();
	return {
		worker: { addEventListener, postMessage } as unknown as Worker,
		addEventListener,
		postMessage,
		emit(data: unknown) {
			for (const { type, listener } of [...listeners]) {
				if (type === 'message') {
					listener({ data });
				}
			}
		}
	};
}

describe('WorkerConnection', () => {
	it('forwards worker messages to registered handlers', () => {
		const fake = createWorker();
		const connection = new WorkerConnection<unknown, unknown>(fake.worker);
		const [ctx, cancel] = withCancel(createContext());
		connection.start(ctx);
		const handler = vi.fn();
		connection.onMessage(ctx, handler);

		fake.emit({ hello: 'world' });
		expect(handler).toHaveBeenCalledWith({ hello: 'world' });
		cancel();
	});

	it('sends messages through the worker', () => {
		const fake = createWorker();
		const connection = new WorkerConnection<unknown, unknown>(fake.worker);
		connection.send({ test: true });
		expect(fake.postMessage).toHaveBeenCalledWith({ test: true });
	});

	it('removes handlers when their context is canceled', () => {
		const fake = createWorker();
		const connection = new WorkerConnection<unknown, unknown>(fake.worker);
		const [ctx, cancel] = withCancel(createContext());
		connection.start(ctx);
		const first = vi.fn();
		const second = vi.fn();
		connection.onMessage(ctx, first);
		connection.onMessage(ctx, second);

		fake.emit('before');
		expect(first).toHaveBeenCalledWith('before');
		expect(second).toHaveBeenCalledWith('before');

		cancel();
		fake.emit('after');
		expect(first).toHaveBeenCalledTimes(1);
		expect(second).toHaveBeenCalledTimes(1);
	});
});
