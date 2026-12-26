import {
	createEmptyOptionsSpec,
	type EmptyOptions,
	type File,
	type OptionsSpec,
	type Program,
	type RuntimeCompilerFactory
} from 'libs/compiler';
import type { Context } from 'libs/context';
import { cache, createCachedFetch as createFetch } from 'libs/fetch';
import { hashString } from 'libs/hash';
import type { Streams } from 'libs/io';
import { compileJsFiles } from 'libs/js';
import { createLogger, redirect, type Logger } from 'libs/logger';
import type { TestCompiler } from 'libs/testing';
import { JsProgram, JsTestProgram } from 'javascript-runtime';

import { TsModuleCompiler } from './ts-module-compiler.js';

export type TsOptions = EmptyOptions;

export const tsOptions: OptionsSpec<TsOptions> = createEmptyOptionsSpec('TypeScript');

export interface TsHostAssets {
	tscWasmUrl: string;
}

export type InvokeTestMethod<M, I, O> = (m: M, input: I) => Promise<O>;

async function loadTsModuleCompiler(
	ctx: Context,
	logger: Logger,
	assets: TsHostAssets
): Promise<TsModuleCompiler> {
	const fetcher = createFetch(await cache('ts-cache@', await hashString(assets.tscWasmUrl)));
	const compiler = await TsModuleCompiler.create(
		await WebAssembly.compileStreaming(fetcher(assets.tscWasmUrl, { signal: ctx.signal }))
	);
	logger.info(`Loaded ${assets.tscWasmUrl}`);
	return compiler;
}

function compileFiles(compiler: TsModuleCompiler, files: File[]) {
	return files.map((file) => ({
		filename: file.filename,
		content: compiler.compile(file.content)
	}));
}

export class TsTestCompilerFactory {
	protected readonly logger: Logger;
	protected readonly patchedConsole: Console;

	constructor(
		protected readonly assets: TsHostAssets,
		protected readonly streams: Streams
	) {
		this.logger = createLogger(streams.out);
		this.patchedConsole = redirect(globalThis.console, this.logger);
	}

	async create<M, I, O>(
		ctx: Context,
		invokeTestMethod: InvokeTestMethod<M, I, O>
	): Promise<TestCompiler<I, O>> {
		const compiler = await loadTsModuleCompiler(ctx, this.logger, this.assets);
		class TestProgram extends JsTestProgram<M, I, O> {
			protected override async compile(files: File[]): Promise<M> {
				return await compileJsFiles<M>(compileFiles(compiler, files));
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

export interface TsTestWorkerConfig {
	tsTestCompilerFactory: TsTestCompilerFactory;
}

export interface TsHost {
	readonly options: OptionsSpec<TsOptions>;
	readonly compilerFactory: RuntimeCompilerFactory<TsOptions, Program>;
	createTestConfig(host: Streams, options: TsOptions): TsTestWorkerConfig;
}

export function createTsHost(assets: TsHostAssets): TsHost {
	return {
		options: tsOptions,
		async compilerFactory(ctx, host, _options) {
			const logger = createLogger(host.out);
			const patchedConsole = redirect(globalThis.console, logger);
			const compiler = await loadTsModuleCompiler(ctx, logger, assets);
			return {
				async compile(_, files) {
					return new JsProgram(compileFiles(compiler, files), patchedConsole);
				}
			};
		},
		createTestConfig(host, _options) {
			return { tsTestCompilerFactory: new TsTestCompilerFactory(assets, host) };
		}
	};
}
