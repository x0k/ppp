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

import { LuaProgram } from './lua-program.js';
import { luaRuntimeFactory, type LuaRuntime } from './lua-runtime-factory.js';
import { LuaTestProgram } from './lua-test-program.js';

export type LuaOptions = EmptyOptions;

export const luaOptions: OptionsSpec<LuaOptions> = createEmptyOptionsSpec('Lua');

export interface LuaHostAssets {
	glueWasmUrl: string;
}

export type CaseExecutionCode<I> = (input: I) => string;
export type TransformResult<O> = (result: unknown) => O;

async function loadLuaRuntime(
	ctx: Context,
	logger: Logger,
	streams: Streams,
	assets: LuaHostAssets
): Promise<LuaRuntime> {
	const fetcher = await createFetch(
		await cache('lua-cache@', await hashString(assets.glueWasmUrl))
	);
	const response = await fetcher(assets.glueWasmUrl, { signal: ctx.signal });
	logger.info(`Loaded ${assets.glueWasmUrl}`);
	const wasmUri = URL.createObjectURL(await response.blob());
	return await luaRuntimeFactory(ctx, streams, wasmUri);
}

export class LuaTestCompilerFactory {
	protected readonly logger: Logger;

	constructor(
		protected readonly assets: LuaHostAssets,
		protected readonly streams: Streams
	) {
		this.logger = createLogger(streams.out);
	}

	async create<I, O>(
		ctx: Context,
		caseExecutionCode: CaseExecutionCode<I>,
		transformResult: TransformResult<O>
	): Promise<TestCompiler<I, O>> {
		class TestProgram extends LuaTestProgram<I, O> {
			protected override caseExecutionCode(input: I): string {
				return caseExecutionCode(input);
			}
			protected override transformResult(result: unknown): O {
				return transformResult(result);
			}
		}
		const runtime = await loadLuaRuntime(ctx, this.logger, this.streams, this.assets);
		return {
			async compile(_, files) {
				return new TestProgram(runtime.factory, runtime.engine, files);
			}
		};
	}
}

export interface LuaTestWorkerConfig {
	luaTestCompilerFactory: LuaTestCompilerFactory;
}

export interface LuaHost {
	readonly options: OptionsSpec<LuaOptions>;
	readonly compilerFactory: RuntimeCompilerFactory<LuaOptions, Program>;
	createTestConfig(host: Streams, options: LuaOptions): LuaTestWorkerConfig;
}

export function createLuaHost(assets: LuaHostAssets): LuaHost {
	return {
		options: luaOptions,
		async compilerFactory(ctx, host, _options) {
			const logger = createLogger(host.out);
			const runtime = await loadLuaRuntime(ctx, logger, host, assets);
			return {
				async compile(_, files) {
					return new LuaProgram(runtime.factory, runtime.engine, files);
				}
			};
		},
		createTestConfig(host, _options) {
			return { luaTestCompilerFactory: new LuaTestCompilerFactory(assets, host) };
		}
	};
}
