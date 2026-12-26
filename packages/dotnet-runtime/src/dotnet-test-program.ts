import type { Context } from 'libs/context';
import type { TestProgram } from 'libs/testing';

import type { DotnetRuntime } from './dotnet-runtime-factory';
import { TEST_HARNESS_METHOD_NAME, TEST_HARNESS_TYPE_FULL_NAME } from './test-harness.js';

export class DotnetTestProgram<I, O> implements TestProgram<I, O> {
	constructor(
		protected readonly typeFullName: string,
		protected readonly methodName: string,
		protected readonly getArguments: (input: I) => unknown[],
		protected readonly runtime: DotnetRuntime
	) {}

	async run(_: Context, input: I): Promise<O> {
		const status = this.runtime.Run(TEST_HARNESS_TYPE_FULL_NAME, TEST_HARNESS_METHOD_NAME, [
			JSON.stringify({
				typeFullName: this.typeFullName,
				methodName: this.methodName,
				args: this.getArguments(input)
			})
		]);
		if (status !== 0) {
			throw new Error('Run failed');
		}
		return this.getResult();
	}

	protected getResult(): O {
		const result = this.runtime.GetResultAsString();
		if (result === null) {
			throw new Error('GetResultAsString failed');
		}
		return JSON.parse(result);
	}
}
