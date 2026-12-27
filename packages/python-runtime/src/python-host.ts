import type { Program, RuntimeCompilerFactory } from 'libs/compiler';
import type { Context } from 'libs/context';
import type { Streams } from 'libs/io';
import { createLogger, type Logger } from 'libs/logger';
import type { TestCompiler } from 'libs/testing';

import type { PythonOptions } from './options.js';
import { PyProgram } from './py-program.js';
import { pyRuntimeFactory } from './py-runtime-factory.js';
import { PyTestProgram } from './py-test-program.js';

export interface PythonHostAssets {
	indexUrl: string;
}

export interface PythonTestOptions<I> {
	functionName: string;
	getArguments?: (input: I) => unknown[];
}

export class PythonTestCompilerFactory {
	protected readonly logger: Logger;

	constructor(
		protected readonly assets: PythonHostAssets,
		protected readonly streams: Streams,
		protected readonly options: PythonOptions
	) {
		this.logger = createLogger(streams.out);
	}

	async create<I, O>(
		ctx: Context,
		{ functionName, getArguments = (input: I) => [input] }: PythonTestOptions<I>
	): Promise<TestCompiler<I, O>> {
		const pyRuntime = await pyRuntimeFactory(ctx, this.streams, this.assets.indexUrl, this.options);
		this.logger.info(`Loaded ${this.assets.indexUrl}`);
		return {
			async compile(_, files) {
				return new PyTestProgram<I, O>(pyRuntime, files, functionName, getArguments);
			}
		};
	}
}

export interface PythonTestWorkerConfig {
	pythonTestCompilerFactory: PythonTestCompilerFactory;
}

export interface PythonHost {
	readonly compilerFactory: RuntimeCompilerFactory<PythonOptions, Program>;
	createTestConfig(host: Streams, options: PythonOptions): PythonTestWorkerConfig;
}

export function createPythonHost(assets: PythonHostAssets): PythonHost {
	return {
		async compilerFactory(ctx, host, options) {
			const logger = createLogger(host.out);
			const pyRuntime = await pyRuntimeFactory(ctx, host, assets.indexUrl, options);
			logger.info(`Loaded ${assets.indexUrl}`);
			return {
				async compile(_, files) {
					return new PyProgram(files, pyRuntime);
				}
			};
		},
		createTestConfig(host, options) {
			return { pythonTestCompilerFactory: new PythonTestCompilerFactory(assets, host, options) };
		}
	};
}
