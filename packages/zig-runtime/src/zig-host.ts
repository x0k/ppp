import { untar } from '@andrewbranch/untar.js';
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

import { createCompilerWASI, createProgramWASI } from './create-wasi.js';
import { ZigCompiler } from './zig-compiler.js';
import { ZigProgram } from './zig-program.js';
import { ZigTestProgram } from './zig-test-program.js';

export type ZigOptions = EmptyOptions;

export const zigOptions: OptionsSpec<ZigOptions> = createEmptyOptionsSpec('Zig');

export interface ZigHostAssets {
	zigWasmUrl: string;
	compilerRtUrl: string;
	stdLibUrl: string;
}

export type GenerateOutputContentCode<I> = (input: I) => string;
export type TransformResult<O> = (result: string) => O;

async function loadZigCompiler(
	ctx: Context,
	logger: Logger,
	assets: ZigHostAssets
): Promise<{
	zigWasmModule: WebAssembly.Module;
	compilerRtArrayBuffer: ArrayBuffer;
	stdLibFiles: { filename: string; fileData: Uint8Array }[];
}> {
	const fetcher = await createFetch(
		await cache(
			'zig-cache@',
			await hashString(`${assets.zigWasmUrl}|${assets.compilerRtUrl}|${assets.stdLibUrl}`)
		)
	);
	async function fetch<R>(url: string, action: (response: Response) => R): Promise<R> {
		const response = await fetcher(url, { signal: ctx.signal });
		const result = await action(response);
		logger.info(`Loaded ${url}`);
		return result;
	}
	const [zigWasmModule, compilerRtArrayBuffer, stdLibFiles] = await Promise.all([
		fetch(assets.zigWasmUrl, (response) => WebAssembly.compileStreaming(response)),
		fetch(assets.compilerRtUrl, (response) => response.arrayBuffer()),
		fetch(assets.stdLibUrl, async (response) => {
			let arrayBuffer = await response.arrayBuffer();
			const magicNumber = new Uint8Array(arrayBuffer).slice(0, 2);
			if (magicNumber[0] == 0x1f && magicNumber[1] == 0x8b) {
				const ds = new DecompressionStream('gzip');
				const decompressed = new Response(new Response(arrayBuffer).body!.pipeThrough(ds));
				arrayBuffer = await decompressed.arrayBuffer();
			} else {
				// already decompressed
			}
			return untar(arrayBuffer);
		})
	]);
	return { zigWasmModule, compilerRtArrayBuffer, stdLibFiles };
}

export class ZigTestCompilerFactory {
	protected readonly logger: Logger;

	constructor(
		protected readonly assets: ZigHostAssets,
		protected readonly streams: Streams
	) {
		this.logger = createLogger(streams.out);
	}

	async create<I, O>(
		ctx: Context,
		generateOutputContentCode: GenerateOutputContentCode<I>,
		transformResult: TransformResult<O>
	): Promise<TestCompiler<I, O>> {
		class TestProgram extends ZigTestProgram<I, O> {
			protected override generateOutputContentCode(input: I): string {
				return generateOutputContentCode(input);
			}
			protected override transformResult(data: string): O {
				return transformResult(data);
			}
		}
		const { zigWasmModule, compilerRtArrayBuffer, stdLibFiles } = await loadZigCompiler(
			ctx,
			this.logger,
			this.assets
		);
		const wasi = createCompilerWASI(this.streams, compilerRtArrayBuffer, stdLibFiles, [
			'--export=_start'
		]);
		return {
			async compile(_, files) {
				return new TestProgram(files, wasi, zigWasmModule, 'case_output');
			}
		};
	}
}

export interface ZigTestWorkerConfig {
	zigTestCompilerFactory: ZigTestCompilerFactory;
}

export interface ZigHost {
	readonly options: OptionsSpec<ZigOptions>;
	readonly compilerFactory: RuntimeCompilerFactory<ZigOptions, Program>;
	createTestConfig(host: Streams, options: ZigOptions): ZigTestWorkerConfig;
}

export function createZigHost(assets: ZigHostAssets): ZigHost {
	return {
		options: zigOptions,
		async compilerFactory(ctx, host, _options) {
			const logger = createLogger(host.out);
			const { zigWasmModule, compilerRtArrayBuffer, stdLibFiles } = await loadZigCompiler(
				ctx,
				logger,
				assets
			);
			const compilerWasi = createCompilerWASI(host, compilerRtArrayBuffer, stdLibFiles);
			const programWasi = createProgramWASI(host);
			const compiler = new ZigCompiler(compilerWasi, zigWasmModule);
			return {
				async compile(ctx, files) {
					const program = await compiler.compile(ctx, files);
					return new ZigProgram(
						programWasi,
						program.buffer instanceof ArrayBuffer
							? (program as Uint8Array<ArrayBuffer>)
							: new Uint8Array(program)
					);
				}
			};
		},
		createTestConfig(host, _options) {
			return { zigTestCompilerFactory: new ZigTestCompilerFactory(assets, host) };
		}
	};
}
