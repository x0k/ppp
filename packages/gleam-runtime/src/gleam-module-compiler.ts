import { COLOR } from 'libs/logger';
import type { Writer } from 'libs/io';

import {
	initSync,
	write_module,
	initialise_panic_hook,
	compile_package,
	read_compiled_javascript,
	delete_project,
	pop_warning
} from './vendor/compiler/gleam_wasm.js';
import stdlib from './vendor/stdlib/stdlib.js';
import type { GleamOptions } from './options.js';

const GLEAM_IO_MODULE = 'gleam/io';
const GLEAM_IO_STDIN_EXTENSION = `
/// Reads a line from standard input without the trailing newline.
/// Returns Error(Nil) at end of input.
pub fn read_line() -> Result(String, Nil) {
  do_read_line()
}

@external(javascript, "../ppp_io.mjs", "read_line")
fn do_read_line() -> Result(String, Nil)
`;

export class GleamModuleCompiler {
	protected lastProjectId = 0;

	constructor(
		protected readonly writer: Writer,
		protected readonly precompiledStdlibIndexUrl: string,
		compilerModule: WebAssembly.Module,
		protected readonly options: GleamOptions
	) {
		initSync({ module: compilerModule });
		initialise_panic_hook(options.debugPanics);
	}

	compile(gleamCode: string) {
		const jsCode = this.compileGleamToJavascript(gleamCode);
		return jsCode.replaceAll(/from\s+"\.\/(.+)"/g, `from "${this.precompiledStdlibIndexUrl}/$1"`);
	}

	protected compileGleamToJavascript(gleamCode: string) {
		const projectId = this.lastProjectId++;
		try {
			for (const [name, code] of Object.entries(stdlib)) {
				write_module(
					projectId,
					name,
					name === GLEAM_IO_MODULE ? `${code}\n${GLEAM_IO_STDIN_EXTENSION}` : code
				);
			}
			write_module(projectId, 'main', gleamCode);
			// reset_warnings(projectId); // Performed automatically
			compile_package(projectId, 'javascript');
			if (this.options.warnings) {
				this.printWarnings(projectId);
			}
			const jsCode = read_compiled_javascript(projectId, 'main');
			if (jsCode === undefined) {
				throw new Error('Failed to compile Gleam code');
			}
			return jsCode;
		} finally {
			delete_project(projectId);
		}
	}

	protected printWarnings(projectId: number) {
		const encoder = new TextEncoder();
		while (true) {
			const warning = pop_warning(projectId);
			if (warning === undefined) break;
			this.writer.write(encoder.encode(`${COLOR.WARN}warning:${COLOR.RESET}${warning.slice(9)}\n`));
		}
	}
}
