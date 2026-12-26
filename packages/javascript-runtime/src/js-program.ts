import type { File, Program } from 'libs/compiler';
import type { Context } from 'libs/context';
import { compileJsFiles, compileJsScript } from 'libs/js';
import { patch } from 'libs/patcher';

import type { JsSourceType } from './options.js';

export class JsProgram implements Program {
	constructor(
		protected readonly files: File[],
		protected readonly patchedConsole: Console,
		protected readonly sourceType: JsSourceType
	) {}

	async run(_ctx: Context): Promise<void> {
		using _ = patch(globalThis, 'console', this.patchedConsole);
		if (this.sourceType === 'script') {
			await compileJsScript(this.files);
			return;
		}
		await compileJsFiles(this.files);
	}
}
