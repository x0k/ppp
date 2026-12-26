import type { Context } from 'libs/context';
import { isErr } from 'libs/result';
import type { TestProgram } from 'libs/testing';

import type { Evaluator } from './model';
import { createGoTestHarnessCall } from './test-harness.js';

export class GoTestProgram<I, O> implements TestProgram<I, O> {
	constructor(
		protected readonly program: Evaluator<string>,
		protected readonly functionName: string,
		protected readonly getArguments: (input: I) => unknown[]
	) {}

	async run(ctx: Context, input: I): Promise<O> {
		const code = createGoTestHarnessCall(this.functionName, this.getArguments(input));
		const result = await this.program(ctx.signal, code);
		if (isErr(result)) {
			throw new Error(result.error);
		}
		return JSON.parse(result.value) as O;
	}
}
