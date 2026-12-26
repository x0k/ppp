import { API, ScriptTarget } from 'typescript/sync';
import { instantiateWasm, WasmTransport } from 'typescript/wasm';

import type { TsOptions, TsTarget } from './options.js';

const SCRIPT_TARGETS = {
	ES2015: ScriptTarget.ES2015,
	ES2016: ScriptTarget.ES2016,
	ES2017: ScriptTarget.ES2017,
	ES2018: ScriptTarget.ES2018,
	ES2019: ScriptTarget.ES2019,
	ES2020: ScriptTarget.ES2020,
	ES2021: ScriptTarget.ES2021,
	ES2022: ScriptTarget.ES2022,
	ES2023: ScriptTarget.ES2023,
	ES2024: ScriptTarget.ES2024,
	ES2025: ScriptTarget.ES2025,
	ES2026: ScriptTarget.ES2026,
	ESNext: ScriptTarget.ESNext
} satisfies Record<TsTarget, ScriptTarget>;

export class TsModuleCompiler {
	private constructor(private readonly api: API) {}

	static async create(compilerModule: WebAssembly.Module) {
		const instance = await instantiateWasm(compilerModule);
		const transport = new WasmTransport({
			instance,
			cwd: '/',
			useCaseSensitiveFileNames: true
		});
		return new TsModuleCompiler(new API({ transport }));
	}

	compile(code: string, options: TsOptions): string {
		return this.api.transpileModule(code, {
			compilerOptions: {
				target: SCRIPT_TARGETS[options.target],
				experimentalDecorators: options.experimentalDecorators,
				emitDecoratorMetadata: options.emitDecoratorMetadata
			}
		}).outputText;
	}
}
