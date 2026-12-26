import type { OpenDirectory, WASI } from '@bjorn3/browser_wasi_shim';
import type { File } from 'libs/compiler';
import type { TestProgram } from 'libs/testing';
import { inContext, type Context } from 'libs/context';
import { isErr } from 'libs/result';
import { assertOpenDir, lookupFile } from 'libs/wasi';

import { createZigTestHarness } from './test-harness.js';
import { writeZigSources, zigEntryFile } from './zig-files';

/**
 * Appends a generic test harness to the user's Zig entry file, invokes the
 * configured function and reads back the JSON result written to the working
 * directory.
 */
export class ZigTestProgram<I, O> implements TestProgram<I, O> {
	protected textEncoder = new TextEncoder();
	protected textDecoder = new TextDecoder();

	constructor(
		protected readonly files: File[],
		protected readonly wasi: WASI,
		protected readonly zigModule: WebAssembly.Module,
		protected readonly functionName: string,
		protected readonly getArguments: (input: I) => unknown[],
		protected readonly outputPath = 'case_output'
	) {}

	async run(ctx: Context, input: I): Promise<O> {
		const entry = zigEntryFile(this.files);
		const harness = createZigTestHarness(
			entry.content,
			this.functionName,
			this.getArguments(input),
			this.outputPath
		);
		writeZigSources(this.rootDir, this.files, entry, harness);
		const program = new Uint8Array(await this.compile(ctx));
		await this.execute(ctx, program);
		return this.readResult();
	}

	protected async compile(ctx: Context): Promise<Uint8Array> {
		const instance = await inContext(
			ctx,
			WebAssembly.instantiate(this.zigModule, {
				wasi_snapshot_preview1: this.wasi.wasiImport
			})
		);
		// @ts-expect-error lack of type information
		const exitCode = this.wasi.start(instance);
		if (exitCode !== 0) {
			throw new Error(`Compilation failed with exit code ${exitCode}`);
		}
		return this.getWasmFile().data;
	}

	protected async execute(ctx: Context, program: Uint8Array<ArrayBuffer>): Promise<void> {
		const module = await inContext(ctx, WebAssembly.compile(program));
		const instance = await inContext(
			ctx,
			WebAssembly.instantiate(module, {
				wasi_snapshot_preview1: this.wasi.wasiImport
			})
		);
		// @ts-expect-error lack of type information
		const exitCode = this.wasi.start(instance);
		if (exitCode !== 0) {
			throw new Error(`Code execution failed with exit code ${exitCode}`);
		}
	}

	protected get rootDir(): OpenDirectory {
		const dir = this.wasi.fds[3];
		assertOpenDir(dir);
		return dir;
	}

	protected getWasmFile() {
		const file = lookupFile(this.rootDir, 'main.wasm');
		if (isErr(file)) {
			throw new Error(`Failed to read compiled file: ${file.error}`);
		}
		return file.value;
	}

	protected readOutputFile() {
		const file = lookupFile(this.rootDir, this.outputPath);
		if (isErr(file)) {
			throw new Error(`Failed to read output file: ${file.error}`);
		}
		return file.value;
	}

	protected readResult(): O {
		const content = this.textDecoder.decode(this.readOutputFile().data);
		return JSON.parse(content) as O;
	}
}
