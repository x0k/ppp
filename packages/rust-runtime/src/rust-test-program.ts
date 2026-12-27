import { Fd, WASI, OpenDirectory, File as WasiFile } from '@bjorn3/browser_wasi_shim';
import type { File } from 'libs/compiler';
import type { TestProgram } from 'libs/testing';
import { inContext, type Context } from 'libs/context';
import { isErr } from 'libs/result';
import { assertOpenDir, lookupFile } from 'libs/wasi';

import { rustEntryFile, writeRustSources } from './rust-files';
import { createRustTestHarness } from './test-harness.js';

/**
 * Appends a generic test harness to the user's Rust entry file, invokes the
 * configured function and reads back the JSON result written to the working
 * directory.
 */
export class RustTestProgram<I, O> implements TestProgram<I, O> {
	protected threads_count = 1;
	protected textDecoder = new TextDecoder();

	constructor(
		protected readonly files: File[],
		protected readonly wasi: WASI,
		protected readonly miriModule: WebAssembly.Module,
		protected readonly functionName: string,
		protected readonly getArguments: (input: I) => unknown[],
		protected readonly outputPath = 'case_output'
	) {}

	async run(ctx: Context, input: I): Promise<O> {
		this.threads_count = 1;
		const entry = rustEntryFile(this.files);
		const harness = createRustTestHarness(
			entry.content,
			this.functionName,
			this.getArguments(input),
			this.outputPath
		);
		writeRustSources(this.rootDir, this.files, entry, harness);
		const instance = await inContext(
			ctx,
			WebAssembly.instantiate(this.miriModule, {
				env: {
					memory: new WebAssembly.Memory({ initial: 256, shared: false })
				},
				wasi: {
					'thread-spawn': (start_arg: unknown) => {
						let id = this.threads_count++;
						// @ts-ignore
						instance.exports.wasi_thread_start(id, start_arg);
						return id;
					}
				},
				wasi_snapshot_preview1: this.wasi.wasiImport
			})
		);
		// @ts-expect-error lack of type information
		const exitCode = this.wasi.start(instance);
		if (exitCode !== 0) {
			throw new Error(`Code execution failed with exit code ${exitCode}`);
		}
		return this.readResult();
	}

	protected get stdin(): Fd {
		return this.wasi.fds[0];
	}

	protected get stdout(): Fd {
		return this.wasi.fds[1];
	}

	protected get stderr(): Fd {
		return this.wasi.fds[2];
	}

	protected get tmpDir(): OpenDirectory {
		const dir = this.wasi.fds[3];
		assertOpenDir(dir);
		return dir;
	}

	protected get sysroot(): OpenDirectory {
		const dir = this.wasi.fds[4];
		assertOpenDir(dir);
		return dir;
	}

	protected get rootDir(): OpenDirectory {
		const dir = this.wasi.fds[5];
		assertOpenDir(dir);
		return dir;
	}

	protected readOutputFile(): WasiFile {
		const file = lookupFile(this.rootDir, this.outputPath);
		if (isErr(file)) {
			throw new Error(`Failed to read output file: ${file.error}`);
		}
		return file.value;
	}

	protected readResult(): O {
		const data = this.textDecoder.decode(this.readOutputFile().data);
		return JSON.parse(data) as O;
	}
}
