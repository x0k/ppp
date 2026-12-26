import type { File, Program, RuntimeCompilerFactory } from 'libs/compiler';
import type { Context } from 'libs/context';
import { cache, createCachedFetch as createFetch } from 'libs/fetch';
import { hashString } from 'libs/hash';
import type { Streams } from 'libs/io';
import { createLogger, type Logger } from 'libs/logger';
import type { TestCompiler } from 'libs/testing';

import { makeCompilerFactory } from './compiler-factory.js';
import { makeGoCompilerFactory } from './go-compiler-factory.js';
import { makeGoEvaluatorFactory } from './go-evaluator-factory.js';
import { makeGoExecutorFactory } from './go-executor-factory.js';
import { GoProgram } from './go-program.js';
import { GoTestProgram } from './go-test-program.js';
import { createGoTestHarnessCode } from './test-harness.js';
import type { CompilerFactory as GoModuleCompilerFactory } from './model.js';
import type { GoOptions } from './options.js';

export interface GoHostAssets {
	compilerWasmUrl: string;
}

export interface GoTestOptions<I> {
	functionName: string;
	getArguments?: (input: I) => unknown[];
}

function goPackageName(files: File[]): string {
	const match = /^\s*package\s+([A-Za-z_][A-Za-z0-9_]*)/m.exec(files[0]?.content ?? '');
	if (!match) {
		throw new Error('Go test source must declare a package');
	}
	return match[1];
}

async function loadGoCompiler(ctx: Context, wasmUrl: string): Promise<GoModuleCompilerFactory> {
	const fetcher = createFetch(await cache('go-cache@', await hashString(wasmUrl)));
	return await makeCompilerFactory((imports) =>
		WebAssembly.instantiateStreaming(fetcher(wasmUrl, { signal: ctx.signal }), imports).then(
			(m) => m.instance
		)
	);
}

export class GoTestCompilerFactory {
	protected readonly logger: Logger;

	constructor(
		protected readonly assets: GoHostAssets,
		protected readonly streams: Streams,
		protected readonly options: GoOptions
	) {
		this.logger = createLogger(streams.out);
	}

	async create<I, O>(
		ctx: Context,
		{ functionName, getArguments = (input: I) => [input] }: GoTestOptions<I>
	): Promise<TestCompiler<I, O>> {
		const compilerModuleFactory = await loadGoCompiler(ctx, this.assets.compilerWasmUrl);
		const goEvaluatorFactory = makeGoEvaluatorFactory<string>(
			makeGoCompilerFactory(compilerModuleFactory, this.options)
		);
		this.logger.info(`Loaded ${this.assets.compilerWasmUrl}`);
		return {
			compile: async (ctx, files) => {
				const harnessFile: File = {
					filename: '_ppp_test_harness.go',
					content: createGoTestHarnessCode(goPackageName(files))
				};
				const program = await goEvaluatorFactory(ctx, this.streams, [...files, harnessFile]);
				return new GoTestProgram<I, O>(program, functionName, getArguments);
			}
		};
	}
}

export interface GoTestWorkerConfig {
	goTestCompilerFactory: GoTestCompilerFactory;
}

export interface GoHost {
	readonly compilerFactory: RuntimeCompilerFactory<GoOptions, Program>;
	createTestConfig(host: Streams, options: GoOptions): GoTestWorkerConfig;
}

export function createGoHost(assets: GoHostAssets): GoHost {
	return {
		async compilerFactory(ctx, host, options) {
			const logger = createLogger(host.out);
			const compilerModuleFactory = await loadGoCompiler(ctx, assets.compilerWasmUrl);
			const goExecutorFactory = makeGoExecutorFactory(
				makeGoCompilerFactory(compilerModuleFactory, options)
			);
			logger.info(`Loaded ${assets.compilerWasmUrl}`);
			return {
				async compile(ctx, files) {
					return new GoProgram(await goExecutorFactory(ctx, host, files));
				}
			};
		},
		createTestConfig(host, options) {
			return { goTestCompilerFactory: new GoTestCompilerFactory(assets, host, options) };
		}
	};
}
