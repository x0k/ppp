import {
	createEmptyOptionsSpec,
	type EmptyOptions,
	type OptionsSpec,
	type Program,
	type RuntimeCompilerFactory
} from 'libs/compiler';
import { inContext, type Context } from 'libs/context';
import { cache, createCachedFetch as createFetch } from 'libs/fetch';
import { hashString } from 'libs/hash';
import type { Streams } from 'libs/io';
import { createLogger, redirect, type Logger } from 'libs/logger';
import { patch } from 'libs/patcher';
import type { TestCompiler } from 'libs/testing';

import {
	DotnetCompilerFactory,
	createLibsLoader,
	type CompilerModuleExports,
	type CompilerModuleImports,
	type DotnetModule
} from './dotnet-compiler-factory.js';
import { DotnetProgram } from './dotnet-program.js';
import { DotnetRuntimeFactory } from './dotnet-runtime-factory.js';
import { DotnetTestProgram } from './dotnet-test-program.js';
import { makeExecutionCode } from './execution-code-factory.js';

export type DotnetOptions = EmptyOptions;

export const dotnetOptions: OptionsSpec<DotnetOptions> = createEmptyOptionsSpec('C#');

export interface DotnetHostAssets {
	dotnetUrl: string;
	libs: string[];
}

async function loadDotnetRuntime(
	ctx: Context,
	streams: Streams,
	log: Logger,
	assets: DotnetHostAssets
) {
	const patchedConsole = redirect(globalThis.console, log);

	const { dotnet } = await inContext(ctx, import(/* @vite-ignore */ assets.dotnetUrl));
	log.info(`Loaded ${assets.dotnetUrl}`);
	using _ = patch(globalThis, 'console', patchedConsole);
	const fetcher = await createFetch(
		await cache('dotnet-cache@', await hashString(assets.libs.join('|')))
	);
	const libsLoader = createLibsLoader(fetcher);
	const compilerModule: DotnetModule<CompilerModuleImports, CompilerModuleExports> =
		await inContext(ctx, dotnet.create());
	const compiler = await inContext(
		ctx,
		new DotnetCompilerFactory(log, libsLoader, compilerModule).create(assets.libs)
	);
	const runtimeFactory = new DotnetRuntimeFactory(compiler);
	return { runtimeFactory };
}

export interface DotnetTestOptions {
	typeFullName?: string;
	methodName?: string;
	executionCode: string;
}

export class DotnetTestCompilerFactory {
	protected readonly log: Logger;

	constructor(
		protected readonly assets: DotnetHostAssets,
		protected readonly streams: Streams
	) {
		this.log = createLogger(streams.out);
	}

	async create<I, O>(
		ctx: Context,
		{ typeFullName = 'test.Test', methodName = 'Execute', executionCode }: DotnetTestOptions
	): Promise<TestCompiler<I, O>> {
		const { runtimeFactory } = await loadDotnetRuntime(ctx, this.streams, this.log, this.assets);
		return {
			async compile(ctx, files) {
				const runtime = runtimeFactory.create(ctx, [
					...files,
					{ filename: 'execution', content: executionCode }
				]);
				return new DotnetTestProgram<I, O>(typeFullName, methodName, runtime);
			}
		};
	}
}

export interface DotnetTestWorkerConfig {
	dotnetTestCompilerFactory: DotnetTestCompilerFactory;
	makeExecutionCode: typeof makeExecutionCode;
}

export interface DotnetHost {
	readonly options: OptionsSpec<DotnetOptions>;
	readonly compilerFactory: RuntimeCompilerFactory<DotnetOptions, Program>;
	createTestConfig(host: Streams, options: DotnetOptions): DotnetTestWorkerConfig;
}

export function createDotnetHost(assets: DotnetHostAssets): DotnetHost {
	return {
		options: dotnetOptions,
		async compilerFactory(ctx, host, _options) {
			const log = createLogger(host.out);
			const { runtimeFactory } = await loadDotnetRuntime(ctx, host, log, assets);
			return {
				async compile(ctx, files) {
					const runtime = runtimeFactory.create(ctx, files);
					return new DotnetProgram(runtime);
				}
			};
		},
		createTestConfig(host, _options) {
			return {
				dotnetTestCompilerFactory: new DotnetTestCompilerFactory(assets, host),
				makeExecutionCode
			};
		}
	};
}
