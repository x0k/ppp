import type { Program, RuntimeCompilerFactory } from 'libs/compiler';
import type { Context } from 'libs/context';
import { cache, createCachedFetch as createFetch } from 'libs/fetch';
import { hashString } from 'libs/hash';
import type { Streams } from 'libs/io';
import { createLogger, type Logger } from 'libs/logger';
import type { TestCompiler } from 'libs/testing';

import { createWASI } from './create-wasi.js';
import type { RustOptions } from './options.js';
import { RustProgram } from './rust-program.js';
import { RustTestProgram } from './rust-test-program.js';

export interface RustHostAssets {
	miriWasmUrl: string;
	libs: Record<string, string>;
}

export interface RustTestOptions<I> {
	functionName: string;
	getArguments?: (input: I) => unknown[];
}

async function loadRustCompiler(
	ctx: Context,
	logger: Logger,
	assets: RustHostAssets
): Promise<{ miriModule: WebAssembly.Module; libs: [string, ArrayBuffer][] }> {
	const cacheKey = `${assets.miriWasmUrl}|${Object.values(assets.libs).join('|')}`;
	const fetcher = createFetch(await cache('rust-cache@', await hashString(cacheKey)));
	const [miriModule, libs] = await Promise.all([
		WebAssembly.compileStreaming(
			fetcher(assets.miriWasmUrl, { signal: ctx.signal }).then((response) => {
				logger.info(`Loaded ${assets.miriWasmUrl}`);
				return response;
			})
		),
		Promise.all(
			Object.entries(assets.libs).map(async ([lib, url]) => {
				const response = await fetcher(url, {
					signal: ctx.signal
				});
				const buffer = await response.arrayBuffer();
				logger.info(`Loaded ${url}`);
				return [lib, buffer] as [string, ArrayBuffer];
			})
		)
	]);
	return { miriModule, libs };
}

export class RustTestCompilerFactory {
	protected readonly logger: Logger;

	constructor(
		protected readonly assets: RustHostAssets,
		protected readonly streams: Streams,
		protected readonly options: RustOptions
	) {
		this.logger = createLogger(streams.out);
	}

	async create<I, O>(
		ctx: Context,
		{ functionName, getArguments = (input: I) => [input] }: RustTestOptions<I>
	): Promise<TestCompiler<I, O>> {
		const { miriModule, libs } = await loadRustCompiler(ctx, this.logger, this.assets);
		const wasi = createWASI(this.streams, libs, this.options);
		return {
			async compile(_, files) {
				return new RustTestProgram<I, O>(files, wasi, miriModule, functionName, getArguments);
			}
		};
	}
}

export interface RustTestWorkerConfig {
	rustTestCompilerFactory: RustTestCompilerFactory;
}

export interface RustHost {
	readonly compilerFactory: RuntimeCompilerFactory<RustOptions, Program>;
	createTestConfig(host: Streams, options: RustOptions): RustTestWorkerConfig;
}

export function createRustHost(assets: RustHostAssets): RustHost {
	return {
		async compilerFactory(ctx, host, options) {
			const logger = createLogger(host.out);
			const { miriModule, libs } = await loadRustCompiler(ctx, logger, assets);
			const wasi = createWASI(host, libs, options);
			return {
				async compile(_, files) {
					return new RustProgram(files, wasi, miriModule);
				}
			};
		},
		createTestConfig(host, options) {
			return { rustTestCompilerFactory: new RustTestCompilerFactory(assets, host, options) };
		}
	};
}
