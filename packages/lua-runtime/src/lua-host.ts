import type { Program, RuntimeCompilerFactory } from 'libs/compiler';
import type { Context } from 'libs/context';
import { cache, createCachedFetch as createFetch } from 'libs/fetch';
import { hashString } from 'libs/hash';
import type { Streams } from 'libs/io';
import { createLogger, type Logger } from 'libs/logger';
import type { TestCompiler } from 'libs/testing';

import { LuaProgram } from './lua-program.js';
import { luaRuntimeFactory, type LuaRuntime } from './lua-runtime-factory.js';
import { LuaTestProgram } from './lua-test-program.js';
import type { LuaOptions } from './options.js';

export interface LuaHostAssets {
	glueWasmUrl: string;
}

export interface LuaTestOptions<I> {
	functionName: string;
	getArguments?: (input: I) => unknown[];
}

async function loadLuaRuntime(
	ctx: Context,
	logger: Logger,
	streams: Streams,
	assets: LuaHostAssets,
	options: LuaOptions
): Promise<LuaRuntime> {
	const fetcher = createFetch(await cache('lua-cache@', await hashString(assets.glueWasmUrl)));
	const response = await fetcher(assets.glueWasmUrl, { signal: ctx.signal });
	logger.info(`Loaded ${assets.glueWasmUrl}`);
	const wasmUri = URL.createObjectURL(await response.blob());
	return await luaRuntimeFactory(ctx, streams, wasmUri, options);
}

export class LuaTestCompilerFactory {
	protected readonly logger: Logger;

	constructor(
		protected readonly assets: LuaHostAssets,
		protected readonly streams: Streams,
		protected readonly options: LuaOptions
	) {
		this.logger = createLogger(streams.out);
	}

	async create<I, O>(
		ctx: Context,
		{ functionName, getArguments = (input: I) => [input] }: LuaTestOptions<I>
	): Promise<TestCompiler<I, O>> {
		const runtime = await loadLuaRuntime(ctx, this.logger, this.streams, this.assets, this.options);
		return {
			async compile(_, files) {
				return new LuaTestProgram<I, O>(
					runtime.factory,
					runtime.engine,
					files,
					functionName,
					getArguments
				);
			}
		};
	}
}

export interface LuaTestWorkerConfig {
	luaTestCompilerFactory: LuaTestCompilerFactory;
}

export interface LuaHost {
	readonly compilerFactory: RuntimeCompilerFactory<LuaOptions, Program>;
	createTestConfig(host: Streams, options: LuaOptions): LuaTestWorkerConfig;
}

export function createLuaHost(assets: LuaHostAssets): LuaHost {
	return {
		async compilerFactory(ctx, host, options) {
			const logger = createLogger(host.out);
			const runtime = await loadLuaRuntime(ctx, logger, host, assets, options);
			return {
				async compile(_, files) {
					return new LuaProgram(runtime.factory, runtime.engine, files);
				}
			};
		},
		createTestConfig(host, options) {
			return { luaTestCompilerFactory: new LuaTestCompilerFactory(assets, host, options) };
		}
	};
}
