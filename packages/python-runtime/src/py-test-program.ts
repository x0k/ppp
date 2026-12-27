import type { File } from 'libs/compiler';
import { inContext, type Context } from 'libs/context';
import type { TestProgram } from 'libs/testing';

import { pyEntryFile, writePyFiles, type Pyodide } from './py-program';
import { createPythonTestHarnessCall, PYTHON_TEST_HARNESS_CODE } from './test-harness.js';

export class PyTestProgram<I, O> implements TestProgram<I, O> {
	constructor(
		protected readonly python: Pyodide,
		protected readonly files: File[],
		protected readonly functionName: string,
		protected readonly getArguments: (input: I) => unknown[]
	) {}

	async run(ctx: Context, input: I): Promise<O> {
		writePyFiles(this.python, this.files);
		const code = [
			pyEntryFile(this.files).content,
			PYTHON_TEST_HARNESS_CODE,
			createPythonTestHarnessCall(this.functionName, this.getArguments(input))
		].join('\n');
		const result = await inContext(ctx, this.python.runPythonAsync(code));
		if (typeof result !== 'string') {
			throw new Error(`Unexpected test result type: ${typeof result}`);
		}
		return JSON.parse(result) as O;
	}
}
