import type { PHP } from '@php-wasm/universal';
import type { Program, RuntimeCompilerFactory } from 'libs/compiler';
import type { Context } from 'libs/context';
import { cache, createCachedFetch as createFetch } from 'libs/fetch';
import { hashString } from 'libs/hash';
import type { Streams } from 'libs/io';
import { createLogger, type Logger } from 'libs/logger';
import type { TestCompiler } from 'libs/testing';

import type { PhpOptions } from './options.js';
import { phpCompilerFactory } from './php-compiler-factory.js';
import { PHPProgram } from './php-program.js';
import { PHPTestProgram } from './php-test-program.js';

export type { PhpMemoryLimit, PhpOptions } from './options.js';

export interface PhpHostAssets {
	phpWasmUrl: string;
}

export type GenerateCaseExecutionCode<I> = (input: I) => string;

async function loadPhp(
	ctx: Context,
	streams: Streams,
	logger: Logger,
	assets: PhpHostAssets,
	options: PhpOptions
): Promise<PHP> {
	const fetcher = createFetch(await cache('php-cache@', await hashString(assets.phpWasmUrl)));
	const php = await phpCompilerFactory(
		ctx,
		async (info, resolve) => {
			const { instance, module } = await WebAssembly.instantiateStreaming(
				fetcher(assets.phpWasmUrl, { signal: ctx.signal }),
				info
			);
			resolve(instance, module);
		},
		streams,
		options
	);
	logger.info(`Loaded ${assets.phpWasmUrl}`);
	return php;
}

export class PhpTestCompilerFactory {
	protected readonly logger: Logger;

	constructor(
		protected readonly assets: PhpHostAssets,
		protected readonly streams: Streams,
		protected readonly options: PhpOptions
	) {
		this.logger = createLogger(streams.out);
	}

	async create<I, O>(
		ctx: Context,
		generateCaseExecutionCode: GenerateCaseExecutionCode<I>
	): Promise<TestCompiler<I, O>> {
		class TestProgram extends PHPTestProgram<I, O> {
			protected override caseExecutionCode(data: I): string {
				return generateCaseExecutionCode(data);
			}
		}
		const php = await loadPhp(ctx, this.streams, this.logger, this.assets, this.options);
		return {
			compile: async (ctx, files) => {
				const program = new TestProgram(this.streams, php, files);
				ctx.onCancel(() => {
					program[Symbol.dispose]();
				});
				return program;
			}
		};
	}
}

export interface PhpTestWorkerConfig {
	phpTestCompilerFactory: PhpTestCompilerFactory;
}

export interface PhpHost {
	readonly compilerFactory: RuntimeCompilerFactory<PhpOptions, Program>;
	createTestConfig(host: Streams, options: PhpOptions): PhpTestWorkerConfig;
}

export function createPhpHost(assets: PhpHostAssets): PhpHost {
	return {
		async compilerFactory(ctx, host, options) {
			const logger = createLogger(host.out);
			const php = await loadPhp(ctx, host, logger, assets, options);
			return {
				async compile(_, files) {
					return new PHPProgram(files, php, host);
				}
			};
		},
		createTestConfig(host, options) {
			return { phpTestCompilerFactory: new PhpTestCompilerFactory(assets, host, options) };
		}
	};
}
