import { afterEach, describe, expect, it, vi } from 'vitest';
import * as v from 'valibot';

import { MessageType } from '../actor/model.js';
import { createContext, withCancel, type Context } from '../context.js';
import type { Streams } from '../io.js';
import type { Compiler, File, Program } from './compiler.js';
import { makeRemoteCompilerFactory, startCompilerActor } from './actor.js';

function createFakeSelf() {
	const listeners: Array<(event: { data: unknown }) => void> = [];
	const messages: any[] = [];
	const addEventListener = vi.fn(
		(type: string, listener: (event: { data: unknown }) => void, options?: any) => {
			if (type !== 'message') return;
			listeners.push(listener);
			options?.signal?.addEventListener('abort', () => {
				const index = listeners.indexOf(listener);
				if (index !== -1) listeners.splice(index, 1);
			});
		}
	);
	const postMessage = vi.fn((message: unknown) => {
		messages.push(message);
	});
	return {
		worker: { addEventListener, postMessage } as unknown as Worker,
		messages,
		emit(message: unknown) {
			for (const listener of [...listeners]) {
				listener({ data: message });
			}
		}
	};
}

async function waitForResponse(messages: any[], id: number) {
	for (let attempt = 0; attempt < 100; attempt++) {
		const response = messages.find(
			(message) => message.type === MessageType.Response && message.id === id
		);
		if (response) return response;
		await new Promise((resolve) => setTimeout(resolve, 0));
	}
	throw new Error(`Response ${id} was not received`);
}

async function sendRequest(
	fake: ReturnType<typeof createFakeSelf>,
	id: number,
	request: string,
	payload?: unknown
) {
	fake.emit({ type: MessageType.Request, id, request, payload });
	return await waitForResponse(fake.messages, id);
}

function createFakeWorkerClass(
	responder: (message: any) => any = () => ({ ok: true, value: undefined })
) {
	const instances: any[] = [];

	class FakeWorker {
		listeners = new Set<(event: { data: unknown }) => void>();
		sent: any[] = [];
		terminate = vi.fn();
		addEventListener = vi.fn(
			(type: string, listener: (event: { data: unknown }) => void, options?: any) => {
				if (type !== 'message') return;
				this.listeners.add(listener);
				options?.signal?.addEventListener('abort', () => {
					this.listeners.delete(listener);
				});
			}
		);
		postMessage = vi.fn((message: any) => {
			this.sent.push(message);
			queueMicrotask(() => {
				if (message.type !== MessageType.Request) return;
				this.emit({
					type: MessageType.Response,
					id: message.id,
					result: responder(message)
				});
			});
		});

		constructor() {
			instances.push(this);
		}

		emit(message: unknown) {
			for (const listener of [...this.listeners]) {
				listener({ data: message });
			}
		}
	}

	return {
		Worker: FakeWorker as unknown as new () => Worker,
		instances
	};
}

describe('startCompilerActor', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('initializes, compiles, runs, stops and destroys the compiler', async () => {
		const fake = createFakeSelf();
		vi.stubGlobal('self', fake.worker);
		const [ctx, cancel] = withCancel(createContext());
		let factoryCtx: Context | undefined;
		let compileCtx: Context | undefined;
		let runCtx: Context | undefined;
		const streams: Streams[] = [];
		const programRun = vi.fn(async (context: Context) => {
			runCtx = context;
			expect(context.signal.aborted).toBe(false);
		});
		const compile = vi.fn(async (context: Context, _files: File[]) => {
			compileCtx = context;
			return { run: programRun } satisfies Program;
		});
		const compiler: Compiler<Program> = { compile };
		const optionsSchema = v.strictObject({
			flag: v.boolean(),
			retries: v.optional(v.number(), 3)
		});
		const options = JSON.stringify({ flag: true });
		const factory = vi.fn(
			async (
				context: Context,
				clientStreams: Streams,
				received: { flag: boolean; retries: number }
			) => {
				factoryCtx = context;
				streams.push(clientStreams);
				expect(received).toEqual({ flag: true, retries: 3 });
				return compiler;
			}
		);

		startCompilerActor(ctx, optionsSchema, factory);

		const earlyCompile = await sendRequest(fake, 0, 'compile', []);
		expect(earlyCompile.result).toEqual({ ok: false, error: 'Compiler not initialized' });

		const earlyRun = await sendRequest(fake, 1, 'run', undefined);
		expect(earlyRun.result).toEqual({ ok: false, error: 'Program not compiled' });
		expect(fake.messages).toContainEqual({
			type: MessageType.Event,
			event: 'error',
			payload: 'Program not compiled'
		});

		const initialized = await sendRequest(fake, 2, 'initialize', {
			buffer: new ArrayBuffer(1024),
			options
		});
		expect(initialized.result).toEqual({ ok: true, value: undefined });
		expect(factory).toHaveBeenCalledTimes(1);
		expect(factoryCtx?.signal.aborted).toBe(false);
		expect(streams).toHaveLength(1);

		const outputData = new Uint8Array([7, 8, 9]);
		streams[0]!.out.write(outputData);
		expect(fake.messages).toContainEqual({
			type: MessageType.Event,
			event: 'write',
			payload: outputData
		});

		const files: File[] = [{ filename: 'main.ts', content: 'export default 1;' }];
		const compiled = await sendRequest(fake, 3, 'compile', files);
		expect(compiled.result).toEqual({ ok: true, value: undefined });
		expect(compile).toHaveBeenCalledWith(expect.anything(), files);
		expect(compileCtx).toBeDefined();
		expect(compileCtx?.signal.aborted).toBe(false);

		const ran = await sendRequest(fake, 4, 'run', undefined);
		expect(ran.result).toEqual({ ok: true, value: undefined });
		expect(programRun).toHaveBeenCalledTimes(1);
		expect(runCtx).toBeDefined();
		expect(runCtx?.signal.aborted).toBe(true);

		const stopped = await sendRequest(fake, 5, 'stopCompile', undefined);
		expect(stopped.result).toEqual({ ok: true, value: undefined });
		expect(compileCtx?.signal.aborted).toBe(true);

		const destroyed = await sendRequest(fake, 6, 'destroy', undefined);
		expect(destroyed.result).toEqual({ ok: true, value: undefined });
		expect(factoryCtx?.signal.aborted).toBe(true);

		cancel();
	});

	it('returns handled errors when running the program fails', async () => {
		const fake = createFakeSelf();
		vi.stubGlobal('self', fake.worker);
		const [ctx] = withCancel(createContext());
		const factory = vi.fn(async () => ({
			compile: async () => ({
				run: async () => {
					throw new Error('runtime failure');
				}
			})
		}));

		startCompilerActor(ctx, v.strictObject({}), factory);
		await sendRequest(fake, 0, 'initialize', {
			buffer: new ArrayBuffer(128),
			options: '{}'
		});
		await sendRequest(fake, 1, 'compile', []);
		const result = await sendRequest(fake, 2, 'run', undefined);
		expect(result.result).toEqual({ ok: false, error: 'runtime failure' });
	});

	it('rejects malformed JSON and invalid options', async () => {
		const fake = createFakeSelf();
		vi.stubGlobal('self', fake.worker);
		const [ctx] = withCancel(createContext());
		const optionsSchema = v.strictObject({ flag: v.boolean() });
		const factory = vi.fn(async () => ({
			compile: async () => ({ run: async () => {} })
		}));

		startCompilerActor(ctx, optionsSchema, factory);

		const malformed = await sendRequest(fake, 0, 'initialize', {
			buffer: new ArrayBuffer(128),
			options: '{'
		});
		expect(malformed.result).toMatchObject({ ok: false });

		const invalid = await sendRequest(fake, 1, 'initialize', {
			buffer: new ArrayBuffer(128),
			options: JSON.stringify({ flag: 'yes' })
		});
		expect(invalid.result).toMatchObject({
			ok: false,
			error: expect.stringContaining('Expected boolean')
		});

		const unknownKey = await sendRequest(fake, 2, 'initialize', {
			buffer: new ArrayBuffer(128),
			options: JSON.stringify({ flag: true, extra: 1 })
		});
		expect(unknownKey.result).toMatchObject({ ok: false });
		expect(factory).not.toHaveBeenCalled();
	});
});

