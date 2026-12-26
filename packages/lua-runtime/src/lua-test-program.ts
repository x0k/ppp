import type { LuaEngine, LuaFactory } from 'wasmoon';
import type { File } from 'libs/compiler';
import type { TestProgram } from 'libs/testing';
import { inContext, type Context } from 'libs/context';

import { luaEntryFile, luaFileName } from './lua-program';
import { createLuaTestHarnessCall } from './test-harness.js';

export class LuaTestProgram<I, O> implements TestProgram<I, O> {
	constructor(
		protected readonly factory: LuaFactory,
		protected readonly engine: LuaEngine,
		protected readonly files: File[],
		protected readonly functionName: string,
		protected readonly getArguments: (input: I) => unknown[]
	) {}

	async run(ctx: Context, input: I): Promise<O> {
		const entry = luaEntryFile(this.files);
		for (const file of this.files) {
			if (file !== entry) {
				await this.factory.mountFile(luaFileName(file), file.content);
			}
		}
		const script = `${entry.content}\n${createLuaTestHarnessCall(
			this.functionName,
			this.getArguments(input)
		)}`;
		return (await inContext(ctx, this.engine.doString(script))) as O;
	}
}
