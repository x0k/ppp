import type { PHP } from '@php-wasm/universal';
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

import { phpCompilerFactory } from './php-compiler-factory.js';
import { PHPProgram } from './php-program.js';
import { PHPTestProgram } from './php-test-program.js';

export type PhpOptions = EmptyOptions;

export const phpOptions: OptionsSpec<PhpOptions> = createEmptyOptionsSpec('PHP');

export interface PhpHostAssets {
	phpWasmUrl: string;
}

export type GenerateCaseExecutionCode<I> = (input: I) => string;

async function loadPhp(ctx: Context, logger: Logger, assets: PhpHostAssets): Promise<PHP> {
	const fetcher = await createFetch(await cache('php-cache@', await hashString(assets.phpWasmUrl)));
	const php = await phpCompilerFactory(ctx, async (info, resolve) => {
		const { instance, module } = await WebAssembly.instantiateStreaming(
			fetcher(assets.phpWasmUrl, { signal: ctx.signal }),
			info
		);
		resolve(instance, module);
	});
	logger.info(`Loaded ${assets.phpWasmUrl}`);
	return php;
}

export class PhpTestCompilerFactory {
	protected readonly logger: Logger;

	constructor(
		protected readonly assets: PhpHostAssets,
		protected readonly streams: Streams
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
		const php = await loadPhp(ctx, this.logger, this.assets);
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
	readonly options: OptionsSpec<PhpOptions>;
	readonly compilerFactory: RuntimeCompilerFactory<PhpOptions, Program>;
	createTestConfig(host: Streams, options: PhpOptions): PhpTestWorkerConfig;
}

export function createPhpHost(assets: PhpHostAssets): PhpHost {
	return {
		options: phpOptions,
		async compilerFactory(ctx, host, _options) {
			const logger = createLogger(host.out);
			const php = await loadPhp(ctx, logger, assets);
			return {
				async compile(_, files) {
					return new PHPProgram(files, php, host);
				}
			};
		},
		createTestConfig(host, _options) {
			return { phpTestCompilerFactory: new PhpTestCompilerFactory(assets, host) };
		}
	};
}
