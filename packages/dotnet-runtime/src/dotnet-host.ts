import type { Program, RuntimeCompilerFactory } from 'libs/compiler';
import { inContext, type Context } from 'libs/context';
import { cache, createCachedFetch as createFetch } from 'libs/fetch';
import { hashString } from 'libs/hash';
import type { Streams } from 'libs/io';
import { createLogger, redirect } from 'libs/logger';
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
import type { DotnetLibs, DotnetOptions } from './options.js';

export type { DotnetLibs, DotnetOptions } from './options.js';

export interface DotnetHostAssets {
	dotnetUrl: string;
	libs: Record<DotnetLibs, string[]>;
}

function selectLibs(assets: DotnetHostAssets, options: DotnetOptions): string[] {
	return assets.libs[options.libs];
}

async function loadDotnetRuntime(
	ctx: Context,
	streams: Streams,
	assets: DotnetHostAssets,
	options: DotnetOptions
) {
	const log = createLogger(streams.out);
	const patchedConsole = redirect(globalThis.console, log);

	const { dotnet } = await inContext(ctx, import(/* @vite-ignore */ assets.dotnetUrl));
	log.info(`Loaded ${assets.dotnetUrl}`);
	using _ = patch(globalThis, 'console', patchedConsole);
	const libs = selectLibs(assets, options);
	const fetcher = createFetch(await cache('dotnet-cache@', await hashString(libs.join('|'))));
	const libsLoader = createLibsLoader(fetcher);
	const compilerModule: DotnetModule<CompilerModuleImports, CompilerModuleExports> =
		await inContext(ctx, dotnet.create());
	const compiler = await inContext(
		ctx,
		new DotnetCompilerFactory(log, libsLoader, streams.in, compilerModule).create(libs)
	);
	const runtimeFactory = new DotnetRuntimeFactory(compiler, options);
	return { runtimeFactory };
}

export interface DotnetTestOptions {
	typeFullName?: string;
	methodName?: string;
	executionCode: string;
}

export class DotnetTestCompilerFactory {
	constructor(
		protected readonly assets: DotnetHostAssets,
		protected readonly streams: Streams,
		protected readonly options: DotnetOptions
	) {}

	async create<I, O>(
		ctx: Context,
		{ typeFullName = 'test.Test', methodName = 'Execute', executionCode }: DotnetTestOptions
	): Promise<TestCompiler<I, O>> {
		const { runtimeFactory } = await loadDotnetRuntime(
			ctx,
			this.streams,
			this.assets,
			this.options
		);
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
	readonly compilerFactory: RuntimeCompilerFactory<DotnetOptions, Program>;
	createTestConfig(host: Streams, options: DotnetOptions): DotnetTestWorkerConfig;
}

export function createDotnetHost(assets: DotnetHostAssets): DotnetHost {
	return {
		async compilerFactory(ctx, host, options) {
			const { runtimeFactory } = await loadDotnetRuntime(ctx, host, assets, options);
			return {
				async compile(ctx, files) {
					const runtime = runtimeFactory.create(ctx, files);
					return new DotnetProgram(runtime);
				}
			};
		},
		createTestConfig(host, options) {
			return {
				dotnetTestCompilerFactory: new DotnetTestCompilerFactory(assets, host, options),
				makeExecutionCode
			};
		}
	};
}
