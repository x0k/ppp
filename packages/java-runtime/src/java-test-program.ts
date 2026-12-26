import type { Context } from 'libs/context';
import type { TestProgram } from 'libs/testing';

import { util } from './jvm/index.js';
import type { JVMFactory } from './jvm-factory.js';
import { JAVA_TEST_HARNESS_CLASS_NAME } from './test-harness.js';

type JavaString = {
	'java/lang/String/value': Parameters<typeof util.chars2jsStr>[0];
};

export class JavaTestProgram<I, O> implements TestProgram<I, O> {
	constructor(
		protected readonly className: string,
		protected readonly methodName: string,
		protected readonly getArguments: (input: I) => unknown[],
		protected readonly jvmFactory: JVMFactory
	) {}

	async run(ctx: Context, input: I): Promise<O> {
		const jvm = await this.jvmFactory(ctx);
		let output: string | undefined;
		jvm.registerNatives({
			[JAVA_TEST_HARNESS_CLASS_NAME]: {
				'saveResult(Ljava/lang/String;)V': (_thread: unknown, result: JavaString) => {
					output = util.chars2jsStr(result['java/lang/String/value']);
				}
			}
		});
		const code = await new Promise<number>((resolve) =>
			jvm.runClass(
				JAVA_TEST_HARNESS_CLASS_NAME,
				[this.className, this.methodName, JSON.stringify(this.getArguments(input))],
				resolve
			)
		);
		if (code !== 0) {
			throw new Error('Run failed');
		}
		if (output === undefined) {
			throw new Error('No output');
		}
		return JSON.parse(output) as O;
	}
}
