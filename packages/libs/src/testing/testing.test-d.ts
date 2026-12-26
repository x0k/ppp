import { expectTypeOf, test } from 'vitest';

import type { Context } from '../context.js';
import type { Logger } from '../logger.js';
import { runTests, testCase, type TestCase, type TestProgram } from './testing.js';

declare const ctx: Context;
declare const log: Logger;

test('testCase infers input and output types', () => {
	const double = testCase((input: number) => input * 2);
	expectTypeOf(double).toEqualTypeOf<(input: number) => TestCase<number, number>>();
});

test('runTests infers program types and returns the test count', () => {
	const program: TestProgram<number, string> = {
		run: async (_ctx, input) => input.toString()
	};

	expectTypeOf(runTests(ctx, log, program, [{ input: 1, output: '1' }])).toEqualTypeOf<
		Promise<number>
	>();

	// @ts-expect-error output must match the program output type
	runTests(ctx, log, program, [{ input: 1, output: 2 }]);
});
