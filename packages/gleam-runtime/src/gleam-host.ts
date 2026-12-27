import type { Program, RuntimeCompilerFactory } from 'libs/compiler';
import type { Context } from 'libs/context';
import { cache, createCachedFetch as createFetch } from 'libs/fetch';
import { hashString } from 'libs/hash';
import type { Streams } from 'libs/io';
import { compileJsModule } from 'libs/js';
import { createLogger, redirect, type Logger } from 'libs/logger';
import type { TestCompiler } from 'libs/testing';
import { JsTestProgram } from 'javascript-runtime';

import { GleamModuleCompiler } from './gleam-module-compiler.js';
import { GleamProgram, type GleamModule } from './gleam-program.js';
import { GleamStdin, withGleamStdin } from './gleam-stdin.js';
import type { GleamOptions } from './options.js';
import { version } from './version.js';

export interface GleamHostAssets {
	compilerWasmUrl: string;
	stdlibIndexUrl: string;
}

export type ExecuteTest<M, I, O> = (m: M, input: I) => Promise<O>;

async function loadGleamCompiler(
	ctx: Context,
	streams: Streams,
	logger: Logger,
	assets: GleamHostAssets,
	options: GleamOptions
): Promise<GleamModuleCompiler> {
	const fetcher = createFetch(
		await cache('gleam-cache@', await hashString(`${assets.compilerWasmUrl}|${version}`))
	);
	const compiler = new GleamModuleCompiler(
		streams.out,
		assets.stdlibIndexUrl,
		await WebAssembly.compileStreaming(fetcher(assets.compilerWasmUrl, { signal: ctx.signal })),
		options
	);
	logger.info(`Loaded ${assets.compilerWasmUrl}`);
	return compiler;
}

export class GleamTestCompilerFactory {
	protected readonly logger: Logger;
	protected readonly patchedConsole: Console;

	constructor(
		protected readonly assets: GleamHostAssets,
		protected readonly streams: Streams,
		protected readonly options: GleamOptions
	) {
		this.logger = createLogger(streams.out);
		this.patchedConsole = redirect(globalThis.console, this.logger);
	}

	async create<M, I, O>(
		ctx: Context,
		executeTest: ExecuteTest<M, I, O>
	): Promise<TestCompiler<I, O>> {
		const stdin = new GleamStdin(this.streams.in);
		class TestProgram extends JsTestProgram<M, I, O> {
			override async run(ctx: Context, input: I): Promise<O> {
				return await withGleamStdin(stdin, () => super.run(ctx, input));
			}

			override async executeTest(m: M, input: I): Promise<O> {
				return executeTest(m, input);
			}
		}
		const compiler = await loadGleamCompiler(
			ctx,
			this.streams,
			this.logger,
			this.assets,
			this.options
		);
		return {
			compile: async (_, files) => {
				if (files.length !== 1) {
					throw new Error('Compilation of multiple files is not implemented');
				}
				const jsCode = compiler.compile(files[0].content);
				return new TestProgram(
					[{ filename: 'main', content: jsCode }],
					this.patchedConsole,
					'module'
				);
			}
		};
	}
}

export interface GleamTestWorkerConfig {
	gleamTestCompilerFactory: GleamTestCompilerFactory;
}

export interface GleamHost {
	readonly compilerFactory: RuntimeCompilerFactory<GleamOptions, Program>;
	createTestConfig(host: Streams, options: GleamOptions): GleamTestWorkerConfig;
}

export function createGleamHost(assets: GleamHostAssets): GleamHost {
	return {
		async compilerFactory(ctx, host, options) {
			const logger = createLogger(host.out);
			const patchedConsole = redirect(globalThis.console, logger);
			const stdin = new GleamStdin(host.in);
			const compiler = await loadGleamCompiler(ctx, host, logger, assets, options);
			return {
				async compile(_, files) {
					if (files.length !== 1) {
						throw new Error('Compilation of multiple files is not implemented');
					}
					const jsCode = compiler.compile(files[0].content);
					const jsModule = await compileJsModule(jsCode);
					if (!jsModule || typeof jsModule !== 'object') {
						throw new Error('Compilation failed');
					}
					if (!('main' in jsModule) || typeof jsModule.main !== 'function') {
						throw new Error('Main function is missing');
					}
					return new GleamProgram(jsModule as GleamModule, patchedConsole, stdin);
				}
			};
		},
		createTestConfig(host, options) {
			return { gleamTestCompilerFactory: new GleamTestCompilerFactory(assets, host, options) };
		}
	};
}
