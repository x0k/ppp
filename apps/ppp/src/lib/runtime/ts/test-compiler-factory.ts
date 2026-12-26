import type { Context } from 'libs/context';
import type { File } from 'libs/compiler';
import type { Streams } from 'libs/io';
import { compileJsFiles } from 'libs/js';
import { createLogger, redirect, type Logger } from 'libs/logger';
import type { TestCompiler } from 'libs/testing';
import { JsTestProgram } from 'javascript-runtime';
import { TsModuleCompiler } from 'typescript-runtime';

import tscWasmUrl from 'typescript-runtime/tsc.wasm?url';

import { createCachedFetch } from '#lib/fetch.ts';

export type InvokeTestMethod<M, I, O> = (m: M, input: I) => Promise<O>;

export class TsTestCompilerFactory {
	protected readonly logger: Logger;
	protected readonly patchedConsole: Console;

	constructor(protected readonly streams: Streams) {
		this.logger = createLogger(streams.out);
		this.patchedConsole = redirect(globalThis.console, this.logger);
	}

	async create<M, I, O>(
		ctx: Context,
		invokeTestMethod: InvokeTestMethod<M, I, O>
	): Promise<TestCompiler<I, O>> {
		const fetcher = await createCachedFetch('ts-cache@', tscWasmUrl);
		const compiler = await TsModuleCompiler.create(
			await WebAssembly.compileStreaming(fetcher(tscWasmUrl, { signal: ctx.signal }))
		);
		this.logger.info(`Loaded ${tscWasmUrl}`);
		class TestProgram extends JsTestProgram<M, I, O> {
			protected override async compile(files: File[]): Promise<M> {
				const modules = files.map((file) => ({
					filename: file.filename,
					content: compiler.compile(file.content)
				}));
				return await compileJsFiles<M>(modules);
			}
			override async executeTest(m: M, input: I): Promise<O> {
				return invokeTestMethod(m, input);
			}
		}
		return {
			compile: async (_, files) => {
				return new TestProgram(files, this.patchedConsole);
			}
		};
	}
}
