import type { File } from 'libs/compiler';
import { inContext, type Context } from 'libs/context';
import { compileJsFiles, compileJsScript } from 'libs/js';
import { patch } from 'libs/patcher';

import type { TestProgram } from 'libs/testing';

import type { JsSourceType } from './options.js';

export abstract class JsTestProgram<M, I, O> implements TestProgram<I, O> {
	protected m: M | null = null;

	constructor(
		protected readonly files: File[],
		protected readonly patchedConsole: Console,
		protected readonly sourceType: JsSourceType
	) {}

	protected compile(files: File[]): Promise<M> {
		if (this.sourceType === 'script') {
			return compileJsScript<M>(files);
		}
		return compileJsFiles<M>(files);
	}

	abstract executeTest(m: M, input: I): Promise<O>;

	async run(ctx: Context, input: I): Promise<O> {
		using _ = patch(globalThis, 'console', this.patchedConsole);
		if (this.m === null) {
			this.m = await this.compile(this.files);
		}
		return await inContext(ctx, this.executeTest(this.m, input));
	}
}
