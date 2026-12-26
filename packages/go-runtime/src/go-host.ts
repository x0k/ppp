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

import { makeCompilerFactory } from './compiler-factory.js';
import { makeGoCompilerFactory } from './go-compiler-factory.js';
import { makeGoEvaluatorFactory } from './go-evaluator-factory.js';
import { makeGoExecutorFactory } from './go-executor-factory.js';
import { GoProgram } from './go-program.js';
import { GoTestProgram } from './go-test-program.js';
import type { CompilerFactory as GoModuleCompilerFactory } from './model.js';

export type GoOptions = EmptyOptions;

export const goOptions: OptionsSpec<GoOptions> = createEmptyOptionsSpec('Go');

export interface GoHostAssets {
	compilerWasmUrl: string;
}

export type GenerateCaseExecutionCode<I> = (input: I) => string;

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
		protected readonly streams: Streams
	) {
		this.logger = createLogger(streams.out);
	}

	async create<I, O>(
		ctx: Context,
		generateCaseExecutionCode: GenerateCaseExecutionCode<I>
	): Promise<TestCompiler<I, O>> {
		class TestProgram extends GoTestProgram<I, O> {
			protected override generateCaseExecutionCode(input: I): string {
				return generateCaseExecutionCode(input);
			}
		}
		const compilerModuleFactory = await loadGoCompiler(ctx, this.assets.compilerWasmUrl);
		const goEvaluatorFactory = makeGoEvaluatorFactory<O>(
			makeGoCompilerFactory(compilerModuleFactory)
		);
		this.logger.info(`Loaded ${this.assets.compilerWasmUrl}`);
		return {
			compile: async (ctx, files) => {
				return new TestProgram(await goEvaluatorFactory(ctx, this.streams, files));
			}
		};
	}
}

export interface GoTestWorkerConfig {
	goTestCompilerFactory: GoTestCompilerFactory;
}

export interface GoHost {
	readonly options: OptionsSpec<GoOptions>;
	readonly compilerFactory: RuntimeCompilerFactory<GoOptions, Program>;
	createTestConfig(host: Streams, options: GoOptions): GoTestWorkerConfig;
}

export function createGoHost(assets: GoHostAssets): GoHost {
	return {
		options: goOptions,
		async compilerFactory(ctx, host, _options) {
			const logger = createLogger(host.out);
			const compilerModuleFactory = await loadGoCompiler(ctx, assets.compilerWasmUrl);
			const goExecutorFactory = makeGoExecutorFactory(makeGoCompilerFactory(compilerModuleFactory));
			logger.info(`Loaded ${assets.compilerWasmUrl}`);
			return {
				async compile(ctx, files) {
					return new GoProgram(await goExecutorFactory(ctx, host, files));
				}
			};
		},
		createTestConfig(host, _options) {
			return { goTestCompilerFactory: new GoTestCompilerFactory(assets, host) };
		}
	};
}
