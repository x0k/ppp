import { afterEach, describe, expect, it, vi } from 'vitest';
import * as v from 'valibot';

import { MessageType } from '../actor/model.js';
import { createContext, withCancel, type Context } from '../context.js';
import type { File } from '../compiler/compiler.js';
import type { Streams } from '../io.js';
import {
	makeRemoteTestCompilerFactory,
	startTestCompilerActor,
	type TestCompilerSuperFactory,
	type UniversalFactory
} from './actor.js';
import type { TestCompiler } from './testing.js';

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

describe('startTestCompilerActor', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('initializes, compiles, tests, stops and destroys', async () => {
		const fake = createFakeSelf();
		vi.stubGlobal('self', fake.worker);
		const [ctx, cancel] = withCancel(createContext());
		const universalFactory: UniversalFactory<number, number, number> = async (_ctx, scale) => ({
			compile: async () => ({
				run: async (_ctx, input) => input * scale
			})
		});
		let factoryCtx: Context | undefined;
		let compileCtx: Context | undefined;
		const runContexts: Context[] = [];
		const runInputs: number[] = [];
		const streams: Streams[] = [];
		let receivedOptions: { flag: boolean; retries: number } | undefined;
		const optionsSchema = v.strictObject({
			flag: v.boolean(),
			retries: v.optional(v.number(), 3)
		});
		const superFactory = vi.fn(
			async (
				context: Context,
				clientStreams: Streams,
				evaluatedFactory: UniversalFactory<number, number, number>,
				options: { flag: boolean; retries: number }
			): Promise<TestCompiler<number, number>> => {
				factoryCtx = context;
				streams.push(clientStreams);
				receivedOptions = options;
				const probeCompiler = await evaluatedFactory(createContext(), 2);
				const probeProgram = await probeCompiler.compile(createContext(), []);
				expect(await probeProgram.run(createContext(), 5)).toBe(10);
				return {
					compile: async (compileContext: Context, files: File[]) => {
						compileCtx = compileContext;
						return {
							run: async (runContext: Context, input: number) => {
								runContexts.push(runContext);
								runInputs.push(input);
								expect(runContext.signal.aborted).toBe(false);
								const compiler = await evaluatedFactory(runContext, 3);
								const program = await compiler.compile(runContext, files);
								return await program.run(runContext, input);
							}
						};
					}
				};
			}
		);

		startTestCompilerActor<number, number, number, typeof optionsSchema>(
			ctx,
			optionsSchema,
			superFactory
		);

		const early = await sendRequest(fake, 0, 'test', 10);
		expect(early.result).toEqual({ ok: false, error: 'Test runner not initialized' });
		expect(fake.messages).toContainEqual({
			type: MessageType.Event,
			event: 'error',
			payload: 'Test runner not initialized'
		});

		const clusterOptions = JSON.stringify({ flag: true });
		const initialized = await sendRequest(fake, 1, 'initialize', {
			buffer: new ArrayBuffer(1024),
			universalFactoryFunction: universalFactory.toString(),
			options: clusterOptions
		});
		expect(initialized.result).toEqual({ ok: true, value: undefined });
		expect(superFactory).toHaveBeenCalledTimes(1);
		expect(receivedOptions).toEqual({ flag: true, retries: 3 });
		expect(factoryCtx?.signal.aborted).toBe(false);

		const outputData = new Uint8Array([1, 2, 3]);
		streams[0]!.out.write(outputData);
		expect(fake.messages).toContainEqual({
			type: MessageType.Event,
			event: 'write',
			payload: outputData
		});

		const files: File[] = [{ filename: 'main.js', content: 'export default 1;' }];
		const compiled = await sendRequest(fake, 2, 'compile', files);
		expect(compiled.result).toEqual({ ok: true, value: undefined });
		expect(compileCtx?.signal.aborted).toBe(false);

		const firstTest = await sendRequest(fake, 3, 'test', 20);
		expect(firstTest.result).toEqual({ ok: true, value: 60 });
		expect(runContexts[0]?.signal.aborted).toBe(true);

		const secondTest = await sendRequest(fake, 4, 'test', 1);
		expect(secondTest.result).toEqual({ ok: true, value: 3 });
		expect(runContexts[1]).not.toBe(runContexts[0]);
		expect(runInputs).toEqual([20, 1]);

		const stoppedTest = await sendRequest(fake, 5, 'stopTest', undefined);
		expect(stoppedTest.result).toEqual({ ok: true, value: undefined });

		const thirdTest = await sendRequest(fake, 6, 'test', 2);
		expect(thirdTest.result).toEqual({ ok: true, value: 6 });

		const stoppedCompile = await sendRequest(fake, 7, 'stopCompile', undefined);
		expect(stoppedCompile.result).toEqual({ ok: true, value: undefined });
		expect(compileCtx?.signal.aborted).toBe(true);

		const testAfterStop = await sendRequest(fake, 8, 'test', 3);
		expect(testAfterStop.result).toEqual({ ok: false, error: 'Test runner not initialized' });

		const destroyed = await sendRequest(fake, 9, 'destroy', undefined);
		expect(destroyed.result).toEqual({ ok: true, value: undefined });
		expect(factoryCtx?.signal.aborted).toBe(true);

		cancel();
	});

	it('returns errors thrown by the tested program', async () => {
		const fake = createFakeSelf();
		vi.stubGlobal('self', fake.worker);
		const ctx = createContext();
		const universalFactory: UniversalFactory<number, number, number> = async () => ({
			compile: async () => ({
				run: async () => {
					throw new Error('test failure');
				}
			})
		});
		const optionsSchema = v.strictObject({});
		const superFactory: TestCompilerSuperFactory<
			number,
			number,
			number,
			v.InferOutput<typeof optionsSchema>
		> = async () => ({
			compile: async () => ({
				run: async () => {
					throw new Error('test failure');
				}
			})
		});

		startTestCompilerActor<number, number, number, typeof optionsSchema>(
			ctx,
			optionsSchema,
			superFactory
		);
		await sendRequest(fake, 0, 'initialize', {
			buffer: new ArrayBuffer(128),
			universalFactoryFunction: universalFactory.toString(),
			options: '{}'
		});
		await sendRequest(fake, 1, 'compile', []);
		const result = await sendRequest(fake, 2, 'test', 1);
		expect(result.result).toEqual({ ok: false, error: 'test failure' });
	});

	it('rejects malformed JSON and invalid options', async () => {
		const fake = createFakeSelf();
		vi.stubGlobal('self', fake.worker);
		const ctx = createContext();
		const superFactory = vi.fn(async (): Promise<TestCompiler<number, number>> => ({
			compile: async () => ({ run: async () => 0 })
		}));
		const optionsSchema = v.strictObject({ flag: v.boolean() });

		startTestCompilerActor<number, number, number, typeof optionsSchema>(
			ctx,
			optionsSchema,
			superFactory
		);

		const malformed = await sendRequest(fake, 0, 'initialize', {
			buffer: new ArrayBuffer(128),
			universalFactoryFunction: (async () => ({})).toString(),
			options: '{'
		});
		expect(malformed.result).toMatchObject({ ok: false });

		const invalid = await sendRequest(fake, 1, 'initialize', {
			buffer: new ArrayBuffer(128),
			universalFactoryFunction: (async () => ({})).toString(),
			options: JSON.stringify({ flag: 'yes' })
		});
		expect(invalid.result).toMatchObject({
			ok: false,
			error: expect.stringContaining('Expected boolean')
		});
		expect(superFactory).not.toHaveBeenCalled();
	});
});

