import { File as WasiFile, type Inode } from '@bjorn3/browser_wasi_shim';
import type { File } from 'libs/compiler';
import type { Streams } from 'libs/io';
import type { TestProgram } from 'libs/testing';
import { inContext, type Context } from 'libs/context';

import type { CppCompiler } from './cpp-compiler';
import { cppEntryFile } from './cpp-files';
import { createCppTestHarnessCode } from './test-harness.js';
import { createProgramWASI } from './wasi';

/**
 * Compiles the user sources together with a generic test harness main that
 * invokes the configured function and reads back the JSON result written to
 * the working directory.
 */
export class CppTestProgram<I, O> implements TestProgram<I, O> {
	protected textDecoder = new TextDecoder();

	private readonly outputFiles = new Map<string, Inode>();

	constructor(
		protected readonly files: File[],
		protected readonly compiler: CppCompiler,
		protected readonly streams: Streams,
		protected readonly functionName: string,
		protected readonly getArguments: (input: I) => unknown[],
		protected readonly outputPath = 'case_output'
	) {}

	async run(ctx: Context, input: I): Promise<O> {
		const files = this.filesWithHarness(this.getArguments(input));
		const program = await this.compiler.compile(ctx, files);
		await this.execute(ctx, program);
		return this.readResult();
	}

	protected async execute(ctx: Context, program: Uint8Array): Promise<void> {
		this.outputFiles.clear();
		const module = await inContext(ctx, WebAssembly.compile(program as BufferSource));
		const wasi = createProgramWASI(this.streams, this.outputFiles);
		const instance = await inContext(
			ctx,
			WebAssembly.instantiate(module, {
				wasi_snapshot_preview1: wasi.wasiImport
			})
		);
		// @ts-expect-error lack of type information
		const exitCode = wasi.start(instance);
		if (exitCode !== 0) {
			throw new Error(`Code execution failed with exit code ${exitCode}`);
		}
	}

	protected filesWithHarness(args: unknown[]): File[] {
		const entry = cppEntryFile(this.files);
		const harness = createCppTestHarnessCode(this.functionName, args, this.outputPath);
		return [
			...this.files.filter((file) => file !== entry),
			{ filename: 'main.cpp', content: `${entry.content}\n${harness}` }
		];
	}

	protected readOutputFile() {
		const file = this.outputFiles.get(this.outputPath);
		if (!(file instanceof WasiFile)) {
			throw new Error(`Failed to read output file "${this.outputPath}"`);
		}
		return file;
	}

	protected readResult(): O {
		const data = this.textDecoder.decode(this.readOutputFile().data);
		return JSON.parse(data) as O;
	}
}
