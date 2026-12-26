import {
	createEmptyOptionsSpec,
	type EmptyOptions,
	type OptionsSpec,
	type Program,
	type RuntimeCompilerFactory
} from 'libs/compiler';
import type { Context } from 'libs/context';
import { cache, createCachedFetch as createFetch } from 'libs/fetch';
import { hashString } from 'libs/hash';
import type { Streams } from 'libs/io';
import { createLogger, type Logger } from 'libs/logger';
import type { TestCompiler } from 'libs/testing';

import { createWASI } from './create-wasi.js';
import { RustProgram } from './rust-program.js';
import { RustTestProgram } from './rust-test-program.js';

export type RustOptions = EmptyOptions;

export const rustOptions: OptionsSpec<RustOptions> = createEmptyOptionsSpec('Rust');

export interface RustHostAssets {
	miriWasmUrl: string;
	libs: Record<string, string>;
}

export type GenerateOutputContentCode<I> = (input: I) => string;
export type TransformResult<O> = (result: string) => O;

async function loadRustCompiler(
	ctx: Context,
	logger: Logger,
	assets: RustHostAssets
): Promise<{ miriModule: WebAssembly.Module; libs: [string, ArrayBuffer][] }> {
	const cacheKey = `${assets.miriWasmUrl}|${Object.values(assets.libs).join('|')}`;
	const fetcher = await createFetch(await cache('rust-cache@', await hashString(cacheKey)));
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
		protected readonly streams: Streams
	) {
		this.logger = createLogger(streams.out);
	}

	async create<I, O>(
		ctx: Context,
		generateOutputContentCode: GenerateOutputContentCode<I>,
		transformResult: TransformResult<O>
	): Promise<TestCompiler<I, O>> {
		class TestProgram extends RustTestProgram<I, O> {
			protected override generateOutputContentCode(input: I): string {
				return generateOutputContentCode(input);
			}
			protected override transformResult(data: string): O {
				return transformResult(data);
			}
		}
		const { miriModule, libs } = await loadRustCompiler(ctx, this.logger, this.assets);
		const wasi = createWASI(this.streams, libs);
		return {
			async compile(_, files) {
				return new TestProgram(files, wasi, miriModule, 'case_output');
			}
		};
	}
}

export interface RustTestWorkerConfig {
	rustTestCompilerFactory: RustTestCompilerFactory;
}

export interface RustHost {
	readonly options: OptionsSpec<RustOptions>;
	readonly compilerFactory: RuntimeCompilerFactory<RustOptions, Program>;
	createTestConfig(host: Streams, options: RustOptions): RustTestWorkerConfig;
}

export function createRustHost(assets: RustHostAssets): RustHost {
	return {
		options: rustOptions,
		async compilerFactory(ctx, host, _options) {
			const logger = createLogger(host.out);
			const { miriModule, libs } = await loadRustCompiler(ctx, logger, assets);
			const wasi = createWASI(host, libs);
			return {
				async compile(_, files) {
					return new RustProgram(files, wasi, miriModule);
				}
			};
		},
		createTestConfig(host, _options) {
			return { rustTestCompilerFactory: new RustTestCompilerFactory(assets, host) };
		}
	};
}
