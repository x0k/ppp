import type { RubyVM } from '@ruby/wasm-wasi';
import { inContext, type Context } from 'libs/context';
import type { TestProgram } from 'libs/testing';

import { createRubyTestHarnessCall, RUBY_TEST_HARNESS_CODE } from './test-harness.js';

export class RubyTestProgram<I, O> implements TestProgram<I, O> {
	constructor(
		protected readonly rubyVm: RubyVM,
		protected readonly functionName: string,
		protected readonly getArguments: (input: I) => unknown[]
	) {}

	async run(ctx: Context, input: I): Promise<O> {
		const code = [
			RUBY_TEST_HARNESS_CODE,
			createRubyTestHarnessCall(this.functionName, this.getArguments(input))
		].join('\n');
		const result = (await inContext(ctx, this.rubyVm.evalAsync(code))).toJS();
		if (typeof result !== 'string') {
			throw new Error(`Unexpected test result type: ${typeof result}`);
		}
		return JSON.parse(result) as O;
	}
}