describe('makeRemoteCompilerFactory', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('sends compiler requests through the worker and forwards events', async () => {
		vi.stubGlobal('window', { SharedArrayBuffer });
		const { Worker, instances } = createFakeWorkerClass();
		const [ctx, cancel] = withCancel(createContext());
		const outputChunks: Uint8Array[] = [];
		const input = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.close();
			}
		});
		const output = {
			write(data: Uint8Array) {
				outputChunks.push(data);
			}
		};

		const factory = makeRemoteCompilerFactory(Worker);
		const options = JSON.stringify({ flag: true });
		const compiler = await factory(ctx, { input, output }, options);
		const worker = instances[0]!;

		expect(worker.sent).toHaveLength(1);
		expect(worker.sent[0]).toMatchObject({
			type: MessageType.Request,
			request: 'initialize'
		});
		expect(worker.sent[0].payload.buffer).toBeInstanceOf(SharedArrayBuffer);
		expect(worker.sent[0].payload.buffer.byteLength).toBe(1024 * 1024);
		expect(worker.sent[0].payload.options).toEqual(options);

		const files: File[] = [{ filename: 'main.js', content: 'export default 1;' }];
		const program = await compiler.compile(ctx, files);
		expect(worker.sent[1]).toMatchObject({
			type: MessageType.Request,
			request: 'compile',
			payload: files
		});

		await program.run(ctx);
		expect(worker.sent[2]).toMatchObject({
			type: MessageType.Request,
			request: 'run'
		});

		const written = new Uint8Array([1, 2, 3]);
		worker.emit({ type: MessageType.Event, event: 'write', payload: written });
		expect(outputChunks).toContainEqual(written);

		worker.emit({ type: MessageType.Event, event: 'error', payload: 'worker error' });
		const logText = outputChunks.map((chunk) => new TextDecoder().decode(chunk)).join('');
		expect(logText).toContain('worker error');

		cancel();
		expect(worker.terminate).toHaveBeenCalledTimes(1);
	});

	it('uses an ArrayBuffer when SharedArrayBuffer is unavailable', async () => {
		vi.stubGlobal('window', {});
		const { Worker, instances } = createFakeWorkerClass((message) =>
			message.request === 'compile' ? { ok: false, error: 'no' } : { ok: true, value: undefined }
		);
		const ctx = createContext();
		const input = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.close();
			}
		});
		const output = { write() {} };

		const factory = makeRemoteCompilerFactory(Worker);
		const compiler = await factory(ctx, { input, output }, '{}');
		const worker = instances[0]!;
		expect(worker.sent[0].payload.buffer).toBeInstanceOf(ArrayBuffer);
		expect(worker.sent[0].payload.buffer).not.toBeInstanceOf(SharedArrayBuffer);
		expect(worker.sent[0].payload.buffer.byteLength).toBe(1024 * 1024);

		await expect(compiler.compile(ctx, [])).rejects.toBe('no');
	});
});
