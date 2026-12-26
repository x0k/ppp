import { expectTypeOf, test } from 'vitest';

import type { Context } from '../context.js';
import type { Logger } from '../logger.js';
import type { Connection, EventMessage, IncomingMessage, OutgoingMessage } from './model.js';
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

declare const ctx: Context;
declare const log: Logger;
declare const connection: Connection<Outgoing, Incoming>;

const remote = startRemote<TestHandlers, string, WriteEvent>(ctx, log, connection, {
	write: () => {},
	error: () => {}
});

test('startRemote maps handlers to promise-returning methods', () => {
	expectTypeOf(remote.add).toEqualTypeOf<(arg: number) => Promise<number>>();
	expectTypeOf(remote.fail).toEqualTypeOf<(arg: number) => Promise<number>>();
	expectTypeOf(remote.ping).toEqualTypeOf<() => Promise<void>>();
});
