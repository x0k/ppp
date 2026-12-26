import { describe, expect, it, vi } from 'vitest';

import { CanceledError, createContext, withCancel, type Context } from '../context.js';
import type { Logger } from '../logger.js';
import { err, ok } from '../result.js';
import {
	MessageType,
	type Connection,
	type EventMessage,
	type IncomingMessage,
	type OutgoingMessage
} from './model.js';
import { startRemote } from './remote.js';

interface TestHandlers {
	[key: string]: (arg: any) => any;
	add(value: number): number;
	fail(value: number): number;
	ping(): void;
}

type WriteEvent = EventMessage<'write', Uint8Array>;
type Incoming = IncomingMessage<TestHandlers>;
type Outgoing = OutgoingMessage<TestHandlers, string> | WriteEvent;

function createRemote() {
	const [ctx, cancel] = withCancel(createContext());
	const log = {
		debug: vi.fn(),
		info: vi.fn(),
		warn: vi.fn(),
		error: vi.fn()
	} satisfies Logger;
	const eventHandlers = {
		write: vi.fn(),
		error: vi.fn()
	};
	let messageHandler: ((message: Outgoing) => void) | undefined;
	const sent: Incoming[] = [];
	const connection = {
		onMessage(_context: Context, handler: (message: Outgoing) => void) {
			messageHandler = handler;
		},
		send(message: Incoming) {
			sent.push(message);
		}
	} satisfies Connection<Outgoing, Incoming>;

	const remote = startRemote<TestHandlers, string, WriteEvent>(ctx, log, connection, eventHandlers);

	return {
		remote,
		cancel,
		log,
		eventHandlers,
		sent,
		handle(message: unknown) {
			return messageHandler?.(message as Outgoing);
		}
	};
}

describe('startRemote', () => {
	it('sends requests and resolves matching ok responses', async () => {
		const { remote, sent, handle } = createRemote();
		const promise = remote.add(2);
		expect(sent).toEqual([{ type: MessageType.Request, id: 0, request: 'add', payload: 2 }]);

		handle({ type: MessageType.Response, id: 0, result: ok(4) });
		await expect(promise).resolves.toBe(4);
	});

	it('rejects matching error responses', async () => {
		const { remote, sent, handle } = createRemote();
		const promise = remote.fail(5);
		expect(sent[0]).toEqual({
			type: MessageType.Request,
			id: 0,
			request: 'fail',
			payload: 5
		});

		handle({ type: MessageType.Response, id: 0, result: err('failed') });
		await expect(promise).rejects.toBe('failed');
	});

	it('increments request ids and sends undefined payload for zero-arg calls', async () => {
		const { remote, sent, handle } = createRemote();
		const first = remote.add(1);
		const second = remote.ping();
		expect(sent.map((message: any) => message.id)).toEqual([0, 1]);
		expect((sent[1] as any).payload).toBeUndefined();

		handle({ type: MessageType.Response, id: 0, result: ok(2) });
		handle({ type: MessageType.Response, id: 1, result: ok(undefined) });
		await expect(first).resolves.toBe(2);
		await expect(second).resolves.toBeUndefined();
	});

	it('logs responses for unknown requests', () => {
		const { handle, log } = createRemote();
		handle({ type: MessageType.Response, id: 42, result: ok(1) });
		expect(log.error).toHaveBeenCalledWith('Received response for unknown request 42');
	});

	it('dispatches events and logs unknown events', () => {
		const { handle, eventHandlers, log } = createRemote();
		const payload = new Uint8Array([1, 2, 3]);
		handle({ type: MessageType.Event, event: 'write', payload });
		expect(eventHandlers.write).toHaveBeenCalledWith(payload);

		handle({ type: MessageType.Event, event: 'unknown', payload: 'x' });
		expect(log.error).toHaveBeenCalledWith('Received unknown event unknown');
	});

	it('rejects unknown message types', () => {
		const { handle } = createRemote();
		expect(() => handle({ type: 'unknown' })).toThrow('Unknown message type');
	});

	it('rejects pending requests when canceled', async () => {
		const { remote, cancel, handle, log } = createRemote();
		const first = remote.add(1);
		const second = remote.fail(2);
		cancel();

		await expect(first).rejects.toBeInstanceOf(CanceledError);
		await expect(second).rejects.toBeInstanceOf(CanceledError);

		handle({ type: MessageType.Response, id: 0, result: ok(1) });
		expect(log.error).toHaveBeenCalledWith('Received response for unknown request 0');
	});
});
