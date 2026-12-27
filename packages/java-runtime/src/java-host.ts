import type { Program, RuntimeCompilerFactory } from 'libs/compiler';
import type { Context } from 'libs/context';
import { cache, createCachedFetch as createFetch } from 'libs/fetch';
import { hashString } from 'libs/hash';
import type { Streams } from 'libs/io';
import { createLogger } from 'libs/logger';
import type { TestCompiler } from 'libs/testing';

import { initFs } from './fs.js';
import { JavaCompiler } from './java-compiler.js';
import { JavaProgram } from './java-program.js';
import { JavaTestProgram } from './java-test-program.js';
import { makeJVMFactory, type JVMFactory } from './jvm-factory.js';
import type { JavaOptions } from './options.js';
import { JAVA_TEST_HARNESS_CLASS_NAME, JAVA_TEST_HARNESS_CODE } from './test-harness.js';

export interface JavaHostAssets {
	libZipUrl: string;
}

const CLASSNAME = 'Program';

async function loadJavaCompiler(
	ctx: Context,
	streams: Streams,
	assets: JavaHostAssets,
	options: JavaOptions
) {
	const jvmFactory = makeJVMFactory(streams, options);
	const logger = createLogger(streams.out);
	const fetcher = createFetch(await cache('java-cache@', await hashString(assets.libZipUrl)));
	const libZipData = await fetcher(assets.libZipUrl, {
		signal: ctx.signal
	}).then((response) => response.arrayBuffer());
	logger.info(`Loaded ${assets.libZipUrl}`);
	const fs = await initFs(libZipData);
	const compiler = new JavaCompiler(jvmFactory, fs);
	return { jvmFactory, compiler };
}

export interface JavaTestOptions<I> {
	className: string;
	methodName: string;
	getArguments?: (input: I) => unknown[];
}

export class JavaTestCompilerFactory {
	constructor(
		protected readonly assets: JavaHostAssets,
		protected readonly streams: Streams,
		protected readonly options: JavaOptions
	) {}

	async create<I, O>(
		ctx: Context,
		{ className, methodName, getArguments = (input: I) => [input] }: JavaTestOptions<I>
	): Promise<TestCompiler<I, O>> {
		const { jvmFactory, compiler } = await loadJavaCompiler(
			ctx,
			this.streams,
			this.assets,
			this.options
		);
		return {
			async compile(ctx, files) {
				await compiler.compile(ctx, [
					...files,
					{
						filename: JAVA_TEST_HARNESS_CLASS_NAME,
						content: JAVA_TEST_HARNESS_CODE
					}
				]);
				return new JavaTestProgram<I, O>(className, methodName, getArguments, jvmFactory);
			}
		};
	}
}

export interface JavaTestWorkerConfig {
	javaTestCompilerFactory: JavaTestCompilerFactory;
}

export interface JavaHost {
	readonly compilerFactory: RuntimeCompilerFactory<JavaOptions, Program>;
	createTestConfig(host: Streams, options: JavaOptions): JavaTestWorkerConfig;
}

export function createJavaHost(assets: JavaHostAssets): JavaHost {
	return {
		async compilerFactory(ctx, host, options) {
			const { jvmFactory, compiler } = await loadJavaCompiler(ctx, host, assets, options);
			return {
				async compile(ctx, files) {
					await compiler.compile(ctx, files);
					return new JavaProgram(CLASSNAME, jvmFactory);
				}
			};
		},
		createTestConfig(host, options) {
			return {
				javaTestCompilerFactory: new JavaTestCompilerFactory(assets, host, options)
			};
		}
	};
}
