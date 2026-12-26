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
import { createLogger, type Logger } from 'libs/logger';
import type { TestCompiler } from 'libs/testing';

import { RubyProgram } from './ruby-program.js';
import { RubyTestProgram } from './ruby-test-program.js';
import { createRubyVM, rubyEntryFile, rubyFilePath } from './ruby-vm-factory.js';

export type RubyOptions = EmptyOptions;

export const rubyOptions: OptionsSpec<RubyOptions> = createEmptyOptionsSpec('Ruby');

export interface RubyHostAssets {
	rubyWasmUrl: string;
}

export type GenerateCaseExecutionCode<I> = (input: I) => string;

async function loadRubyWasmModule(
	ctx: Context,
	logger: Logger,
	assets: RubyHostAssets
): Promise<WebAssembly.Module> {
	const fetcher = await createFetch(
		await cache('ruby-cache@', await hashString(assets.rubyWasmUrl))
	);
	const rubyWasmModule = await WebAssembly.compileStreaming(
		fetcher(assets.rubyWasmUrl, { signal: ctx.signal })
	);
	logger.info(`Loaded ${assets.rubyWasmUrl}`);
	return rubyWasmModule;
}

export class RubyTestCompilerFactory {
	protected readonly logger: Logger;

	constructor(
		protected readonly assets: RubyHostAssets,
		protected readonly streams: Streams
	) {
		this.logger = createLogger(streams.out);
	}

	async create<I, O>(
		ctx: Context,
		generateCaseExecutionCode: GenerateCaseExecutionCode<I>
	): Promise<TestCompiler<I, O>> {
		class TestProgram extends RubyTestProgram<I, O> {
			protected override caseExecutionCode(input: I): string {
				return generateCaseExecutionCode(input);
			}
		}
		const rubyWasmModule = await loadRubyWasmModule(ctx, this.logger, this.assets);
		return {
			compile: async (ctx, files) => {
				const vm = await createRubyVM(ctx, this.streams, rubyWasmModule, files);
				const entry = rubyFilePath(rubyEntryFile(files));
				// Load the entry from the VM filesystem instead of evaluating it
				// inline, so require_relative works across the program files.
				await inContext(ctx, vm.evalAsync(`load '${entry}'`));
				return new TestProgram(vm);
			}
		};
	}
}

export interface RubyTestWorkerConfig {
	rubyTestCompilerFactory: RubyTestCompilerFactory;
}

export interface RubyHost {
	readonly options: OptionsSpec<RubyOptions>;
	readonly compilerFactory: RuntimeCompilerFactory<RubyOptions, Program>;
	createTestConfig(host: Streams, options: RubyOptions): RubyTestWorkerConfig;
}

export function createRubyHost(assets: RubyHostAssets): RubyHost {
	return {
		options: rubyOptions,
		async compilerFactory(ctx, host, _options) {
			const logger = createLogger(host.out);
			const rubyWasmModule = await loadRubyWasmModule(ctx, logger, assets);
			return {
				async compile(ctx, files) {
					const vm = await createRubyVM(ctx, host, rubyWasmModule, files);
					return new RubyProgram(files, vm);
				}
			};
		},
		createTestConfig(host, _options) {
			return { rubyTestCompilerFactory: new RubyTestCompilerFactory(assets, host) };
		}
	};
}
