import {
	Actor,
	MessageType,
	startRemote,
	WorkerConnection,
	type Connection,
	type EventMessage,
	type IncomingMessage,
	type OutgoingMessage
} from '#libs/actor/index';
import { SharedQueue, createStreamsClient, writeToQueue } from '#libs/sync/index';
import {
	CanceledError,
	createContext,
	createRecoverableContext,
	withCancel,
	type Context
} from '#libs/context';
import { stringifyError } from '#libs/error';
import { createLogger } from '#libs/logger';
import type { ReadableStreamOfBytes, Writer } from '#libs/io';
import * as v from 'valibot';

import type { Compiler, File, Program, RuntimeHost } from './compiler.js';

interface InitializePayload {
	buffer: SharedArrayBuffer | ArrayBuffer;
	options: string;
}

interface Handlers {
	[key: string]: any;
	initialize(payload: InitializePayload): Promise<void>;
	destroy(): void;

	compile(files: File[]): Promise<void>;
	stopCompile(): void;

	run(): Promise<void>;
	stopRun(): void;
}

type Incoming = IncomingMessage<Handlers>;

interface WriteEventMessage extends EventMessage<'write', Uint8Array> {}

type CompilerActorEvent = WriteEventMessage;

type Outgoing = OutgoingMessage<Handlers, string> | CompilerActorEvent;

class CompilerActor<const TSchema extends OptionsSchema>
	extends Actor<Handlers, string>
	implements Disposable
{
	protected compiler: Compiler<Program> | null = null;
	protected compilerCtx = createRecoverableContext(() => {
		this.compiler = null;
		return withCancel(createContext());
	});
	protected program: Program | null = null;
	protected programCtx = createRecoverableContext(() => {
		this.program = null;
		return withCancel(this.compilerCtx.ref);
	});
	protected runCtx = createRecoverableContext(() => withCancel(this.programCtx.ref));

	constructor(
		connection: Connection<Incoming, Outgoing>,
		optionsSchema: TSchema,
		compilerFactory: CompilerFactory<v.InferOutput<TSchema>>
	) {
		const handlers: Handlers = {
			initialize: async ({ buffer, options }) => {
				const parsedOptions = v.parse(optionsSchema, JSON.parse(options));
				this.compiler = await compilerFactory(
					this.compilerCtx.ref,
					createStreamsClient(new SharedQueue(buffer), {
						write(data) {
							connection.send({
								type: MessageType.Event,
								event: 'write',
								payload: data
							});
						}
					}),
					parsedOptions
				);
			},
			destroy: () => {
				this.compilerCtx.cancel();
			},
			compile: async (files) => {
				if (this.compiler === null) {
					throw new Error('Compiler not initialized');
				}
				this.program = await this.compiler.compile(this.programCtx.ref, files);
			},
			stopCompile: () => {
				this.programCtx.cancel();
			},
			run: async () => {
				if (this.program === null) {
					const err = new Error('Program not compiled');
					connection.send({
						type: MessageType.Event,
						event: 'error',
						payload: err.message
					});
					throw err;
				}
				try {
					await this.program.run(this.runCtx.ref);
				} finally {
					this.runCtx.cancel();
				}
			},
			stopRun: () => {
				this.runCtx.cancel();
			}
		};
		super(connection, handlers, stringifyError);
	}

	[Symbol.dispose](): void {
		this.compiler = null;
		this.compilerCtx[Symbol.dispose]();
		this.program = null;
		this.programCtx[Symbol.dispose]();
		this.runCtx[Symbol.dispose]();
	}
}

export type CompilerFactory<O> = (
	ctx: Context,
	host: RuntimeHost,
	options: O
) => Promise<Compiler<Program>>;

export type OptionsSchema = v.BaseSchema<unknown, unknown, v.BaseIssue<unknown>>;

export function startCompilerActor<const TSchema extends OptionsSchema>(
	ctx: Context,
	optionsSchema: TSchema,
	compilerFactory: CompilerFactory<v.InferOutput<TSchema>>
) {
	const connection = new WorkerConnection<Incoming, Outgoing>(self as unknown as Worker);
	connection.start(ctx);
	const actor = new CompilerActor(connection, optionsSchema, compilerFactory);
	ctx.onCancel(() => {
		actor[Symbol.dispose]();
	});
	actor.start(ctx);
}

interface WorkerConstructor {
	new (): Worker;
}

export interface RemoteCompilerFactoryOptions {
	input: ReadableStreamOfBytes;
	output: Writer;
}

export type RemoteCompilerFactory = (
	ctx: Context,
	host: RemoteCompilerFactoryOptions,
	options: string
) => Promise<Compiler<Program>>;

export function makeRemoteCompilerFactory(Worker: WorkerConstructor): RemoteCompilerFactory {
	return async (
		ctx: Context,
		{ input, output }: RemoteCompilerFactoryOptions,
		options: string
	): Promise<Compiler<Program>> => {
		const worker = new Worker();
		ctx.onCancel(() => {
			worker.terminate();
		});
		const connection = new WorkerConnection<Outgoing, Incoming>(worker);
		connection.start(ctx);
		const log = createLogger(output);
		const Buffer = window.SharedArrayBuffer ? SharedArrayBuffer : ArrayBuffer;
		const buffer = new Buffer(1024 * 1024);
		const sharedWriter = writeToQueue(input, new SharedQueue(buffer));
		ctx.onCancel(() => {
			sharedWriter[Symbol.dispose]();
		});
		const remote = startRemote<Handlers, string, CompilerActorEvent>(ctx, log, connection, {
			write(data) {
				output.write(data);
			},
			error(err) {
				log.error(err instanceof CanceledError ? err.message : err);
			}
		});
		using _ = ctx.onCancel(() => remote.destroy());
		await remote.initialize({ buffer, options });
		return {
			async compile(ctx, files) {
				using _ = ctx.onCancel(() => remote.stopCompile());
				await remote.compile(files);
				return {
					async run(ctx) {
						using _ = ctx.onCancel(() => remote.stopRun());
						await remote.run();
					}
				};
			}
		};
	};
}
