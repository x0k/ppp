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
import { createLogger } from 'libs/logger';
import type { TestCompiler } from 'libs/testing';

import { initFs } from './fs.js';
import { JavaCompiler } from './java-compiler.js';
import { JavaProgram } from './java-program.js';
import { JavaTestProgram } from './java-test-program.js';
import { util } from './jvm/index.js';
import { makeJVMFactory, type JVMFactory } from './jvm-factory.js';

export type JavaOptions = EmptyOptions;

export const javaOptions: OptionsSpec<JavaOptions> = createEmptyOptionsSpec('Java');

export interface JavaHostAssets {
	libZipUrl: string;
}

const CLASSNAME = 'Program';

async function loadJavaCompiler(ctx: Context, streams: Streams, assets: JavaHostAssets) {
	const jvmFactory = makeJVMFactory(streams);
	const logger = createLogger(streams.out);
	const fetcher = await createFetch(await cache('java-cache@', await hashString(assets.libZipUrl)));
	const libZipData = await fetcher(assets.libZipUrl, {
		signal: ctx.signal
	}).then((response) => response.arrayBuffer());
	logger.info(`Loaded ${assets.libZipUrl}`);
	const fs = await initFs(libZipData);
	const compiler = new JavaCompiler(jvmFactory, fs);
	return { jvmFactory, compiler };
}

export interface JavaTestOptions<I, O> {
	className?: string;
	classDefinitions: string;
	mainMethodBody: string;
	nativesFactory: (
		input: I,
		saveOutput: (output: O) => void
	) => Record<string, (...args: never[]) => unknown>;
}

export class JavaTestCompilerFactory {
	constructor(
		protected readonly assets: JavaHostAssets,
		protected readonly streams: Streams
	) {}

	async create<I, O>(
		ctx: Context,
		{ className = 'Test', classDefinitions, mainMethodBody, nativesFactory }: JavaTestOptions<I, O>
	): Promise<TestCompiler<I, O>> {
		const { jvmFactory, compiler } = await loadJavaCompiler(ctx, this.streams, this.assets);
		class TestProgram extends JavaTestProgram<I, O> implements Disposable {
			private output?: O;
			private saveOutput(output: O) {
				this.output = output;
			}
			protected override getNatives(input: I): Record<string, (...args: never[]) => unknown> {
				this.output = undefined;
				return nativesFactory(input, this.saveOutput.bind(this));
			}
			protected override getResult(): O {
				if (this.output === undefined) {
					throw new Error('No output');
				}
				return this.output;
			}
			[Symbol.dispose]() {
				this.output = undefined;
			}
		}
		return {
			async compile(ctx, files) {
				// TODO: Fix handling compilation errors or at least remove previous
				// compilation output
				await compiler.compile(ctx, [
					...files,
					{
						filename: className,
						content: `public class ${className} {
  ${classDefinitions}
  public static void main(String[] args) {
    ${mainMethodBody}
  }
}`
					}
				]);
				const program = new TestProgram(className, jvmFactory);
				ctx.onCancel(() => {
					program[Symbol.dispose]();
				});
				return program;
			}
		};
	}
}

export interface JavaTestWorkerConfig {
	javaTestCompilerFactory: JavaTestCompilerFactory;
	util: typeof util;
}

export interface JavaHost {
	readonly options: OptionsSpec<JavaOptions>;
	readonly compilerFactory: RuntimeCompilerFactory<JavaOptions, Program>;
	createTestConfig(host: Streams, options: JavaOptions): JavaTestWorkerConfig;
}

export function createJavaHost(assets: JavaHostAssets): JavaHost {
	return {
		options: javaOptions,
		async compilerFactory(ctx, host, _options) {
			const { jvmFactory, compiler } = await loadJavaCompiler(ctx, host, assets);
			return {
				async compile(ctx, files) {
					await compiler.compile(ctx, files);
					return new JavaProgram(CLASSNAME, jvmFactory);
				}
			};
		},
		createTestConfig(host, _options) {
			return {
				javaTestCompilerFactory: new JavaTestCompilerFactory(assets, host),
				util
			};
		}
	};
}
