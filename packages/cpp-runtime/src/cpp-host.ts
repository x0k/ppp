import type { Program, RuntimeCompilerFactory } from 'libs/compiler';
import type { Context } from 'libs/context';
import { cache, createCachedFetch as createFetch } from 'libs/fetch';
import { hashString } from 'libs/hash';
import type { Streams } from 'libs/io';
import { createLogger } from 'libs/logger';
import type { TestCompiler } from 'libs/testing';

import { CppCompiler } from './cpp-compiler.js';
import { CppProgram } from './cpp-program.js';
import { CppTestProgram } from './cpp-test-program.js';
import type { CppOptions } from './options.js';
import { createProgramWASI } from './wasi.js';

export type { CppOptions } from './options.js';

export interface CppHostAssets {
	clangWasmUrl: string;
	lldWasmUrl: string;
	sysrootUrl: string;
}

export type GenerateOutputContentCode<I> = (input: I) => string;
export type TransformResult<O> = (result: string) => O;

async function loadCppCompiler(
	ctx: Context,
	streams: Streams,
	assets: CppHostAssets,
	options: CppOptions
): Promise<CppCompiler> {
	const logger = createLogger(streams.out);
	const cacheKey = `${assets.clangWasmUrl}|${assets.lldWasmUrl}|${assets.sysrootUrl}`;
	const fetcher = createFetch(await cache('cpp-cache@', await hashString(cacheKey)));
	async function fetch<R>(url: string, action: (response: Response) => R): Promise<R> {
		const response = await fetcher(url, { signal: ctx.signal });
		const result = await action(response);
		logger.info(`Loaded ${url}`);
		return result;
	}
	const [clangBinary, lldBinary, sysroot] = await Promise.all([
		fetch(assets.clangWasmUrl, (response) => response.arrayBuffer()),
		fetch(assets.lldWasmUrl, (response) => response.arrayBuffer()),
		fetch(assets.sysrootUrl, (response) => response.arrayBuffer())
	]);
	return new CppCompiler(clangBinary, lldBinary, sysroot, options);
}

export class CppTestCompilerFactory {
	constructor(
		protected readonly assets: CppHostAssets,
		protected readonly streams: Streams,
		protected readonly options: CppOptions
	) {}

	async create<I, O>(
		ctx: Context,
		generateOutputContentCode: GenerateOutputContentCode<I>,
		transformResult: TransformResult<O>
	): Promise<TestCompiler<I, O>> {
		class TestProgram extends CppTestProgram<I, O> {
			protected override generateOutputContentCode(input: I): string {
				return generateOutputContentCode(input);
			}
			protected override transformResult(data: string): O {
				return transformResult(data);
			}
		}
		const compiler = await loadCppCompiler(ctx, this.streams, this.assets, this.options);
		const streams = this.streams;
		return {
			compile: async (_, files) => {
				return new TestProgram(files, compiler, streams);
			}
		};
	}
}

export interface CppTestWorkerConfig {
	cppTestCompilerFactory: CppTestCompilerFactory;
}

export interface CppHost {
	readonly compilerFactory: RuntimeCompilerFactory<CppOptions, Program>;
	createTestConfig(host: Streams, options: CppOptions): CppTestWorkerConfig;
}

export function createCppHost(assets: CppHostAssets): CppHost {
	return {
		async compilerFactory(ctx, host, options) {
			const compiler = await loadCppCompiler(ctx, host, assets, options);
			return {
				async compile(ctx, files) {
					const program = await compiler.compile(ctx, files);
					return new CppProgram(createProgramWASI(host), program as Uint8Array<ArrayBuffer>);
				}
			};
		},
		createTestConfig(host, options) {
			return { cppTestCompilerFactory: new CppTestCompilerFactory(assets, host, options) };
		}
	};
}
