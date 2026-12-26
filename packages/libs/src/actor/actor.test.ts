import { describe, expect, it, vi } from 'vitest';

import { createContext, type Context } from '../context.js';
import { Actor } from './actor.js';
import {
	MessageType,
	type Connection,
	type IncomingMessage,
	type OutgoingMessage
} from './model.js';

interface TestHandlers {
	[key: string]: (arg: any) => any;
	add(value: number): number;
	asyncAdd(value: number): Promise<number>;
	fail(value: number): Promise<number>;
	notify(payload: string): void;
}

type Incoming = IncomingMessage<TestHandlers>;
type Outgoing = OutgoingMessage<TestHandlers, string>;

function createActor() {
	const handlers = {
		add: vi.fn((value: number) => value * 2),
		asyncAdd: vi.fn(async (value: number) => value + 1),
		fail: vi.fn(async () => {
			throw new Error('request failed');
		}),
		notify: vi.fn((payload: string) => {
			if (payload === 'bad') {
				throw new Error('event failed');
			}
		})
	} satisfies TestHandlers;

	let messageHandler: ((message: Incoming) => unknown) | undefined;
	const send = vi.fn();
	const connection = {
		onMessage(_ctx: Context, handler: (message: Incoming) => void) {
			messageHandler = handler;
		},
		send(message: Outgoing) {
			send(message);
		}
	} satisfies Connection<Incoming, Outgoing>;

	const actor = new Actor<TestHandlers, string>(
		connection,
		handlers,
		(error) => `handled:${error instanceof Error ? error.message : String(error)}`
	);
	const ctx = createContext();
	actor.start(ctx);

	return {
		handlers,
		send,
		async handle(message: unknown) {
			return await messageHandler?.(message as Incoming);
		}
	};
}

describe('Actor', () => {
	it('handles synchronous requests and sends an ok response', async () => {
		const { handle, handlers, send } = createActor();
		await handle({ type: MessageType.Request, id: 1, request: 'add', payload: 3 });
		expect(handlers.add).toHaveBeenCalledWith(3);
		expect(send).toHaveBeenCalledWith({
			type: MessageType.Response,
			id: 1,
			result: { ok: true, value: 6 }
		});
	});

	it('handles asynchronous requests', async () => {
		const { handle, handlers, send } = createActor();
		await handle({ type: MessageType.Request, id: 2, request: 'asyncAdd', payload: 4 });
		expect(handlers.asyncAdd).toHaveBeenCalledWith(4);
		expect(send).toHaveBeenCalledWith({
			type: MessageType.Response,
			id: 2,
			result: { ok: true, value: 5 }
		});
	});

	it('returns handled errors for failed requests', async () => {
		const { handle, send } = createActor();
		await handle({ type: MessageType.Request, id: 3, request: 'fail', payload: 1 });
		expect(send).toHaveBeenCalledWith({
			type: MessageType.Response,
			id: 3,
			result: { ok: false, error: 'handled:request failed' }
		});
	});

	it('handles events without sending a response', async () => {
		const { handle, handlers, send } = createActor();
		await handle({ type: MessageType.Event, event: 'notify', payload: 'hello' });
		expect(handlers.notify).toHaveBeenCalledWith('hello');
		expect(send).not.toHaveBeenCalled();
	});

	it('sends error events when event handlers throw', async () => {
		const { handle, send } = createActor();
		await handle({ type: MessageType.Event, event: 'notify', payload: 'bad' });
		expect(send).toHaveBeenCalledWith({
			type: MessageType.Event,
			event: 'error',
			payload: 'handled:event failed'
		});
	});

	it('rejects unknown message types', async () => {
		const { handle } = createActor();
		await expect(handle({ type: 'unknown' })).rejects.toThrow('Unknown message type');
	});
});
