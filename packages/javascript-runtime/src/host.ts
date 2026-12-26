import type { Program, RuntimeCompilerFactory } from 'libs/compiler';
import type { Streams } from 'libs/io';
import { createLogger, redirect } from 'libs/logger';
import type { TestCompiler } from 'libs/testing';

import { JsProgram } from './js-program.js';
import { JsTestProgram } from './js-test-program.js';
import type { JsOptions, JsSourceType } from './options.js';

export type { JsOptions, JsSourceType } from './options.js';

export type InvokeTestMethod<M, I, O> = (m: M, input: I) => Promise<O>;

export class JsTestCompilerFactory {
	protected readonly patchedConsole: Console;

	constructor(
		streams: Streams,
		protected readonly sourceType: JsSourceType
	) {
		this.patchedConsole = redirect(globalThis.console, createLogger(streams.out));
	}

	create<M, I, O>(invokeTestMethod: InvokeTestMethod<M, I, O>): TestCompiler<I, O> {
		class TestProgram extends JsTestProgram<M, I, O> {
			override executeTest(m: M, input: I): Promise<O> {
				return invokeTestMethod(m, input);
			}
		}
		return {
			compile: async (_, files) => {
				return new TestProgram(files, this.patchedConsole, this.sourceType);
			}
		};
	}
}

export interface JsTestWorkerConfig {
	jsTestCompilerFactory: JsTestCompilerFactory;
}

export interface JsHost {
	readonly compilerFactory: RuntimeCompilerFactory<JsOptions, Program>;
	createTestConfig(host: Streams, options: JsOptions): JsTestWorkerConfig;
}

export function createJsHost(): JsHost {
	return {
		async compilerFactory(_ctx, host, options) {
			const patchedConsole = redirect(globalThis.console, createLogger(host.out));
			return {
				async compile(_, files) {
					return new JsProgram(files, patchedConsole, options.sourceType);
				}
			};
		},
		createTestConfig(host, options) {
			return {
				jsTestCompilerFactory: new JsTestCompilerFactory(host, options.sourceType)
			};
		}
	};
}