describe('makeRemoteTestCompilerFactory', () => {
	afterEach(() => {
		vi.unstubAllGlobals();
	});

	it('proxies compile and test requests through the worker', async () => {
		vi.stubGlobal('window', { SharedArrayBuffer });
		const universalFactory: UniversalFactory<number, number, number> = async (_ctx, scale) => ({
			compile: async () => ({
				run: async (_ctx, input) => input * scale
			})
		});
		const { Worker, instances } = createFakeWorkerClass((message) => {
			if (message.request === 'test') {
				return { ok: true, value: message.payload + 1 };
			}
			return { ok: true, value: undefined };
		});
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

		const factory = makeRemoteTestCompilerFactory<number, number, number>(Worker, universalFactory);
		const compiler = await factory(ctx, { input, output }, '{}');
		const worker = instances[0]!;

		expect(worker.sent).toHaveLength(1);
		expect(worker.sent[0]).toMatchObject({
			type: MessageType.Request,
			request: 'initialize'
		});
		expect(worker.sent[0].payload.universalFactoryFunction).toBe(universalFactory.toString());
		expect(worker.sent[0].payload.buffer).toBeInstanceOf(SharedArrayBuffer);
		expect(worker.sent[0].payload.buffer.byteLength).toBe(1024 * 1024 * 10);

		const files: File[] = [{ filename: 'main.js', content: 'export default 1;' }];
		const program = await compiler.compile(ctx, files);
		expect(worker.sent[1]).toMatchObject({
			type: MessageType.Request,
			request: 'compile',
			payload: files
		});

		await expect(program.run(ctx, 5)).resolves.toBe(6);
		expect(worker.sent[2]).toMatchObject({
			type: MessageType.Request,
			request: 'test',
			payload: 5
		});

		const written = new Uint8Array([4, 5]);
		worker.emit({ type: MessageType.Event, event: 'write', payload: written });
		expect(outputChunks).toContainEqual(written);

		worker.emit({ type: MessageType.Event, event: 'error', payload: 'test worker error' });
		const logText = outputChunks.map((chunk) => new TextDecoder().decode(chunk)).join('');
		expect(logText).toContain('test worker error');

		cancel();
		expect(worker.terminate).toHaveBeenCalledTimes(1);
	});

	it('rejects failed remote test requests', async () => {
		vi.stubGlobal('window', {});
		const universalFactory: UniversalFactory<number, number, number> = async (_ctx, scale) => ({
			compile: async () => ({
				run: async (_ctx, input) => input * scale
			})
		});
		const { Worker } = createFakeWorkerClass((message) => {
			if (message.request === 'test') {
				return { ok: false, error: 'test failed' };
			}
			return { ok: true, value: undefined };
		});
		const ctx = createContext();
		const input = new ReadableStream<Uint8Array>({
			start(controller) {
				controller.close();
			}
		});

		const factory = makeRemoteTestCompilerFactory<number, number, number>(Worker, universalFactory);
		const compiler = await factory(ctx, { input, output: { write() {} } }, '{}');
		const program = await compiler.compile(ctx, []);
		await expect(program.run(ctx, 1)).rejects.toBe('test failed');
	});
});
