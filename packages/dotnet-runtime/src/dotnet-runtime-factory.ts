import type { File } from 'libs/compiler';
import type { Context } from 'libs/context';

import type { DotnetCompiler } from './dotnet-compiler-factory';
import type { DotnetOptions } from './options.js';

export type DotnetRuntime = Omit<DotnetCompiler, 'Compile' | 'DisposeAssembly'>;

export class DotnetRuntimeFactory {
	constructor(
		protected readonly compiler: DotnetCompiler,
		protected readonly options: DotnetOptions
	) {}

	create(ctx: Context, files: File[]): DotnetRuntime {
		ctx.onCancel(() => {
			this.compiler.DisposeAssembly();
		});
		const options = this.options;
		const status = this.compiler.Compile(
			files.map((file) => file.filename),
			files.map((file) => file.content),
			options.optimization,
			options.allowUnsafe,
			options.checkOverflow,
			options.nullable,
			options.warningsAsErrors
		);
		if (status !== 0) {
			throw new Error('Compilation failed');
		}
		return this.compiler;
	}
}
